import { Router } from 'express';
import { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { asyncHandler, sendSuccess } from '../../utils/response';
import { validate } from '../../middlewares/validate.middleware';
import { dashboardFilterSchema } from '@hike/shared-validation';

export const adminDashboardRouter = Router();
adminDashboardRouter.use(requireAuth, requirePermission('dashboard:read'));

function resolveDateRange(range: string, dateFrom?: string, dateTo?: string): { gte?: Date; lte?: Date } {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (range) {
    case 'today':
      return { gte: startOfToday, lte: now };
    case '7d':
      return { gte: new Date(startOfToday.getTime() - 6 * 86400000), lte: now };
    case '30d':
      return { gte: new Date(startOfToday.getTime() - 29 * 86400000), lte: now };
    case 'month':
      return { gte: new Date(now.getFullYear(), now.getMonth(), 1), lte: now };
    case 'custom': {
      const res: { gte?: Date; lte?: Date } = {};
      if (dateFrom) res.gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        res.lte = end;
      }
      return res;
    }
    case 'all':
    default:
      return {};
  }
}

adminDashboardRouter.get(
  '/stats',
  validate({ query: dashboardFilterSchema }),
  asyncHandler(async (req, res) => {
    const { range, dateFrom, dateTo } = req.query as { range: string; dateFrom?: string; dateTo?: string };
    const dateFilter = resolveDateRange(range, dateFrom, dateTo);
    const orderWhere: Prisma.OrderWhereInput = {
      deletedAt: null,
      ...(dateFilter.gte || dateFilter.lte ? { createdAt: dateFilter } : {}),
    };

    const [
      totalProducts,
      activeProducts,
      inactiveProducts,
      totalOrders,
      pendingOrders,
      confirmedOrders,
      completedOrders,
      cancelledOrders,
      orderSum,
    ] = await Promise.all([
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.product.count({ where: { deletedAt: null, isActive: true } }),
      prisma.product.count({ where: { deletedAt: null, isActive: false } }),
      prisma.order.count({ where: orderWhere }),
      prisma.order.count({ where: { ...orderWhere, status: OrderStatus.PENDING } }),
      prisma.order.count({ where: { ...orderWhere, status: OrderStatus.CONFIRMED } }),
      prisma.order.count({ where: { ...orderWhere, status: OrderStatus.COMPLETED } }),
      prisma.order.count({ where: { ...orderWhere, status: OrderStatus.CANCELLED } }),
      prisma.order.aggregate({
        where: { ...orderWhere, status: { not: OrderStatus.CANCELLED } },
        _sum: { grandTotal: true },
      }),
    ]);

    sendSuccess(res, {
      totalProducts,
      activeProducts,
      inactiveProducts,
      totalOrders,
      pendingOrders,
      confirmedOrders,
      completedOrders,
      cancelledOrders,
      totalOrderValue: Number(orderSum._sum.grandTotal ?? 0),
    });
  }),
);

adminDashboardRouter.get(
  '/charts',
  validate({ query: dashboardFilterSchema }),
  asyncHandler(async (req, res) => {
    const { range, dateFrom, dateTo } = req.query as { range: string; dateFrom?: string; dateTo?: string };
    const dateFilter = resolveDateRange(range, dateFrom, dateTo);
    const orderWhere: Prisma.OrderWhereInput = {
      deletedAt: null,
      ...(dateFilter.gte || dateFilter.lte ? { createdAt: dateFilter } : {}),
    };

    const [orders, statusGroups, topItems] = await Promise.all([
      prisma.order.findMany({
        where: orderWhere,
        select: { createdAt: true, grandTotal: true, status: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.order.groupBy({
        by: ['status'],
        where: orderWhere,
        _count: { _all: true },
      }),
      prisma.orderItem.groupBy({
        by: ['productId', 'productNameSnapshot', 'skuSnapshot'],
        where: { order: { ...orderWhere, status: { not: OrderStatus.CANCELLED } } },
        _sum: { quantity: true, lineTotal: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 6,
      }),
    ]);

    // Group by Month
    const monthMap = new Map<string, { orders: number; value: number }>();
    const dayMap = new Map<string, { orders: number; value: number }>();

    for (const o of orders) {
      const d = o.createdAt;
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const dayKey = d.toISOString().slice(0, 10);
      const val = o.status === OrderStatus.CANCELLED ? 0 : Number(o.grandTotal);

      const mEntry = monthMap.get(monthKey) ?? { orders: 0, value: 0 };
      mEntry.orders += 1;
      mEntry.value += val;
      monthMap.set(monthKey, mEntry);

      const dEntry = dayMap.get(dayKey) ?? { orders: 0, value: 0 };
      dEntry.orders += 1;
      dEntry.value += val;
      dayMap.set(dayKey, dEntry);
    }

    sendSuccess(res, {
      ordersByMonth: Array.from(monthMap.entries()).map(([month, v]) => ({
        month,
        orders: v.orders,
        value: Math.round(v.value * 100) / 100,
      })),
      statusDistribution: statusGroups.map((s) => ({
        status: s.status,
        count: s._count._all,
      })),
      valueTrend: Array.from(dayMap.entries()).map(([date, v]) => ({
        date,
        orders: v.orders,
        value: Math.round(v.value * 100) / 100,
      })),
      topSellingProducts: topItems.map((i) => ({
        productId: i.productId,
        name: i.productNameSnapshot,
        sku: i.skuSnapshot,
        quantitySold: i._sum.quantity ?? 0,
        revenue: Number(i._sum.lineTotal ?? 0),
      })),
    });
  }),
);
