import { prisma } from '../../config/prisma';
import { CategoryDTO } from '@hike/shared-types';
import { CreateCategoryInput, UpdateCategoryInput } from '@hike/shared-validation';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors';
import { slugify } from '../../utils/helpers';

function mapCategory(
  c: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    imagePublicId: string | null;
    parentCategoryId: string | null;
    displayOrder: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count?: { products: number };
  },
  isAdmin = false,
): CategoryDTO {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    imageUrl: c.imageUrl,
    ...(isAdmin ? { imagePublicId: c.imagePublicId } : {}),
    parentCategoryId: c.parentCategoryId,
    displayOrder: c.displayOrder,
    isActive: c.isActive,
    productCount: c._count?.products ?? 0,
    ...(isAdmin
      ? {
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        }
      : {}),
  };
}

export const categoriesService = {
  async listPublic(): Promise<CategoryDTO[]> {
    const rows = await prisma.category.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            products: { where: { isActive: true, status: 'ACTIVE', deletedAt: null } },
          },
        },
      },
    });
    return rows.map((r) => mapCategory(r, false));
  },

  async getPublicBySlug(slug: string): Promise<CategoryDTO> {
    const row = await prisma.category.findFirst({
      where: { slug, isActive: true, deletedAt: null },
      include: {
        _count: {
          select: {
            products: { where: { isActive: true, status: 'ACTIVE', deletedAt: null } },
          },
        },
      },
    });
    if (!row) throw new NotFoundError('Category not found');
    return mapCategory(row, false);
  },

  async listAdmin(): Promise<CategoryDTO[]> {
    const rows = await prisma.category.findMany({
      where: { deletedAt: null },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            products: { where: { deletedAt: null } },
          },
        },
      },
    });
    return rows.map((r) => mapCategory(r, true));
  },

  async create(input: CreateCategoryInput, userId: string): Promise<CategoryDTO> {
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    const exists = await prisma.category.findUnique({ where: { slug } });
    if (exists) throw new ConflictError(`A category with slug "${slug}" already exists`);

    const parentCategoryId = input.parentCategoryId ? input.parentCategoryId : null;
    if (parentCategoryId) {
      const parent = await prisma.category.findFirst({ where: { id: parentCategoryId, deletedAt: null } });
      if (!parent) throw new BadRequestError('Parent category does not exist');
    }

    const created = await prisma.category.create({
      data: {
        name: input.name,
        slug,
        description: input.description ?? null,
        imageUrl: input.imageUrl || null,
        imagePublicId: input.imagePublicId ?? null,
        parentCategoryId,
        displayOrder: input.displayOrder ?? 0,
        isActive: input.isActive ?? true,
        createdBy: userId,
        updatedBy: userId,
      },
      include: { _count: { select: { products: true } } },
    });

    return mapCategory(created, true);
  },

  async update(id: string, input: UpdateCategoryInput, userId: string): Promise<CategoryDTO> {
    const existing = await prisma.category.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Category not found');

    if (input.parentCategoryId === id) {
      throw new BadRequestError('A category cannot be its own parent');
    }

    const slug = input.slug ? slugify(input.slug) : undefined;
    if (slug && slug !== existing.slug) {
      const dup = await prisma.category.findFirst({ where: { slug, NOT: { id } } });
      if (dup) throw new ConflictError(`Slug "${slug}" is already in use`);
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(slug ? { slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl || null } : {}),
        ...(input.imagePublicId !== undefined ? { imagePublicId: input.imagePublicId } : {}),
        ...(input.parentCategoryId !== undefined
          ? { parentCategoryId: input.parentCategoryId || null }
          : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedBy: userId,
      },
      include: { _count: { select: { products: { where: { deletedAt: null } } } } },
    });

    return mapCategory(updated, true);
  },

  async remove(id: string): Promise<void> {
    const existing = await prisma.category.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Category not found');

    const activeProducts = await prisma.product.count({
      where: { categoryId: id, deletedAt: null, isActive: true },
    });
    if (activeProducts > 0) {
      throw new BadRequestError(
        `Cannot delete category with ${activeProducts} active product(s). Reassign or deactivate them first.`,
      );
    }

    const childCount = await prisma.category.count({
      where: { parentCategoryId: id, deletedAt: null },
    });
    if (childCount > 0) {
      throw new BadRequestError(
        `Cannot delete category with ${childCount} subcategory(ies). Reassign or delete them first.`,
      );
    }

    await prisma.category.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  },
};
