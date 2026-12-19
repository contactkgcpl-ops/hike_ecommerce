import crypto from 'crypto';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import type {
  CustomerAccountDTO,
  CustomerAddressDTO,
  CustomerOrderDetailDTO,
  CustomerOrderSummaryDTO,
} from '@hike/shared-types';
import type {
  CustomerAddressInput,
  CustomerProfileUpdateInput,
  CustomerRegisterInput,
} from '@hike/shared-validation';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../../utils/errors';
import { generateOpaqueToken, hashPassword, hashToken, verifyPassword } from '../../utils/password';
import { getDurationMs, signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/jwt';
import { notificationService } from '../notifications/notification.service';
import { settingsService } from '../settings/settings.service';
import { logger } from '../../config/logger';

function normalizeMobile(raw: string): string {
  return raw.replace(/[^0-9+]/g, '');
}

function normalizeWhatsapp(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

async function formatCustomerAccount(userId: string): Promise<CustomerAccountDTO> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: {
      customerProfile: {
        include: {
          addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
          _count: { select: { orders: { where: { deletedAt: null } } } },
        },
      },
    },
  });

  if (!user || !user.isActive || !user.customerProfile) {
    throw new UnauthorizedError('Customer account not found');
  }

  const c = user.customerProfile;
  return {
    id: c.id,
    userId: user.id,
    fullName: c.fullName,
    email: user.email,
    mobile: c.mobile,
    whatsappNumber: c.whatsappNumber,
    companyName: c.companyName,
    totalOrders: c._count.orders,
    addresses: c.addresses.map((a) => ({
      id: a.id,
      addressLine: a.addressLine,
      city: a.city,
      state: a.state,
      pincode: a.pincode,
      isDefault: a.isDefault,
      createdAt: a.createdAt.toISOString(),
    })),
    createdAt: c.createdAt.toISOString(),
  };
}

async function issueCustomerSession(
  userId: string,
  email: string,
  userAgent?: string,
  ipAddress?: string,
) {
  const tokenId = crypto.randomUUID();
  const refreshToken = signRefreshToken(userId, tokenId);
  const refreshExpiresAt = new Date(Date.now() + getDurationMs(env.JWT_REFRESH_EXPIRES_IN));

  await prisma.refreshToken.create({
    data: {
      id: tokenId,
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiresAt,
      userAgent: userAgent?.slice(0, 500),
      ipAddress: ipAddress?.slice(0, 100),
    },
  });

  const accessToken = signAccessToken({
    sub: userId,
    email,
    roles: ['CUSTOMER'],
    permissions: [],
  });

  return { accessToken, refreshToken, refreshExpiresAt };
}

export const customerAuthService = {
  async register(
    input: CustomerRegisterInput,
    meta: { userAgent?: string; ipAddress?: string },
  ) {
    const email = input.email.toLowerCase().trim();
    const mobile = normalizeMobile(input.mobile);
    const whatsapp = normalizeWhatsapp(input.whatsappNumber || input.mobile);

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ConflictError('An account with this email already exists. Please sign in.');
    }

    const existingCustomerByMobile = await prisma.customer.findUnique({ where: { mobile } });
    if (existingCustomerByMobile?.userId) {
      throw new ConflictError('An account with this mobile number already exists. Please sign in.');
    }

    const customerRole = await prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
    if (!customerRole) {
      throw new Error('CUSTOMER role is not seeded in the database');
    }

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          name: input.fullName,
          phone: mobile,
          passwordHash,
          isActive: true,
          lastLoginAt: new Date(),
          userRoles: {
            create: [{ roleId: customerRole.id }],
          },
        },
      });

      if (existingCustomerByMobile) {
        // Safely link previous guest order history to this newly registered customer account
        await tx.customer.update({
          where: { id: existingCustomerByMobile.id },
          data: {
            userId: createdUser.id,
            fullName: input.fullName,
            email,
            whatsappNumber: whatsapp,
          },
        });
      } else {
        await tx.customer.create({
          data: {
            userId: createdUser.id,
            fullName: input.fullName,
            email,
            mobile,
            whatsappNumber: whatsapp,
          },
        });
      }

      return createdUser;
    });

    const session = await issueCustomerSession(user.id, user.email, meta.userAgent, meta.ipAddress);
    const customer = await formatCustomerAccount(user.id);
    return { customer, ...session };
  },

  async login(params: { email: string; password: string; userAgent?: string; ipAddress?: string }) {
    const email = params.email.toLowerCase().trim();
    const user = await prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: {
        userRoles: { include: { role: true } },
        customerProfile: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isCustomer = user.userRoles.some((ur) => ur.role.name === 'CUSTOMER');
    if (!isCustomer || !user.customerProfile) {
      throw new UnauthorizedError('Invalid customer account credentials. Admins must sign in via the Admin Portal.');
    }

    const valid = await verifyPassword(params.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const session = await issueCustomerSession(user.id, user.email, params.userAgent, params.ipAddress);
    const customer = await formatCustomerAccount(user.id);
    return { customer, ...session };
  },

  async refresh(refreshTokenRaw: string, userAgent?: string, ipAddress?: string) {
    if (!refreshTokenRaw) {
      throw new UnauthorizedError('Refresh token missing');
    }
    let payload;
    try {
      payload = verifyRefreshToken(refreshTokenRaw);
    } catch {
      throw new UnauthorizedError('Session expired. Please sign in again.');
    }

    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshTokenRaw) } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      if (stored?.revokedAt) {
        logger.warn({ userId: stored.userId, ip: ipAddress }, 'Customer refresh token reuse detected');
        await prisma.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      throw new UnauthorizedError('Session expired. Please sign in again.');
    }

    const user = await prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, isActive: true },
      include: { userRoles: { include: { role: true } }, customerProfile: true },
    });
    if (!user || !user.customerProfile || !user.userRoles.some((ur) => ur.role.name === 'CUSTOMER')) {
      throw new UnauthorizedError('Customer account inactive');
    }

    const newTokenId = crypto.randomUUID();
    const newRefreshToken = signRefreshToken(user.id, newTokenId);
    const refreshExpiresAt = new Date(Date.now() + getDurationMs(env.JWT_REFRESH_EXPIRES_IN));

    await prisma.$transaction([
      prisma.refreshToken.create({
        data: {
          id: newTokenId,
          userId: user.id,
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
      sub: user.id,
      email: user.email,
      roles: ['CUSTOMER'],
      permissions: [],
    });

    const customer = await formatCustomerAccount(user.id);
    return { customer, accessToken, refreshToken: newRefreshToken, refreshExpiresAt };
  },

  async logout(refreshTokenRaw?: string) {
    if (!refreshTokenRaw) return;
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshTokenRaw), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async forgotPassword(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim();
    const user = await prisma.user.findFirst({
      where: { email, isActive: true, deletedAt: null, userRoles: { some: { role: { name: 'CUSTOMER' } } } },
    });
    if (!user) return;

    const rawToken = generateOpaqueToken(32);
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;
    await notificationService.sendPasswordResetEmail(user.email, user.name, resetUrl);
  },

  async resetPassword(token: string, newPassword: string) {
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestError('Password reset token is invalid or expired');
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
  },

  async getMe(userId: string): Promise<CustomerAccountDTO> {
    return formatCustomerAccount(userId);
  },

  async updateProfile(userId: string, input: CustomerProfileUpdateInput): Promise<CustomerAccountDTO> {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer profile not found');

    const mobile = normalizeMobile(input.mobile);
    const whatsapp = normalizeWhatsapp(input.whatsappNumber);

    if (mobile !== customer.mobile) {
      const taken = await prisma.customer.findUnique({ where: { mobile } });
      if (taken) throw new ConflictError('This mobile number is already used by another account');
    }

    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { name: input.fullName, phone: mobile } }),
      prisma.customer.update({
        where: { id: customer.id },
        data: {
          fullName: input.fullName,
          mobile,
          whatsappNumber: whatsapp,
          companyName: input.companyName || null,
        },
      }),
    ]);

    return formatCustomerAccount(userId);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedError('Account not found');

    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) throw new BadRequestError('Current password is incorrect');

    const passwordHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
  },

  async listAddresses(userId: string): Promise<CustomerAddressDTO[]> {
    const customer = await prisma.customer.findUnique({
      where: { userId },
      include: { addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] } },
    });
    if (!customer) throw new NotFoundError('Customer not found');
    return customer.addresses.map((a) => ({
      id: a.id,
      addressLine: a.addressLine,
      city: a.city,
      state: a.state,
      pincode: a.pincode,
      isDefault: a.isDefault,
      createdAt: a.createdAt.toISOString(),
    }));
  },

  async addAddress(userId: string, input: CustomerAddressInput): Promise<CustomerAddressDTO> {
    const customer = await prisma.customer.findUnique({
      where: { userId },
      include: { _count: { select: { addresses: true } } },
    });
    if (!customer) throw new NotFoundError('Customer not found');

    const shouldBeDefault = input.isDefault || customer._count.addresses === 0;
    const addr = await prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.customerAddress.updateMany({ where: { customerId: customer.id }, data: { isDefault: false } });
      }
      return tx.customerAddress.create({
        data: {
          customerId: customer.id,
          addressLine: input.addressLine,
          city: input.city,
          state: input.state,
          pincode: input.pincode,
          isDefault: shouldBeDefault,
        },
      });
    });

    return { ...addr, createdAt: addr.createdAt.toISOString() };
  },

  async updateAddress(userId: string, addressId: string, input: CustomerAddressInput): Promise<CustomerAddressDTO> {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');

    const existing = await prisma.customerAddress.findFirst({ where: { id: addressId, customerId: customer.id } });
    if (!existing) throw new NotFoundError('Address not found');

    const updated = await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.customerAddress.updateMany({ where: { customerId: customer.id }, data: { isDefault: false } });
      }
      return tx.customerAddress.update({
        where: { id: addressId },
        data: {
          addressLine: input.addressLine,
          city: input.city,
          state: input.state,
          pincode: input.pincode,
          isDefault: input.isDefault,
        },
      });
    });

    return { ...updated, createdAt: updated.createdAt.toISOString() };
  },

  async deleteAddress(userId: string, addressId: string) {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');

    const existing = await prisma.customerAddress.findFirst({ where: { id: addressId, customerId: customer.id } });
    if (!existing) throw new NotFoundError('Address not found');

    await prisma.customerAddress.delete({ where: { id: addressId } });
  },

  async listOrders(userId: string): Promise<CustomerOrderSummaryDTO[]> {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');

    const orders = await prisma.order.findMany({
      where: { customerId: customer.id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: { items: { select: { quantity: true } } },
    });

    return orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      subtotal: Number(o.subtotal),
      shippingCharge: Number(o.shippingCharge),
      grandTotal: Number(o.grandTotal),
      itemCount: o.items.reduce((acc, i) => acc + i.quantity, 0),
      city: o.shippingCity,
      state: o.shippingState,
      createdAt: o.createdAt.toISOString(),
    }));
  },

  async getOrderDetail(userId: string, orderNumber: string): Promise<CustomerOrderDetailDTO> {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');

    const order = await prisma.order.findFirst({
      where: { orderNumber, customerId: customer.id, deletedAt: null },
      include: {
        items: { orderBy: { createdAt: 'asc' } },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
          include: { changedBy: { select: { id: true, name: true } } },
        },
      },
    });
    if (!order) throw new NotFoundError('Order not found');

    const settings = await settingsService.getPublicSettings();
    const wa = notificationService.buildWhatsAppLink({
      adminWhatsAppNumber: settings.whatsappNumber,
      orderNumber: order.orderNumber,
      customerName: order.shippingFullName,
      mobile: order.shippingMobile,
      items: order.items.map((i) => ({ name: i.productNameSnapshot, quantity: i.quantity })),
      grandTotal: Number(order.grandTotal),
      currencySymbol: settings.currencySymbol,
    });

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      shippingFullName: order.shippingFullName,
      shippingMobile: order.shippingMobile,
      shippingWhatsapp: order.shippingWhatsapp,
      shippingEmail: order.shippingEmail,
      shippingCompany: order.shippingCompany,
      shippingAddress: order.shippingAddress,
      shippingCity: order.shippingCity,
      shippingState: order.shippingState,
      shippingPincode: order.shippingPincode,
      subtotal: Number(order.subtotal),
      shippingCharge: Number(order.shippingCharge),
      discountTotal: Number(order.discountTotal),
      grandTotal: Number(order.grandTotal),
      status: order.status,
      preferredChannel: order.preferredChannel,
      notificationStatus: order.notificationStatus,
      customerNotes: order.customerNotes,
      adminNotes: null, // Never expose internal admin notes to customers
      termsAccepted: order.termsAccepted,
      items: order.items.map((i) => ({
        id: i.id,
        productId: i.productId,
        productNameSnapshot: i.productNameSnapshot,
        skuSnapshot: i.skuSnapshot,
        unitPriceSnapshot: Number(i.unitPriceSnapshot),
        originalPriceSnap: Number(i.originalPriceSnap),
        imageUrlSnapshot: i.imageUrlSnapshot,
        quantity: i.quantity,
        lineTotal: Number(i.lineTotal),
      })),
      statusHistory: order.statusHistory.map((h) => ({
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        note: h.note,
        changedBy: null,
        createdAt: h.createdAt.toISOString(),
      })),
      whatsappUrl: wa.url,
      whatsappMessage: wa.message,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  },

  async getCart(userId: string) {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');

    const rows = await prisma.cartItem.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: 'asc' },
      include: {
        product: {
          include: { images: { where: { isPrimary: true }, take: 1 } },
        },
      },
    });

    return rows
      .filter((r) => !r.product.deletedAt && r.product.isActive && r.product.status === 'ACTIVE')
      .map((r) => {
        const regularPrice = Number(r.product.price);
        const discount = r.product.discountPrice != null ? Number(r.product.discountPrice) : null;
        const unitPrice = discount !== null && discount > 0 && discount < regularPrice ? discount : regularPrice;
        const maxStock = r.product.manageStock ? r.product.stockQuantity : null;
        const quantity = maxStock !== null ? Math.min(r.quantity, Math.max(1, maxStock)) : r.quantity;
        return {
          productId: r.product.id,
          slug: r.product.slug,
          sku: r.product.sku,
          name: r.product.name,
          imageUrl: r.product.images[0]?.imageUrl ?? null,
          unitPrice,
          regularPrice,
          quantity,
          maxStock,
          unit: r.product.unit || 'piece',
          moq: r.product.moq || 1,
        };
      });
  },

  async syncCart(userId: string, guestItems: Array<{ productId: string; quantity: number }>) {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');

    if (guestItems.length > 0) {
      const productIds = guestItems.map((i) => i.productId);
      const validProducts = await prisma.product.findMany({
        where: { id: { in: productIds }, deletedAt: null, isActive: true, status: 'ACTIVE' },
        select: { id: true, manageStock: true, stockQuantity: true },
      });
      const productMap = new Map(validProducts.map((p) => [p.id, p]));

      for (const item of guestItems) {
        const prod = productMap.get(item.productId);
        if (!prod) continue;
        const safeQty = Math.max(1, Math.floor(item.quantity));
        const existing = await prisma.cartItem.findUnique({
          where: { customerId_productId: { customerId: customer.id, productId: prod.id } },
        });
        const merged = existing ? Math.max(existing.quantity, safeQty) : safeQty;
        const capped = prod.manageStock ? Math.min(merged, Math.max(1, prod.stockQuantity)) : merged;

        await prisma.cartItem.upsert({
          where: { customerId_productId: { customerId: customer.id, productId: prod.id } },
          update: { quantity: capped },
          create: { customerId: customer.id, productId: prod.id, quantity: capped },
        });
      }
    }

    return this.getCart(userId);
  },

  async setCartItem(userId: string, productId: string, quantity: number) {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');

    if (quantity <= 0) {
      await prisma.cartItem.deleteMany({ where: { customerId: customer.id, productId } });
      return this.getCart(userId);
    }

    const prod = await prisma.product.findFirst({
      where: { id: productId, deletedAt: null, isActive: true, status: 'ACTIVE' },
    });
    if (!prod) throw new NotFoundError('Product unavailable');
    const capped = prod.manageStock ? Math.min(Math.floor(quantity), Math.max(1, prod.stockQuantity)) : Math.floor(quantity);

    await prisma.cartItem.upsert({
      where: { customerId_productId: { customerId: customer.id, productId } },
      update: { quantity: Math.max(1, capped) },
      create: { customerId: customer.id, productId, quantity: Math.max(1, capped) },
    });

    return this.getCart(userId);
  },

  async removeCartItem(userId: string, productId: string) {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');
    await prisma.cartItem.deleteMany({ where: { customerId: customer.id, productId } });
    return this.getCart(userId);
  },

  async clearCart(userId: string) {
    const customer = await prisma.customer.findUnique({ where: { userId } });
    if (!customer) throw new NotFoundError('Customer not found');
    await prisma.cartItem.deleteMany({ where: { customerId: customer.id } });
    return [];
  },
};
