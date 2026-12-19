import { describe, expect, it } from 'vitest';
import {
  buildPaginationMeta,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  sanitizeCsvCell,
  slugify,
  toCsv,
} from './utils/helpers';
import { createOrderSchema, createProductSchema } from '@hike/shared-validation';

describe('Backend Utility Helpers', () => {
  it('slugifies product names cleanly', () => {
    expect(slugify('Organic Turmeric Powder (500g)!')).toBe('organic-turmeric-powder-500g');
    expect(slugify("Chef's Royal Garam Masala")).toBe('chefs-royal-garam-masala');
  });

  it('builds accurate pagination metadata', () => {
    expect(buildPaginationMeta(2, 10, 25)).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('prevents CSV formula injection', () => {
    expect(sanitizeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    const csv = toCsv(['Name', 'Note'], [['Alice', 'Hello, "world"']]);
    expect(csv).toContain('"Name","Note"');
    expect(csv).toContain('"Alice","Hello, ""world"""');
  });

  it('formats WhatsApp Click-to-Chat message and URL accurately', () => {
    const message = buildWhatsAppOrderMessage({
      adminWhatsAppNumber: '919876543210',
      orderNumber: 'ORD-2026-000001',
      customerName: 'John Doe',
      mobile: '9876543210',
      items: [
        { name: 'Turmeric Powder', quantity: 5 },
        { name: 'Red Chilli Powder', quantity: 2 },
      ],
      grandTotal: 2500,
      currencySymbol: '₹',
    });

    expect(message).toContain('Order Number: ORD-2026-000001');
    expect(message).toContain('- Turmeric Powder x 5');
    expect(message).toContain('Total Amount: ₹2500');

    const url = buildWhatsAppUrl('+91 98765-43210', message);
    expect(url.startsWith('https://wa.me/919876543210?text=')).toBe(true);
  });
});

describe('Shared Zod Validation Schemas', () => {
  it('rejects discountPrice >= regular price', () => {
    const result = createProductSchema.safeParse({
      name: 'Sample Spice',
      sku: 'SP-001',
      categoryId: '11111111-1111-4111-8111-111111111111',
      price: 100,
      discountPrice: 120,
    });
    expect(result.success).toBe(false);
  });

  it('requires termsAccepted to be true on order creation', () => {
    const result = createOrderSchema.safeParse({
      fullName: 'Jane Doe',
      mobile: '9876543210',
      whatsappNumber: '919876543210',
      address: '123 Main Street',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
      termsAccepted: false,
      items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 2 }],
    });
    expect(result.success).toBe(false);
  });
});
