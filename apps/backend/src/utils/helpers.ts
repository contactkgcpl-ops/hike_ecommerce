export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180);
}

export function buildPaginationMeta(page: number, limit: number, total: number) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

export function sanitizeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  // Prevent CSV formula injection (=, +, -, @)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export interface WhatsAppOrderParams {
  adminWhatsAppNumber: string;
  orderNumber: string;
  customerName: string;
  mobile: string;
  items: Array<{ name: string; quantity: number }>;
  grandTotal: number;
  currencySymbol: string;
}

export function buildWhatsAppOrderMessage(params: WhatsAppOrderParams): string {
  const itemLines = params.items.map((i) => `- ${i.name} x ${i.quantity}`).join('\n');
  const formattedTotal = Number(params.grandTotal).toFixed(2).replace(/\.00$/, '');
  return [
    'Hello, I have placed a new order.',
    '',
    `Order Number: ${params.orderNumber}`,
    `Customer Name: ${params.customerName}`,
    `Mobile: ${params.mobile}`,
    '',
    'Products:',
    itemLines,
    '',
    `Total Amount: ${params.currencySymbol}${formattedTotal}`,
    '',
    'Please confirm my order.',
  ].join('\n');
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const cleanPhone = phoneDigits.replace(/[^0-9]/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
