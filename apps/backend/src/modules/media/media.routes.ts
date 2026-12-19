import { Router } from 'express';
import { MediaEntityType } from '@prisma/client';
import { mediaService } from './media.service';
import { prisma } from '../../config/prisma';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { imageUpload, validateImageSignatures } from '../../middlewares/upload.middleware';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { buildPaginationMeta } from '../../utils/helpers';
import { mediaEntityTypeSchema, uuidSchema } from '@hike/shared-validation';
import { z } from 'zod';
import { logAdminActivity } from '../activity/activity.service';

export const adminMediaRouter = Router();

adminMediaRouter.use(requireAuth);

adminMediaRouter.get(
  '/',
  requirePermission('media:write'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 24)));
    const skip = (page - 1) * limit;
    const entityType = req.query.entityType ? mediaEntityTypeSchema.parse(req.query.entityType) : undefined;

    const where = entityType ? { entityType } : {};
    const [assets, total] = await Promise.all([
      prisma.mediaAsset.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      prisma.mediaAsset.count({ where }),
    ]);

    sendSuccess(
      res,
      assets.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
      undefined,
      200,
      buildPaginationMeta(page, limit, total),
    );
  }),
);

adminMediaRouter.post(
  '/upload',
  requirePermission('media:write'),
  imageUpload.array('images', 10),
  validateImageSignatures,
  asyncHandler(async (req, res) => {
    const entityTypeRaw = req.body.entityType || 'PRODUCT';
    const entityType = mediaEntityTypeSchema.parse(entityTypeRaw) as MediaEntityType;
    const altText = typeof req.body.altText === 'string' ? req.body.altText.trim().slice(0, 255) : undefined;

    const files = (req.files as Express.Multer.File[]) || [];
    const uploaded = [];
    for (const file of files) {
      const asset = await mediaService.uploadFile(file, {
        entityType,
        altText,
        uploadedBy: req.user!.sub,
      });
      uploaded.push(asset);
    }

    await logAdminActivity({
      action: 'MEDIA_UPLOADED',
      entityType: 'media_assets',
      metadata: { count: uploaded.length, entityType },
      req,
    });

    sendSuccess(res, uploaded, `${uploaded.length} image(s) uploaded successfully`, 201);
  }),
);

adminMediaRouter.delete(
  '/:id',
  requirePermission('media:write'),
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    uuidSchema.parse(id);
    await mediaService.deleteAssetById(id);
    await logAdminActivity({
      action: 'MEDIA_DELETED',
      entityType: 'media_assets',
      entityId: id,
      req,
    });
    sendSuccess(res, { deleted: true }, 'Image deleted successfully');
  }),
);
