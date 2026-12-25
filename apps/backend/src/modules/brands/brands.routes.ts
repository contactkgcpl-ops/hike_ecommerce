import { Router } from 'express';
import { ProductStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { createBrandSchema, updateBrandSchema, uuidSchema } from '@hike/shared-validation';
import { ConflictError, NotFoundError } from '../../utils/errors';
import { slugify } from '../../utils/helpers';
import { logAdminActivity } from '../activity/activity.service';

export const publicBrandsRouter = Router();

publicBrandsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const brands = await prisma.brand.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            products: {
              where: { deletedAt: null, isActive: true, status: ProductStatus.ACTIVE },
            },
          },
        },
      },
    });

    sendSuccess(
      res,
      brands.map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        logoUrl: b.logoUrl,
        displayOrder: b.displayOrder,
        isActive: b.isActive,
        productCount: b._count.products,
      })),
    );
  }),
);

export const adminBrandsRouter = Router();
adminBrandsRouter.use(requireAuth);

adminBrandsRouter.get(
  '/',
  requirePermission('categories:read'),
  asyncHandler(async (_req, res) => {
    const brands = await prisma.brand.findMany({
      where: { deletedAt: null },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            products: {
              where: { deletedAt: null },
            },
          },
        },
      },
    });

    sendSuccess(
      res,
      brands.map((b) => ({
        id: b.id,
        name: b.name,
        slug: b.slug,
        description: b.description,
        logoUrl: b.logoUrl,
        logoPublicId: b.logoPublicId,
        displayOrder: b.displayOrder,
        isActive: b.isActive,
        productCount: b._count.products,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
      })),
    );
  }),
);

adminBrandsRouter.post(
  '/',
  requirePermission('categories:write'),
  validate({ body: createBrandSchema }),
  asyncHandler(async (req, res) => {
    const slug = req.body.slug ? slugify(req.body.slug) : slugify(req.body.name);
    const exists = await prisma.brand.findUnique({ where: { slug } });
    if (exists) {
      throw new ConflictError(`Brand slug "${slug}" is already in use`);
    }

    const brand = await prisma.brand.create({
      data: {
        name: req.body.name,
        slug,
        description: req.body.description || null,
        logoUrl: req.body.logoUrl || null,
        logoPublicId: req.body.logoPublicId || null,
        displayOrder: req.body.displayOrder ?? 0,
        isActive: req.body.isActive ?? true,
      },
    });

    await logAdminActivity({
      action: 'BRAND_CREATED',
      entityType: 'brands',
      entityId: brand.id,
      metadata: { name: brand.name, slug: brand.slug },
      req,
    });

    sendSuccess(res, brand, 'Brand created successfully', 201);
  }),
);

adminBrandsRouter.put(
  '/:id',
  requirePermission('categories:write'),
  validate({ params: z.object({ id: uuidSchema }), body: updateBrandSchema }),
  asyncHandler(async (req, res) => {
    const existing = await prisma.brand.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Brand not found');

    const slug = req.body.slug ? slugify(req.body.slug) : undefined;
    if (slug && slug !== existing.slug) {
      const dup = await prisma.brand.findFirst({ where: { slug, NOT: { id: existing.id } } });
      if (dup) throw new ConflictError(`Brand slug "${slug}" is already in use`);
    }

    const brand = await prisma.brand.update({
      where: { id: existing.id },
      data: {
        ...(req.body.name !== undefined ? { name: req.body.name } : {}),
        ...(slug ? { slug } : {}),
        ...(req.body.description !== undefined ? { description: req.body.description || null } : {}),
        ...(req.body.logoUrl !== undefined ? { logoUrl: req.body.logoUrl || null } : {}),
        ...(req.body.logoPublicId !== undefined ? { logoPublicId: req.body.logoPublicId || null } : {}),
        ...(req.body.displayOrder !== undefined ? { displayOrder: req.body.displayOrder } : {}),
        ...(req.body.isActive !== undefined ? { isActive: req.body.isActive } : {}),
      },
    });

    await logAdminActivity({
      action: 'BRAND_UPDATED',
      entityType: 'brands',
      entityId: brand.id,
      metadata: { name: brand.name },
      req,
    });

    sendSuccess(res, brand, 'Brand updated successfully');
  }),
);

adminBrandsRouter.delete(
  '/:id',
  requirePermission('categories:write'),
  validate({ params: z.object({ id: uuidSchema }) }),
  asyncHandler(async (req, res) => {
    const existing = await prisma.brand.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Brand not found');

    // Detach from any products safely before soft deleting
    await prisma.$transaction([
      prisma.product.updateMany({ where: { brandId: existing.id }, data: { brandId: null } }),
      prisma.brand.update({
        where: { id: existing.id },
        data: { deletedAt: new Date(), isActive: false },
      }),
    ]);

    await logAdminActivity({
      action: 'BRAND_DELETED',
      entityType: 'brands',
      entityId: existing.id,
      metadata: { name: existing.name },
      req,
    });

    sendSuccess(res, { deleted: true }, 'Brand deleted successfully');
  }),
);
