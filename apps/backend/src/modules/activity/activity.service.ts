import { prisma } from '../../config/prisma';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { logger } from '../../config/logger';

export async function logAdminActivity(params: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  req?: Request;
}): Promise<void> {
  try {
    await prisma.adminActivityLog.create({
      data: {
        userId: params.userId ?? params.req?.user?.sub ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        metadata: params.metadata,
        ipAddress: params.req?.ip?.slice(0, 100) ?? null,
        userAgent: params.req?.headers['user-agent']?.slice(0, 500) ?? null,
      },
    });
  } catch (err) {
    logger.warn({ err, action: params.action }, 'Failed to write admin activity log');
  }
}
