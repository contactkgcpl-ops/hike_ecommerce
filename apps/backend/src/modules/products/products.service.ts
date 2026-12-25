import { Prisma, ProductStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ProductDTO } from '@hike/shared-types';
import { CreateProductInput, UpdateProductInput } from '@hike/shared-validation';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors';
import { buildPaginationMeta, slugify } from '../../utils/helpers';
import { mediaService } from '../media/media.service';

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
  images: { orderBy: [{ isPrimary: 'desc' as const }, { displayOrder: 'asc' as const }] },
  specifications: { orderBy: { displayOrder: 'asc' as const } },
} satisfies Prisma.ProductInclude;

type ProductWithRelations = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

function mapProduct(p: ProductWithRelations, isAdmin = false): ProductDTO {
  const price = Number(p.price);
  const discountPrice = p.discountPrice != null ? Number(p.discountPrice) : null;
  const hasDiscount = discountPrice !== null && discountPrice > 0 && discountPrice < price;
  const effectivePrice = hasDiscount ? discountPrice! : price;
  const primaryImage = p.images.find((i) => i.isPrimary) || p.images[0] || null;
  const inStock = !p.manageStock || p.stockQuantity > 0;

  return {
    id: p.id,
    supplierId: isAdmin ? p.supplierId : undefined,
    categoryId: p.categoryId,
    category: p.category,
    brandId: p.brandId,
    brand: p.brand,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    shortDescription: p.shortDescription,
    fullDescription: p.fullDescription,
    price,
    discountPrice: hasDiscount ? discountPrice : null,
    effectivePrice,
    ...(isAdmin ? { costPrice: p.costPrice != null ? Number(p.costPrice) : null } : {}),
    stockQuantity: p.stockQuantity,
    unit: p.unit || 'piece',
    moq: p.moq || 1,
    manageStock: p.manageStock,
    inStock,
    status: p.status,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    isPopular: p.isPopular,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    images: p.images.map((i) => ({
      id: i.id,
      productId: i.productId,
      cloudinaryPublicId: i.cloudinaryPublicId,
      imageUrl: i.imageUrl,
      altText: i.altText,
      displayOrder: i.displayOrder,
      isPrimary: i.isPrimary,
      ...(isAdmin ? { createdAt: i.createdAt.toISOString() } : {}),
    })),
    specifications: p.specifications.map((s) => ({
      id: s.id,
      label: s.label,
      value: s.value,
      displayOrder: s.displayOrder,
    })),
    primaryImageUrl: primaryImage?.imageUrl ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export interface ProductListFilters {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  categoryId?: string;
  brand?: string;
  brandId?: string;
  featured?: boolean;
  popular?: boolean;
  status?: ProductStatus;
  isActive?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name_asc' | 'popular';
}

function buildOrderBy(sort?: ProductListFilters['sort']): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case 'price_asc':
      return [{ price: 'asc' }];
    case 'price_desc':
      return [{ price: 'desc' }];
    case 'name_asc':
      return [{ name: 'asc' }];
    case 'popular':
      return [{ isPopular: 'desc' }, { createdAt: 'desc' }];
    case 'newest':
    default:
      return [{ createdAt: 'desc' }];
  }
}

async function getNextSequentialSku(): Promise<string> {
  const existing = await prisma.product.findMany({
    where: { sku: { startsWith: 'HK-' } },
    select: { sku: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    const match = /^HK-(\d+)$/.exec(row.sku);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }

  for (let offset = 1; offset <= 50; offset++) {
    const candidate = `HK-${String(maxNum + offset).padStart(5, '0')}`;
    const dup = await prisma.product.findUnique({ where: { sku: candidate }, select: { id: true } });
    if (!dup) return candidate;
  }

  return `HK-${Date.now().toString().slice(-6)}`;
}

export const productsService = {
  async getNextSku(): Promise<string> {
    return getNextSequentialSku();
  },
  async listPublic(filters: ProductListFilters) {
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      isActive: true,
      status: ProductStatus.ACTIVE,
      category: { isActive: true, deletedAt: null },
    };

    if (filters.featured !== undefined) where.isFeatured = filters.featured;
    if (filters.popular !== undefined) where.isPopular = filters.popular;
    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.brandId) where.brandId = filters.brandId;
    if (filters.brand) {
      where.brand = { slug: filters.brand, isActive: true, deletedAt: null };
    }
    if (filters.category) {
      where.category = {
        isActive: true,
        deletedAt: null,
        OR: [
          { slug: filters.category },
          { parent: { slug: filters.category } },
        ],
      };
    }
    if (filters.search) {
      const q = filters.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
      ];
    }

    const skip = (filters.page - 1) * filters.limit;
    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: buildOrderBy(filters.sort),
        skip,
        take: filters.limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      items: rows.map((r) => mapProduct(r, false)),
      meta: buildPaginationMeta(filters.page, filters.limit, total),
    };
  },

  async getPublicBySlug(slug: string) {
    const product = await prisma.product.findFirst({
      where: {
        slug,
        deletedAt: null,
        isActive: true,
        status: ProductStatus.ACTIVE,
      },
      include: productInclude,
    });
    if (!product) throw new NotFoundError('Product not found');

    const relatedRows = await prisma.product.findMany({
      where: {
        categoryId: product.categoryId,
        id: { not: product.id },
        deletedAt: null,
        isActive: true,
        status: ProductStatus.ACTIVE,
      },
      include: productInclude,
      take: 4,
      orderBy: [{ isPopular: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      product: mapProduct(product, false),
      relatedProducts: relatedRows.map((r) => mapProduct(r, false)),
    };
  },

  async listAdmin(filters: ProductListFilters) {
    const where: Prisma.ProductWhereInput = { deletedAt: null };
    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.brandId) where.brandId = filters.brandId;
    if (filters.brand) where.brand = { slug: filters.brand, deletedAt: null };
    if (filters.status) where.status = filters.status;
    if (filters.isActive !== undefined) where.isActive = filters.isActive;
    if (filters.search) {
      const q = filters.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
      ];
    }

    const skip = (filters.page - 1) * filters.limit;
    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: buildOrderBy(filters.sort),
        skip,
        take: filters.limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      items: rows.map((r) => mapProduct(r, true)),
      meta: buildPaginationMeta(filters.page, filters.limit, total),
    };
  },

  async getAdminById(id: string): Promise<ProductDTO> {
    const row = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: productInclude,
    });
    if (!row) throw new NotFoundError('Product not found');
    return mapProduct(row, true);
  },

  async create(input: CreateProductInput, userId: string): Promise<ProductDTO> {
    const category = await prisma.category.findFirst({ where: { id: input.categoryId, deletedAt: null } });
    if (!category) throw new BadRequestError('Selected category does not exist');

    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    const requestedSku = input.sku ? input.sku.trim().toUpperCase() : '';
    const sku = requestedSku || (await getNextSequentialSku());
    const [slugExists, skuExists] = await Promise.all([
      prisma.product.findUnique({ where: { slug } }),
      prisma.product.findUnique({ where: { sku } }),
    ]);
    if (slugExists) throw new ConflictError(`Slug "${slug}" is already in use`);
    if (skuExists) throw new ConflictError(`SKU "${sku}" already exists`);

    const normalizedImages = input.images.map((img, idx) => ({
      cloudinaryPublicId: img.cloudinaryPublicId,
      imageUrl: img.imageUrl,
      altText: img.altText ?? input.name,
      displayOrder: img.displayOrder ?? idx,
      isPrimary: img.isPrimary,
    }));
    if (normalizedImages.length > 0 && !normalizedImages.some((i) => i.isPrimary)) {
      normalizedImages[0].isPrimary = true;
    }

    const created = await prisma.product.create({
      data: {
        name: input.name,
        slug,
        sku,
        categoryId: input.categoryId,
        brandId: input.brandId || null,
        supplierId: input.supplierId ?? null,
        shortDescription: input.shortDescription ?? null,
        fullDescription: input.fullDescription ?? null,
        price: input.price,
        discountPrice: input.discountPrice && input.discountPrice > 0 ? input.discountPrice : null,
        costPrice: input.costPrice ?? null,
        stockQuantity: input.stockQuantity,
        unit: input.unit || 'piece',
        moq: input.moq || 1,
        manageStock: input.manageStock,
        status: input.status,
        isActive: input.status === 'ACTIVE' ? input.isActive : false,
        isFeatured: input.isFeatured,
        isPopular: input.isPopular,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        createdBy: userId,
        updatedBy: userId,
        images: { create: normalizedImages },
        specifications: {
          create: input.specifications.map((s, idx) => ({
            label: s.label,
            value: s.value,
            displayOrder: s.displayOrder ?? idx,
          })),
        },
      },
      include: productInclude,
    });

    return mapProduct(created, true);
  },

  async update(id: string, input: UpdateProductInput, userId: string): Promise<ProductDTO> {
    const existing = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: { images: true },
    });
    if (!existing) throw new NotFoundError('Product not found');

    const effectivePrice = input.price ?? Number(existing.price);
    const effectiveDiscount =
      input.discountPrice !== undefined
        ? input.discountPrice
        : existing.discountPrice != null
          ? Number(existing.discountPrice)
          : null;
    if (effectiveDiscount !== null && effectiveDiscount > 0 && effectiveDiscount >= effectivePrice) {
      throw new BadRequestError('Discount price must be less than regular price');
    }

    const slug = input.slug ? slugify(input.slug) : undefined;
    if (slug && slug !== existing.slug) {
      const dup = await prisma.product.findFirst({ where: { slug, NOT: { id } } });
      if (dup) throw new ConflictError(`Slug "${slug}" is already in use`);
    }
    if (input.sku && input.sku !== existing.sku) {
      const dup = await prisma.product.findFirst({ where: { sku: input.sku, NOT: { id } } });
      if (dup) throw new ConflictError(`SKU "${input.sku}" already exists`);
    }

    const removedPublicIds: string[] = [];

    const updated = await prisma.$transaction(async (tx) => {
      if (input.images !== undefined) {
        const keepPublicIds = new Set(input.images.map((i) => i.cloudinaryPublicId));
        for (const oldImg of existing.images) {
          if (!keepPublicIds.has(oldImg.cloudinaryPublicId)) {
            removedPublicIds.push(oldImg.cloudinaryPublicId);
          }
        }
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (input.images.length > 0) {
          const imgs = input.images.map((img, idx) => ({
            productId: id,
            cloudinaryPublicId: img.cloudinaryPublicId,
            imageUrl: img.imageUrl,
            altText: img.altText ?? input.name ?? existing.name,
            displayOrder: img.displayOrder ?? idx,
            isPrimary: img.isPrimary,
          }));
          if (!imgs.some((i) => i.isPrimary)) imgs[0].isPrimary = true;
          await tx.productImage.createMany({ data: imgs });
        }
      }

      if (input.specifications !== undefined) {
        await tx.productSpecification.deleteMany({ where: { productId: id } });
        if (input.specifications.length > 0) {
          await tx.productSpecification.createMany({
            data: input.specifications.map((s, idx) => ({
              productId: id,
              label: s.label,
              value: s.value,
              displayOrder: s.displayOrder ?? idx,
            })),
          });
        }
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(slug ? { slug } : {}),
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.brandId !== undefined ? { brandId: input.brandId || null } : {}),
          ...(input.supplierId !== undefined ? { supplierId: input.supplierId } : {}),
          ...(input.shortDescription !== undefined ? { shortDescription: input.shortDescription } : {}),
          ...(input.fullDescription !== undefined ? { fullDescription: input.fullDescription } : {}),
          ...(input.price !== undefined ? { price: input.price } : {}),
          ...(input.discountPrice !== undefined
            ? { discountPrice: input.discountPrice && input.discountPrice > 0 ? input.discountPrice : null }
            : {}),
          ...(input.costPrice !== undefined ? { costPrice: input.costPrice } : {}),
          ...(input.stockQuantity !== undefined ? { stockQuantity: input.stockQuantity } : {}),
          ...(input.unit !== undefined ? { unit: input.unit } : {}),
          ...(input.moq !== undefined ? { moq: input.moq } : {}),
          ...(input.manageStock !== undefined ? { manageStock: input.manageStock } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
          ...(input.isPopular !== undefined ? { isPopular: input.isPopular } : {}),
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
          ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
          updatedBy: userId,
        },
        include: productInclude,
      });
    });

    // Clean up detached Cloudinary images safely after DB commit
    for (const publicId of removedPublicIds) {
      const stillReferenced = await prisma.productImage.count({ where: { cloudinaryPublicId: publicId } });
      if (stillReferenced === 0) {
        await mediaService.safeDeleteFromCloud(publicId);
      }
    }

    return mapProduct(updated, true);
  },

  async softDelete(id: string, userId: string): Promise<{ archived: boolean }> {
    const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Product not found');

    // Keep product images intact for historical order/product retention requirements
    await prisma.product.update({
      where: { id },
      data: {
        status: ProductStatus.ARCHIVED,
        isActive: false,
        deletedAt: new Date(),
        updatedBy: userId,
      },
    });
    return { archived: true };
  },

  async toggleActive(id: string, userId: string): Promise<ProductDTO> {
    const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Product not found');

    const nextActive = !existing.isActive;
    const updated = await prisma.product.update({
      where: { id },
      data: {
        isActive: nextActive,
        status: nextActive ? ProductStatus.ACTIVE : ProductStatus.INACTIVE,
        updatedBy: userId,
      },
      include: productInclude,
    });
    return mapProduct(updated, true);
  },
};
