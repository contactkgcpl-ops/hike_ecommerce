import crypto from 'crypto';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AuthUserDTO } from '@hike/shared-types';
import { BadRequestError, UnauthorizedError } from '../../utils/errors';
import { generateOpaqueToken, hashPassword, hashToken, verifyPassword } from '../../utils/password';
import { getDurationMs, signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/jwt';
import { notificationService } from '../notifications/notification.service';
import { logger } from '../../config/logger';

async function loadUserWithRbac(userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: {
      userRoles: {
        include: {
          role: {
            include: {
              rolePermissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });
}

function formatUserDTO(user: NonNullable<Awaited<ReturnType<typeof loadUserWithRbac>>>): AuthUserDTO {
  const roles = user.userRoles.map((ur) => ur.role.name);
  const permSet = new Set<string>();
  for (const ur of user.userRoles) {
    for (const rp of ur.role.rolePermissions) {
      permSet.add(rp.permission.code);
    }
  }
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    roles,
    permissions: Array.from(permSet),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

export const authService = {
  async login(params: { email: string; password: string; userAgent?: string; ipAddress?: string }) {
    const email = params.email.toLowerCase().trim();
    const userRecord = await prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true, passwordHash: true, isActive: true },
    });

    if (!userRecord || !userRecord.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await verifyPassword(params.password, userRecord.passwordHash);
    if (!valid) {
      logger.warn({ email, ip: params.ipAddress }, 'Failed admin login attempt');
      throw new UnauthorizedError('Invalid email or password');
    }

    await prisma.user.update({
      where: { id: userRecord.id },
      data: { lastLoginAt: new Date() },
    });

    const user = await loadUserWithRbac(userRecord.id);
    if (!user) throw new UnauthorizedError('Account not found');
    const dto = formatUserDTO(user);

    // Strictly prevent customer-only accounts from logging into Admin Panel
    const isAdminStaff = dto.roles.some((r) => ['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(r));
    if (!isAdminStaff) {
      throw new UnauthorizedError('Access restricted to administrators only.');
    }

    const tokenId = crypto.randomUUID();
    const refreshToken = signRefreshToken(dto.id, tokenId);
    const refreshExpiresAt = new Date(Date.now() + getDurationMs(env.JWT_REFRESH_EXPIRES_IN));

    await prisma.refreshToken.create({
      data: {
        id: tokenId,
        userId: dto.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: refreshExpiresAt,
        userAgent: params.userAgent?.slice(0, 500),
        ipAddress: params.ipAddress?.slice(0, 100),
      },
    });

    const accessToken = signAccessToken({
      sub: dto.id,
      email: dto.email,
      roles: dto.roles,
      permissions: dto.permissions,
    });

    return { user: dto, accessToken, refreshToken, refreshExpiresAt };
  },

  async refresh(refreshTokenRaw: string, userAgent?: string, ipAddress?: string) {
    if (!refreshTokenRaw) {
      throw new UnauthorizedError('Refresh token missing');
    }

    let payload;
    try {
      payload = verifyRefreshToken(refreshTokenRaw);
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const existingHash = hashToken(refreshTokenRaw);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: existingHash } });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      // Reuse detection: revoke all active sessions for this user if a revoked token is replayed
      if (stored?.revokedAt) {
        logger.warn({ userId: stored.userId, ip: ipAddress }, 'Refresh token reuse detected — revoking user sessions');
        await prisma.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      throw new UnauthorizedError('Session expired. Please sign in again.');
    }

    const user = await loadUserWithRbac(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account inactive');
    }
    const dto = formatUserDTO(user);

    // Rotate refresh token atomically
    const newTokenId = crypto.randomUUID();
    const newRefreshToken = signRefreshToken(dto.id, newTokenId);
    const refreshExpiresAt = new Date(Date.now() + getDurationMs(env.JWT_REFRESH_EXPIRES_IN));

    await prisma.$transaction([
      prisma.refreshToken.create({
        data: {
          id: newTokenId,
          userId: dto.id,
          tokenHash: hashToken(newRefreshToken),
          expiresAt: refreshExpiresAt,
          userAgent: userAgent?.slice(0, 500),
          ipAddress: ipAddress?.slice(0, 100),
        },
      }),
      prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date(), replacedByTokenId: newTokenId },
      }),
    ]);

    const accessToken = signAccessToken({
      sub: dto.id,
      email: dto.email,
      roles: dto.roles,
      permissions: dto.permissions,
    });

    return { user: dto, accessToken, refreshToken: newRefreshToken, refreshExpiresAt };
  },

  async logout(refreshTokenRaw?: string) {
    if (!refreshTokenRaw) return;
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshTokenRaw), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async getMe(userId: string): Promise<AuthUserDTO> {
    const user = await loadUserWithRbac(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account not found or inactive');
    }
    return formatUserDTO(user);
  },

  async updateProfile(userId: string, input: { name: string; phone?: string | null }) {
    await prisma.user.update({
      where: { id: userId },
      data: { name: input.name, phone: input.phone ?? null },
    });
    return this.getMe(userId);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedError('Account not found');

    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) {
      throw new BadRequestError('Current password is incorrect');
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },

  async forgotPassword(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim();
    const user = await prisma.user.findFirst({ where: { email, isActive: true, deletedAt: null } });

    // Always return success message to prevent email enumeration
    if (!user) {
      return;
    }

    const rawToken = generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt,
      },
    });

    const resetUrl = `${env.FRONTEND_URL}/admin/reset-password?token=${encodeURIComponent(rawToken)}`;
    await notificationService.sendPasswordResetEmail(user.email, user.name, resetUrl);
  },

  async resetPassword(token: string, newPassword: string) {
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestError('Password reset token is invalid or expired');
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },
};
