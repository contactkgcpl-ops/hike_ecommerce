import { Router } from 'express';
import { productsService } from './products.service';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import {
  createProductSchema,
  productQuerySchema,
  updateProductSchema,
  uuidSchema,
} from '@hike/shared-validation';
import { z } from 'zod';
import { logAdminActivity } from '../activity/activity.service';

export const publicProductsRouter = Router();

publicProductsRouter.get(
  '/',
  validate({ query: productQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await productsService.listPublic(req.query as never);
    sendSuccess(res, result.items, undefined, 200, result.meta);
  }),
);

publicProductsRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const result = await productsService.getPublicBySlug(req.params.slug);
    sendSuccess(res, result);
  }),
);

export const adminProductsRouter = Router();
adminProductsRouter.use(requireAuth);

adminProductsRouter.get(
  '/',
  requirePermission('products:read'),
  validate({ query: productQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await productsService.listAdmin(req.query as never);
    sendSuccess(res, result.items, undefined, 200, result.meta);
  }),
);

adminProductsRouter.get(
  '/next-sku',
  requirePermission('products:read'),
  asyncHandler(async (_req, res) => {
    const sku = await productsService.getNextSku();
    sendSuccess(res, { sku });
  }),
);

adminProductsRouter.get(
  '/:id',
  requirePermission('products:read'),
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    const product = await productsService.getAdminById(req.params.id);
    sendSuccess(res, product);
  }),
);

adminProductsRouter.post(
  '/',
  requirePermission('products:write'),
  validate({ body: createProductSchema }),
  asyncHandler(async (req, res) => {
    const product = await productsService.create(req.body, req.user!.sub);
    await logAdminActivity({
      action: 'PRODUCT_CREATED',
      entityType: 'products',
      entityId: product.id,
      metadata: { sku: product.sku, name: product.name },
      req,
    });
    sendSuccess(res, product, 'Product created successfully', 201);
  }),
);

adminProductsRouter.put(
  '/:id',
  requirePermission('products:write'),
  validate({ params: z.object({ id: uuidSchema }), body: updateProductSchema }),
  asyncHandler(async (req, res) => {
    const product = await productsService.update(req.params.id, req.body, req.user!.sub);
    await logAdminActivity({
      action: 'PRODUCT_UPDATED',
      entityType: 'products',
      entityId: product.id,
      metadata: { sku: product.sku, name: product.name },
      req,
    });
    sendSuccess(res, product, 'Product updated successfully');
  }),
);

adminProductsRouter.patch(
  '/:id/toggle-active',
  requirePermission('products:write'),
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    const product = await productsService.toggleActive(req.params.id, req.user!.sub);
    await logAdminActivity({
      action: 'PRODUCT_STATUS_TOGGLED',
      entityType: 'products',
      entityId: product.id,
      metadata: { isActive: product.isActive },
      req,
    });
    sendSuccess(res, product, `Product ${product.isActive ? 'activated' : 'deactivated'}`);
  }),
);

adminProductsRouter.delete(
  '/:id',
  requirePermission('products:write'),
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    await productsService.softDelete(req.params.id, req.user!.sub);
    await logAdminActivity({
      action: 'PRODUCT_ARCHIVED',
      entityType: 'products',
      entityId: req.params.id,
      req,
    });
    sendSuccess(res, { archived: true }, 'Product archived safely (order history preserved)');
  }),
);
