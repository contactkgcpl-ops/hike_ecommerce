export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'READY_FOR_DISPATCH'
  | 'DISPATCHED'
  | 'COMPLETED'
  | 'CANCELLED';

export type NotificationChannel = 'WHATSAPP' | 'EMAIL' | 'BOTH';

export type NotificationStatus = 'PENDING' | 'READY' | 'SENT' | 'FAILED' | 'SKIPPED';

export type MediaEntityType = 'PRODUCT' | 'CATEGORY' | 'BANNER' | 'PROMO' | 'LOGO' | 'OTHER';

export type BannerPlacement = 'HERO' | 'PROMO';

export type SupplierStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED';

export const PRODUCT_UNITS = [
  'piece',
  'kg',
  'gram',
  'pack',
  'box',
  'litre',
  'ml',
  'dozen',
  'bag',
  'bottle',
  'jar',
  'pouch',
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code?: string;
  errors?: Array<{ field: string; message: string }>;
}

export interface AuthUserDTO {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  roles: string[];
  permissions: string[];
  lastLoginAt: string | null;
}

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  imagePublicId?: string | null;
  parentCategoryId: string | null;
  displayOrder: number;
  isActive: boolean;
  productCount?: number;
  children?: CategoryDTO[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductImageDTO {
  id: string;
  productId: string;
  cloudinaryPublicId: string;
  imageUrl: string;
  altText: string | null;
  displayOrder: number;
  isPrimary: boolean;
  createdAt?: string;
}

export interface ProductSpecDTO {
  id?: string;
  label: string;
  value: string;
  displayOrder: number;
}

export interface BrandDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  logoPublicId?: string | null;
  displayOrder: number;
  isActive: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductDTO {
  id: string;
  supplierId?: string | null;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  brandId?: string | null;
  brand?: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string | null;
  } | null;
  name: string;
  slug: string;
  sku: string;
  shortDescription: string | null;
  fullDescription: string | null;
  price: number;
  discountPrice: number | null;
  effectivePrice: number;
  costPrice?: number | null;
  stockQuantity: number;
  unit: string;
  moq: number;
  manageStock: boolean;
  inStock: boolean;
  status: ProductStatus;
  isActive: boolean;
  isFeatured: boolean;
  isPopular: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  images: ProductImageDTO[];
  specifications: ProductSpecDTO[];
  primaryImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BannerDTO {
  id: string;
  title: string;
  subtitle: string | null;
  textColor: string;
  badgeText: string | null;
  ctaText: string | null;
  ctaLink: string | null;
  imageUrl: string;
  imagePublicId: string | null;
  placement: BannerPlacement;
  displayOrder: number;
  isActive: boolean;
}

export interface MediaAssetDTO {
  id: string;
  cloudinaryPublicId: string;
  imageUrl: string;
  altText: string | null;
  originalName: string | null;
  mimeType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  format: string | null;
  entityType: MediaEntityType;
  createdAt: string;
}

export interface OrderItemDTO {
  id: string;
  productId: string | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  unitPriceSnapshot: number;
  originalPriceSnap: number;
  imageUrlSnapshot: string | null;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryDTO {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedBy?: { id: string; name: string } | null;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  customerId: string;
  shippingFullName: string;
  shippingMobile: string;
  shippingWhatsapp: string;
  shippingEmail: string | null;
  shippingCompany: string | null;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  subtotal: number;
  shippingCharge: number;
  discountTotal: number;
  grandTotal: number;
  status: OrderStatus;
  preferredChannel: NotificationChannel;
  notificationStatus: NotificationStatus;
  customerNotes: string | null;
  adminNotes: string | null;
  termsAccepted: boolean;
  items: OrderItemDTO[];
  statusHistory?: OrderStatusHistoryDTO[];
  whatsappUrl?: string;
  whatsappMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicOrderConfirmationDTO {
  orderNumber: string;
  status: OrderStatus;
  preferredChannel: NotificationChannel;
  notificationStatus: NotificationStatus;
  subtotal: number;
  shippingCharge: number;
  discountTotal: number;
  grandTotal: number;
  customerName: string;
  mobile: string;
  city: string;
  state: string;
  items: Array<{
    productName: string;
    sku: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    imageUrl: string | null;
  }>;
  whatsappUrl: string | null;
  whatsappMessage: string;
  emailNotificationSent: boolean;
  createdAt: string;
}

export interface CustomerDTO {
  id: string;
  fullName: string;
  mobile: string;
  whatsappNumber: string;
  email: string | null;
  companyName: string | null;
  totalOrders: number;
  totalOrderValue: number;
  lastOrderDate: string | null;
  createdAt: string;
  addresses?: Array<{
    id: string;
    addressLine: string;
    city: string;
    state: string;
    pincode: string;
    isDefault: boolean;
  }>;
  orders?: Array<{
    id: string;
    orderNumber: string;
    grandTotal: number;
    status: OrderStatus;
    createdAt: string;
  }>;
}

export interface NotificationLogDTO {
  id: string;
  orderId: string | null;
  order?: { orderNumber: string } | null;
  channel: NotificationChannel;
  recipient: string;
  subject: string | null;
  status: NotificationStatus;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface PublicSiteSettingsDTO {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string;
  address: string;
  businessHours: string;
  currencySymbol: string;
  currencyCode: string;
  shippingCharge: number;
  freeShippingThreshold: number;
  notificationMethod: NotificationChannel;
  aboutTitle: string;
  aboutContent: string;
  socialLinks: {
    instagram?: string;
    facebook?: string;
    linkedin?: string;
  };
  seoDefaultTitle: string;
  seoDefaultDescription: string;
}

export interface AdminSiteSettingsDTO extends PublicSiteSettingsDTO {
  adminNotificationEmail: string;
  // Private WhatsApp Cloud API settings (never exposed publicly)
  whatsappApiEnabled: boolean;
  whatsappPhoneNumberId: string;
  whatsappApiVersion: string;
  whatsappTemplateName: string;
  whatsappTemplateLang: string;
  hasWhatsappAccessToken: boolean;
  // Private SMTP settings (never exposed publicly)
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpFromName: string;
  smtpFromEmail: string;
  hasSmtpPass: boolean;
}

export interface DashboardStatsDTO {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalOrderValue: number;
}

export interface DashboardChartsDTO {
  ordersByMonth: Array<{ month: string; orders: number; value: number }>;
  statusDistribution: Array<{ status: OrderStatus; count: number }>;
  valueTrend: Array<{ date: string; value: number; orders: number }>;
  topSellingProducts: Array<{
    productId: string | null;
    name: string;
    sku: string;
    quantitySold: number;
    revenue: number;
  }>;
}

// =============================================================================
// CUSTOMER ACCOUNT DTOs
// =============================================================================

export interface CustomerAddressDTO {
  id: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
  createdAt?: string;
}

export interface CustomerAccountDTO {
  id: string; // Customer record id
  userId: string;
  fullName: string;
  email: string;
  mobile: string;
  whatsappNumber: string;
  companyName: string | null;
  totalOrders: number;
  addresses: CustomerAddressDTO[];
  createdAt: string;
}

export interface CustomerOrderSummaryDTO {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: number;
  shippingCharge: number;
  grandTotal: number;
  itemCount: number;
  city: string;
  state: string;
  createdAt: string;
}

export interface CustomerOrderDetailDTO extends OrderDTO {
  whatsappUrl: string;
  whatsappMessage: string;
}
