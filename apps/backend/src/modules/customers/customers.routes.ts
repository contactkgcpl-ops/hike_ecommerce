import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { buildPaginationMeta, toCsv } from '../../utils/helpers';
import { NotFoundError } from '../../utils/errors';
import { z } from 'zod';
import { uuidSchema } from '@hike/shared-validation';

export const adminCustomersRouter = Router();
adminCustomersRouter.use(requireAuth);

async function fetchCustomers(search: string | undefined, page: number, limit: number) {
  const where: Prisma.CustomerWhereInput = { deletedAt: null };
  if (search) {
    const q = search.trim();
    where.OR = [
      { fullName: { contains: q, mode: 'insensitive' } },
      { mobile: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { companyName: { contains: q, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [rows, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      skip,
      take: limit,
      orderBy: { updatedAt: 'desc' },
      include: {
        orders: {
          where: { deletedAt: null },
          select: { id: true, orderNumber: true, grandTotal: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
    prisma.customer.count({ where }),
  ]);

  const items = rows.map((c) => {
    const validOrders = c.orders.filter((o) => o.status !== 'CANCELLED');
    const totalOrderValue = validOrders.reduce((acc, o) => acc + Number(o.grandTotal), 0);
    return {
      id: c.id,
      fullName: c.fullName,
      mobile: c.mobile,
      whatsappNumber: c.whatsappNumber,
      email: c.email,
      companyName: c.companyName,
      totalOrders: c.orders.length,
      totalOrderValue: Math.round(totalOrderValue * 100) / 100,
      lastOrderDate: c.orders[0]?.createdAt.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
    };
  });

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

adminCustomersRouter.get(
  '/export',
  requirePermission('customers:read'),
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const { items } = await fetchCustomers(search, 1, 5000);
    const csv = toCsv(
      ['Full Name', 'Mobile', 'WhatsApp', 'Email', 'Company', 'Total Orders', 'Total Order Value', 'Last Order'],
      items.map((c) => [
        c.fullName,
        c.mobile,
        c.whatsappNumber,
        c.email ?? '',
        c.companyName ?? '',
        c.totalOrders,
        c.totalOrderValue.toFixed(2),
        c.lastOrderDate ?? '',
      ]),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="customers-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.status(200).send(csv);
  }),
);

adminCustomersRouter.get(
  '/',
  requirePermission('customers:read'),
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const result = await fetchCustomers(search, page, limit);
    sendSuccess(res, result.items, undefined, 200, result.meta);
  }),
);

adminCustomersRouter.get(
  '/:id',
  requirePermission('customers:read'),
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    uuidSchema.parse(id);
    const c = await prisma.customer.findFirst({
      where: { id, deletedAt: null },
      include: {
        addresses: { orderBy: { createdAt: 'desc' }, take: 5 },
        orders: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          select: { id: true, orderNumber: true, grandTotal: true, status: true, createdAt: true },
        },
      },
    });
    if (!c) throw new NotFoundError('Customer not found');

    const totalOrderValue = c.orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((acc, o) => acc + Number(o.grandTotal), 0);

    sendSuccess(res, {
      id: c.id,
      fullName: c.fullName,
      mobile: c.mobile,
      whatsappNumber: c.whatsappNumber,
      email: c.email,
      companyName: c.companyName,
      totalOrders: c.orders.length,
      totalOrderValue: Math.round(totalOrderValue * 100) / 100,
      lastOrderDate: c.orders[0]?.createdAt.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
      addresses: c.addresses,
      orders: c.orders.map((o) => ({
        ...o,
        grandTotal: Number(o.grandTotal),
        createdAt: o.createdAt.toISOString(),
      })),
    });
  }),
);
