import { NotificationChannel, OrderStatus, Prisma, ProductStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { OrderDTO, PublicOrderConfirmationDTO } from '@hike/shared-types';
import { CreateOrderInput } from '@hike/shared-validation';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { buildPaginationMeta, toCsv } from '../../utils/helpers';
import { settingsService } from '../settings/settings.service';
import { notificationService } from '../notifications/notification.service';

const orderInclude = {
  items: { orderBy: { createdAt: 'asc' as const } },
  statusHistory: {
    orderBy: { createdAt: 'asc' as const },
    include: { changedBy: { select: { id: true, name: true } } },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function mapOrderDTO(o: OrderWithRelations, whatsappUrl?: string, whatsappMessage?: string): OrderDTO {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    customerId: o.customerId,
    shippingFullName: o.shippingFullName,
    shippingMobile: o.shippingMobile,
    shippingWhatsapp: o.shippingWhatsapp,
    shippingEmail: o.shippingEmail,
    shippingCompany: o.shippingCompany,
    shippingAddress: o.shippingAddress,
    shippingCity: o.shippingCity,
    shippingState: o.shippingState,
    shippingPincode: o.shippingPincode,
    subtotal: Number(o.subtotal),
    shippingCharge: Number(o.shippingCharge),
    discountTotal: Number(o.discountTotal),
    grandTotal: Number(o.grandTotal),
    status: o.status,
    preferredChannel: o.preferredChannel,
    notificationStatus: o.notificationStatus,
    customerNotes: o.customerNotes,
    adminNotes: o.adminNotes,
    termsAccepted: o.termsAccepted,
    items: o.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productNameSnapshot: i.productNameSnapshot,
      skuSnapshot: i.skuSnapshot,
      unitPriceSnapshot: Number(i.unitPriceSnapshot),
      originalPriceSnap: Number(i.originalPriceSnap),
      imageUrlSnapshot: i.imageUrlSnapshot,
      quantity: i.quantity,
      lineTotal: Number(i.lineTotal),
    })),
    statusHistory: o.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      changedBy: h.changedBy,
      createdAt: h.createdAt.toISOString(),
    })),
    whatsappUrl,
    whatsappMessage,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

export const ordersService = {
  async createGuestOrder(input: CreateOrderInput, authenticatedUserId?: string): Promise<PublicOrderConfirmationDTO> {
    const settings = await settingsService.getAdminSettings();
    const preferredChannel = (settings.notificationMethod || 'BOTH') as NotificationChannel;

    // Deduplicate product quantities from cart
    const qtyByProduct = new Map<string, number>();
    for (const item of input.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
    }
    const productIds = Array.from(qtyByProduct.keys());

    // Execute order creation, price recalculation, atomic sequence, and stock decrement inside a transaction
    const createdOrder = await prisma.$transaction(async (tx) => {
      // Re-fetch authoritative product records from database (never trust frontend prices!)
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
        include: {
          images: { where: { isPrimary: true }, take: 1 },
        },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));
      const lineItems: Array<{
        productId: string;
        supplierId: string | null;
        productNameSnapshot: string;
        skuSnapshot: string;
        unitPriceSnapshot: number;
        originalPriceSnap: number;
        imageUrlSnapshot: string | null;
        quantity: number;
        lineTotal: number;
      }> = [];

      let subtotal = 0;
      let discountTotal = 0;

      for (const productId of productIds) {
        const product = productMap.get(productId);
        const quantity = qtyByProduct.get(productId)!;

        if (!product || product.deletedAt || !product.isActive || product.status !== ProductStatus.ACTIVE) {
          throw new BadRequestError(
            product
              ? `"${product.name}" is no longer available for ordering. Please remove it from your cart.`
              : 'One or more products in your cart are unavailable.',
          );
        }

        if (quantity < (product.moq || 1)) {
          throw new BadRequestError(
            `Minimum order quantity (MOQ) for "${product.name}" is ${product.moq} ${product.unit || 'piece'}.`,
          );
        }

        if (product.manageStock && product.stockQuantity < quantity) {
          throw new BadRequestError(
            `Only ${product.stockQuantity} ${product.unit || 'piece'}(s) of "${product.name}" are currently in stock.`,
          );
        }

        // Atomic stock decrement with guard against race conditions
        if (product.manageStock) {
          const updatedStock = await tx.product.updateMany({
            where: { id: product.id, stockQuantity: { gte: quantity } },
            data: { stockQuantity: { decrement: quantity } },
          });
          if (updatedStock.count === 0) {
            throw new BadRequestError(`Insufficient stock for "${product.name}". Please adjust your quantity.`);
          }
        }

        const regularPrice = Number(product.price);
        const discountPrice = product.discountPrice != null ? Number(product.discountPrice) : null;
        const unitPrice =
          discountPrice !== null && discountPrice > 0 && discountPrice < regularPrice ? discountPrice : regularPrice;
        const lineTotal = roundMoney(unitPrice * quantity);

        subtotal += lineTotal;
        discountTotal += roundMoney((regularPrice - unitPrice) * quantity);

        lineItems.push({
          productId: product.id,
          supplierId: product.supplierId,
          productNameSnapshot: product.name,
          skuSnapshot: product.sku,
          unitPriceSnapshot: unitPrice,
          originalPriceSnap: regularPrice,
          imageUrlSnapshot: product.images[0]?.imageUrl ?? null,
          quantity,
          lineTotal,
        });
      }

      subtotal = roundMoney(subtotal);
      discountTotal = roundMoney(discountTotal);

      const shippingCharge =
        settings.shippingCharge > 0 &&
        (settings.freeShippingThreshold <= 0 || subtotal < settings.freeShippingThreshold)
          ? roundMoney(settings.shippingCharge)
          : 0;
      const grandTotal = roundMoney(subtotal + shippingCharge);

      // Atomic sequential order number per year: ORD-2026-000001
      const year = new Date().getFullYear();
      const counter = await tx.orderCounter.upsert({
        where: { year },
        update: { lastSequence: { increment: 1 } },
        create: { year, lastSequence: 1 },
      });
      const orderNumber = `ORD-${year}-${String(counter.lastSequence).padStart(6, '0')}`;

      // Link order to authenticated customer account when present (avoids orphan customer rows)
      const normalizedMobile = input.mobile.replace(/[^0-9+]/g, '');
      const normalizedWhatsapp = input.whatsappNumber.replace(/[^0-9]/g, '');

      let customer = authenticatedUserId
        ? await tx.customer.findUnique({ where: { userId: authenticatedUserId } })
        : null;

      if (customer) {
        await tx.customer.update({
          where: { id: customer.id },
          data: {
            fullName: input.fullName,
            whatsappNumber: normalizedWhatsapp,
            ...(input.email ? { email: input.email } : {}),
            ...(input.companyName ? { companyName: input.companyName } : {}),
          },
        });
      } else {
        customer = await tx.customer.upsert({
          where: { mobile: normalizedMobile },
          update: {
            fullName: input.fullName,
            whatsappNumber: normalizedWhatsapp,
            ...(input.email ? { email: input.email } : {}),
            ...(input.companyName ? { companyName: input.companyName } : {}),
          },
          create: {
            fullName: input.fullName,
            mobile: normalizedMobile,
            whatsappNumber: normalizedWhatsapp,
            email: input.email || null,
            companyName: input.companyName || null,
          },
        });
      }

      // Only save address if an identical one doesn't already exist for this customer
      const existingAddr = await tx.customerAddress.findFirst({
        where: {
          customerId: customer.id,
          addressLine: input.address,
          pincode: input.pincode,
        },
      });
      if (!existingAddr) {
        await tx.customerAddress.create({
          data: {
            customerId: customer.id,
            addressLine: input.address,
            city: input.city,
            state: input.state,
            pincode: input.pincode,
            isDefault: true,
          },
        });
      }

      // Clear logged-in customer's persistent DB cart after order is placed
      if (authenticatedUserId && customer) {
        await tx.cartItem.deleteMany({ where: { customerId: customer.id } });
      }

      return tx.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          shippingFullName: input.fullName,
          shippingMobile: normalizedMobile,
          shippingWhatsapp: normalizedWhatsapp,
          shippingEmail: input.email || null,
          shippingCompany: input.companyName || null,
          shippingAddress: input.address,
          shippingCity: input.city,
          shippingState: input.state,
          shippingPincode: input.pincode,
          subtotal,
          shippingCharge,
          discountTotal,
          grandTotal,
          status: OrderStatus.PENDING,
          preferredChannel,
          customerNotes: input.customerNotes || null,
          termsAccepted: true,
          termsAcceptedAt: new Date(),
          items: { create: lineItems },
          statusHistory: {
            create: [{ toStatus: OrderStatus.PENDING, note: 'Order placed by customer' }],
          },
        },
        include: orderInclude,
      });
    });

    // Trigger notification service AFTER DB commit (never falsely mark WhatsApp as sent)
    const notif = await notificationService.notifyNewOrder({
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      preferredChannel,
      adminEmail: settings.adminNotificationEmail,
      adminWhatsAppNumber: settings.whatsappNumber,
      currencySymbol: settings.currencySymbol,
      customerName: createdOrder.shippingFullName,
      mobile: createdOrder.shippingMobile,
      whatsappNumber: createdOrder.shippingWhatsapp,
      email: createdOrder.shippingEmail,
      companyName: createdOrder.shippingCompany,
      address: createdOrder.shippingAddress,
      city: createdOrder.shippingCity,
      state: createdOrder.shippingState,
      pincode: createdOrder.shippingPincode,
      customerNotes: createdOrder.customerNotes,
      grandTotal: Number(createdOrder.grandTotal),
      items: createdOrder.items.map((i) => ({
        name: i.productNameSnapshot,
        sku: i.skuSnapshot,
        quantity: i.quantity,
        unitPrice: Number(i.unitPriceSnapshot),
        lineTotal: Number(i.lineTotal),
      })),
    });

    return {
      orderNumber: createdOrder.orderNumber,
      status: createdOrder.status,
      preferredChannel,
      notificationStatus: notif.whatsappSent || notif.emailSent ? 'SENT' : 'PENDING',
      subtotal: Number(createdOrder.subtotal),
      shippingCharge: Number(createdOrder.shippingCharge),
      discountTotal: Number(createdOrder.discountTotal),
      grandTotal: Number(createdOrder.grandTotal),
      customerName: createdOrder.shippingFullName,
      mobile: createdOrder.shippingMobile,
      city: createdOrder.shippingCity,
      state: createdOrder.shippingState,
      items: createdOrder.items.map((i) => ({
        productName: i.productNameSnapshot,
        sku: i.skuSnapshot,
        unitPrice: Number(i.unitPriceSnapshot),
        quantity: i.quantity,
        lineTotal: Number(i.lineTotal),
        imageUrl: i.imageUrlSnapshot,
      })),
      // Only expose fallback Click-to-Chat URL if Cloud API did not auto-deliver
      whatsappUrl: preferredChannel === 'EMAIL' || notif.whatsappSent ? null : notif.whatsappUrl,
      whatsappMessage: notif.whatsappMessage,
      emailNotificationSent: notif.emailSent,
      createdAt: createdOrder.createdAt.toISOString(),
    };
  },

  async getPublicByOrderNumber(orderNumber: string): Promise<PublicOrderConfirmationDTO> {
    const order = await prisma.order.findFirst({
      where: { orderNumber, deletedAt: null },
      include: { items: true },
    });
    if (!order) throw new NotFoundError('Order not found');

    const settings = await settingsService.getPublicSettings();
    const wa = notificationService.buildWhatsAppLink({
      adminWhatsAppNumber: settings.whatsappNumber,
      orderNumber: order.orderNumber,
      customerName: order.shippingFullName,
      mobile: order.shippingMobile,
      items: order.items.map((i) => ({ name: i.productNameSnapshot, quantity: i.quantity })),
      grandTotal: Number(order.grandTotal),
      currencySymbol: settings.currencySymbol,
    });

    return {
      orderNumber: order.orderNumber,
      status: order.status,
      preferredChannel: order.preferredChannel,
      notificationStatus: order.notificationStatus,
      subtotal: Number(order.subtotal),
      shippingCharge: Number(order.shippingCharge),
      discountTotal: Number(order.discountTotal),
      grandTotal: Number(order.grandTotal),
      customerName: order.shippingFullName,
      mobile: order.shippingMobile,
      city: order.shippingCity,
      state: order.shippingState,
      items: order.items.map((i) => ({
        productName: i.productNameSnapshot,
        sku: i.skuSnapshot,
        unitPrice: Number(i.unitPriceSnapshot),
        quantity: i.quantity,
        lineTotal: Number(i.lineTotal),
        imageUrl: i.imageUrlSnapshot,
      })),
      whatsappUrl: order.preferredChannel === 'EMAIL' ? null : wa.url,
      whatsappMessage: wa.message,
      emailNotificationSent: order.notificationStatus === 'SENT',
      createdAt: order.createdAt.toISOString(),
    };
  },

  async listAdmin(filters: {
    page: number;
    limit: number;
    search?: string;
    status?: OrderStatus;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const where: Prisma.OrderWhereInput = { deletedAt: null };
    if (filters.status) where.status = filters.status;
    if (filters.search) {
      const q = filters.search.trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { shippingFullName: { contains: q, mode: 'insensitive' } },
        { shippingMobile: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {};
      if (filters.dateFrom) where.createdAt.gte = new Date(filters.dateFrom);
      if (filters.dateTo) {
        const end = new Date(filters.dateTo);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const skip = (filters.page - 1) * filters.limit;
    const [rows, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: filters.limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      items: rows.map((r) => mapOrderDTO(r)),
      meta: buildPaginationMeta(filters.page, filters.limit, total),
    };
  },

  async getAdminById(id: string): Promise<OrderDTO> {
    const order = await prisma.order.findFirst({
      where: { id, deletedAt: null },
      include: orderInclude,
    });
    if (!order) throw new NotFoundError('Order not found');

    const settings = await settingsService.getPublicSettings();
    const wa = notificationService.buildWhatsAppLink({
      adminWhatsAppNumber: settings.whatsappNumber,
      orderNumber: order.orderNumber,
      customerName: order.shippingFullName,
      mobile: order.shippingMobile,
      items: order.items.map((i) => ({ name: i.productNameSnapshot, quantity: i.quantity })),
      grandTotal: Number(order.grandTotal),
      currencySymbol: settings.currencySymbol,
    });

    return mapOrderDTO(order, wa.url, wa.message);
  },

  async updateStatus(id: string, status: OrderStatus, note: string | null | undefined, userId: string): Promise<OrderDTO> {
    const existing = await prisma.order.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Order not found');

    const updated = await prisma.$transaction(async (tx) => {
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: existing.status,
          toStatus: status,
          note: note ?? `Status changed to ${status}`,
          changedById: userId,
        },
      });
      return tx.order.update({
        where: { id },
        data: { status },
        include: orderInclude,
      });
    });

    return mapOrderDTO(updated);
  },

  async updateAdminNotes(id: string, adminNotes: string | null | undefined): Promise<OrderDTO> {
    const existing = await prisma.order.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundError('Order not found');

    const updated = await prisma.order.update({
      where: { id },
      data: { adminNotes: adminNotes ?? null },
      include: orderInclude,
    });
    return mapOrderDTO(updated);
  },

  async exportCsv(filters: { status?: OrderStatus; dateFrom?: string; dateTo?: string; search?: string }): Promise<string> {
    const { items } = await this.listAdmin({
      page: 1,
      limit: 5000,
      status: filters.status,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      search: filters.search,
    });

    return toCsv(
      [
        'Order Number',
        'Date',
        'Customer Name',
        'Mobile',
        'WhatsApp',
        'Email',
        'Company',
        'City',
        'State',
        'Pincode',
        'Items Count',
        'Subtotal',
        'Shipping',
        'Grand Total',
        'Status',
        'Notification Status',
      ],
      items.map((o) => [
        o.orderNumber,
        o.createdAt,
        o.shippingFullName,
        o.shippingMobile,
        o.shippingWhatsapp,
        o.shippingEmail ?? '',
        o.shippingCompany ?? '',
        o.shippingCity,
        o.shippingState,
        o.shippingPincode,
        o.items.reduce((acc, i) => acc + i.quantity, 0),
        o.subtotal.toFixed(2),
        o.shippingCharge.toFixed(2),
        o.grandTotal.toFixed(2),
        o.status,
        o.notificationStatus,
      ]),
    );
  },
};
