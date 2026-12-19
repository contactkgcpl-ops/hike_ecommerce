import { Router } from 'express';
import { OrderStatus } from '@prisma/client';
import { ordersService } from './orders.service';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { optionalCustomerAuth } from '../../middlewares/customerAuth.middleware';
import { orderRateLimiter } from '../../middlewares/rateLimit.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  adminOrderQuerySchema,
  createOrderSchema,
  updateOrderNotesSchema,
  updateOrderStatusSchema,
  uuidSchema,
} from '@hike/shared-validation';
import { z } from 'zod';
import { logAdminActivity } from '../activity/activity.service';

export const publicOrdersRouter = Router();

publicOrdersRouter.post(
  '/',
  optionalCustomerAuth,
  orderRateLimiter,
  validate({ body: createOrderSchema }),
  asyncHandler(async (req, res) => {
    const confirmation = await ordersService.createGuestOrder(req.body, req.customer?.sub);
    sendSuccess(res, confirmation, 'Order placed successfully', 201);
  }),
);

publicOrdersRouter.get(
  '/:orderNumber',
  asyncHandler(async (req, res) => {
    const confirmation = await ordersService.getPublicByOrderNumber(req.params.orderNumber);
    sendSuccess(res, confirmation);
  }),
);

export const adminOrdersRouter = Router();
adminOrdersRouter.use(requireAuth);

adminOrdersRouter.get(
  '/export',
  requirePermission('orders:read'),
  asyncHandler(async (req, res) => {
    const csv = await ordersService.exportCsv({
      status: req.query.status as OrderStatus | undefined,
      dateFrom: req.query.dateFrom as string | undefined,
      dateTo: req.query.dateTo as string | undefined,
      search: req.query.search as string | undefined,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.status(200).send(csv);
  }),
);

adminOrdersRouter.get(
  '/',
  requirePermission('orders:read'),
  validate({ query: adminOrderQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await ordersService.listAdmin(req.query as never);
    sendSuccess(res, result.items, undefined, 200, result.meta);
  }),
);

adminOrdersRouter.get(
  '/:id',
  requirePermission('orders:read'),
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    const order = await ordersService.getAdminById(req.params.id);
    sendSuccess(res, order);
  }),
);

adminOrdersRouter.patch(
  '/:id/status',
  requirePermission('orders:write'),
  validate({ params: z.object({ id: uuidSchema }), body: updateOrderStatusSchema }),
  asyncHandler(async (req, res) => {
    const order = await ordersService.updateStatus(
      req.params.id,
      req.body.status,
      req.body.note,
      req.user!.sub,
    );
    await logAdminActivity({
      action: 'ORDER_STATUS_UPDATED',
      entityType: 'orders',
      entityId: order.id,
      metadata: { orderNumber: order.orderNumber, status: order.status },
      req,
    });
    sendSuccess(res, order, 'Order status updated');
  }),
);

adminOrdersRouter.patch(
  '/:id/notes',
  requirePermission('orders:write'),
  validate({ params: z.object({ id: uuidSchema }), body: updateOrderNotesSchema }),
  asyncHandler(async (req, res) => {
    const order = await ordersService.updateAdminNotes(req.params.id, req.body.adminNotes);
    sendSuccess(res, order, 'Admin notes saved');
  }),
);
