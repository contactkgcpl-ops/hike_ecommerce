import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createBannerSchema, updateBannerSchema, uuidSchema } from '@hike/shared-validation';
import { z } from 'zod';
import { NotFoundError } from '../../utils/errors';

export const publicBannersRouter = Router();

publicBannersRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
      orderBy: [{ placement: 'asc' }, { displayOrder: 'asc' }],
    });
    sendSuccess(res, banners);
  }),
);

export const adminBannersRouter = Router();
adminBannersRouter.use(requireAuth);

adminBannersRouter.get(
  '/',
  requirePermission('media:write'),
  asyncHandler(async (_req, res) => {
    const banners = await prisma.banner.findMany({
      orderBy: [{ placement: 'asc' }, { displayOrder: 'asc' }],
    });
    sendSuccess(res, banners);
  }),
);

adminBannersRouter.post(
  '/',
  requirePermission('media:write'),
  validate({ body: createBannerSchema }),
  asyncHandler(async (req, res) => {
    const banner = await prisma.banner.create({ data: req.body });
    sendSuccess(res, banner, 'Banner created', 201);
  }),
);

adminBannersRouter.put(
  '/:id',
  requirePermission('media:write'),
  validate({ params: z.object({ id: uuidSchema }), body: updateBannerSchema }),
  asyncHandler(async (req, res) => {
    const exists = await prisma.banner.findUnique({ where: { id: req.params.id } });
    if (!exists) throw new NotFoundError('Banner not found');
    const banner = await prisma.banner.update({ where: { id: req.params.id }, data: req.body });
    sendSuccess(res, banner, 'Banner updated');
  }),
);

adminBannersRouter.delete(
  '/:id',
  requirePermission('media:write'),
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    await prisma.banner.delete({ where: { id: req.params.id } });
    sendSuccess(res, { deleted: true }, 'Banner deleted');
  }),
);
