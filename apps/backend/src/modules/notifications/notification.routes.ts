import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { buildPaginationMeta } from '../../utils/helpers';
import { validate } from '../../middlewares/validate.middleware';
import { paginationQuerySchema } from '@hike/shared-validation';

export const adminNotificationsRouter = Router();

adminNotificationsRouter.get(
  '/',
  requireAuth,
  requirePermission('notifications:read'),
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      prisma.notificationLog.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { order: { select: { orderNumber: true } } },
      }),
      prisma.notificationLog.count(),
    ]);

    sendSuccess(
      res,
      logs.map((l) => ({
        id: l.id,
        orderId: l.orderId,
        order: l.order,
        channel: l.channel,
        recipient: l.recipient,
        subject: l.subject,
        status: l.status,
        errorMessage: l.errorMessage,
        sentAt: l.sentAt ? l.sentAt.toISOString() : null,
        createdAt: l.createdAt.toISOString(),
      })),
      undefined,
      200,
      buildPaginationMeta(page, limit, total),
    );
  }),
);
