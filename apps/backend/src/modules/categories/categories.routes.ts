import { Router } from 'express';
import { categoriesService } from './categories.service';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createCategorySchema, updateCategorySchema, uuidSchema } from '@hike/shared-validation';
import { z } from 'zod';
import { logAdminActivity } from '../activity/activity.service';

export const publicCategoriesRouter = Router();

publicCategoriesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await categoriesService.listPublic();
    sendSuccess(res, categories);
  }),
);

publicCategoriesRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const category = await categoriesService.getPublicBySlug(req.params.slug);
    sendSuccess(res, category);
  }),
);

export const adminCategoriesRouter = Router();
adminCategoriesRouter.use(requireAuth);

adminCategoriesRouter.get(
  '/',
  requirePermission('categories:read'),
  asyncHandler(async (_req, res) => {
    const categories = await categoriesService.listAdmin();
    sendSuccess(res, categories);
  }),
);

adminCategoriesRouter.post(
  '/',
  requirePermission('categories:write'),
  validate({ body: createCategorySchema }),
  asyncHandler(async (req, res) => {
    const category = await categoriesService.create(req.body, req.user!.sub);
    await logAdminActivity({
      action: 'CATEGORY_CREATED',
      entityType: 'categories',
      entityId: category.id,
      metadata: { name: category.name },
      req,
    });
    sendSuccess(res, category, 'Category created successfully', 201);
  }),
);

adminCategoriesRouter.put(
  '/:id',
  requirePermission('categories:write'),
  validate({ params: z.object({ id: uuidSchema }), body: updateCategorySchema }),
  asyncHandler(async (req, res) => {
    const category = await categoriesService.update(req.params.id, req.body, req.user!.sub);
    await logAdminActivity({
      action: 'CATEGORY_UPDATED',
      entityType: 'categories',
      entityId: category.id,
      metadata: { name: category.name },
      req,
    });
    sendSuccess(res, category, 'Category updated successfully');
  }),
);

adminCategoriesRouter.delete(
  '/:id',
  requirePermission('categories:write'),
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    await categoriesService.remove(req.params.id);
    await logAdminActivity({
      action: 'CATEGORY_DELETED',
      entityType: 'categories',
      entityId: req.params.id,
      req,
    });
    sendSuccess(res, { deleted: true }, 'Category deleted successfully');
  }),
);
