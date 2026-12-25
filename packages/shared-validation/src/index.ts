import { z } from 'zod';

// =============================================================================
// COMMON
// =============================================================================

export const uuidSchema = z.string().uuid('Invalid identifier');

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Slug must be at least 2 characters')
  .max(220)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain only lowercase letters, numbers, and hyphens');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export const orderStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'COMPLETED',
  'CANCELLED',
]);

export const productStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED']);

export const notificationChannelSchema = z.enum(['WHATSAPP', 'EMAIL', 'BOTH']);

export const mediaEntityTypeSchema = z.enum(['PRODUCT', 'CATEGORY', 'BANNER', 'PROMO', 'LOGO', 'OTHER']);

export const bannerPlacementSchema = z.enum(['HERO', 'PROMO']);

// =============================================================================
// AUTHENTICATION
// =============================================================================

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(150),
  phone: z.string().trim().max(30).optional().nullable(),
});

// =============================================================================
// CATEGORIES
// =============================================================================

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(150),
  slug: slugSchema.optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  imageUrl: z.string().trim().url('Must be a valid URL').optional().nullable().or(z.literal('')),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  parentCategoryId: z.string().uuid().optional().nullable().or(z.literal('')),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = createCategorySchema.partial();

// =============================================================================
// BRANDS
// =============================================================================

export const createBrandSchema = z.object({
  name: z.string().trim().min(2, 'Brand name is required').max(150),
  slug: slugSchema.optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  logoUrl: z.string().trim().url('Must be a valid URL').optional().nullable().or(z.literal('')),
  logoPublicId: z.string().trim().max(255).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateBrandSchema = createBrandSchema.partial();

// =============================================================================
// PRODUCTS
// =============================================================================

export const productSpecInputSchema = z.object({
  label: z.string().trim().min(1, 'Specification label is required').max(120),
  value: z.string().trim().min(1, 'Specification value is required').max(500),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const productImageInputSchema = z.object({
  id: z.string().uuid().optional(),
  cloudinaryPublicId: z.string().trim().min(1).max(255),
  imageUrl: z.string().trim().url('Image URL must be valid'),
  altText: z.string().trim().max(255).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
});

export const createProductSchema = z
  .object({
    name: z.string().trim().min(2, 'Product name is required').max(200),
    slug: slugSchema.optional(),
    sku: z
      .string()
      .trim()
      .max(100)
      .regex(/^[A-Za-z0-9._-]+$/, 'SKU may contain letters, numbers, dashes, dots, and underscores')
      .optional()
      .or(z.literal('')),
    categoryId: z.string().uuid('Select a valid category'),
    brandId: z.string().uuid('Select a valid brand').optional().nullable().or(z.literal('')),
    supplierId: z.string().uuid().optional().nullable(),
    shortDescription: z.string().trim().max(500).optional().nullable(),
    fullDescription: z.string().trim().max(10000).optional().nullable(),
    price: z.coerce.number().positive('Price must be greater than 0').max(99999999),
    discountPrice: z.coerce
      .number()
      .nonnegative('Discount price cannot be negative')
      .max(99999999)
      .optional()
      .nullable(),
    costPrice: z.coerce.number().nonnegative().max(99999999).optional().nullable(),
    stockQuantity: z.coerce.number().int().min(0).default(0),
    unit: z.string().trim().min(1).max(30).default('piece'),
    moq: z.coerce.number().int().min(1, 'MOQ must be at least 1').max(100000).default(1),
    manageStock: z.boolean().default(true),
    status: productStatusSchema.default('ACTIVE'),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    isPopular: z.boolean().default(false),
    seoTitle: z.string().trim().max(200).optional().nullable(),
    seoDescription: z.string().trim().max(320).optional().nullable(),
    specifications: z.array(productSpecInputSchema).default([]),
    images: z.array(productImageInputSchema).default([]),
  })
  .refine(
    (data) => data.discountPrice == null || data.discountPrice === 0 || data.discountPrice < data.price,
    {
      message: 'Discount price must be less than regular price',
      path: ['discountPrice'],
    },
  );

export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  slug: slugSchema.optional(),
  sku: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[A-Za-z0-9._-]+$/)
    .optional(),
  categoryId: z.string().uuid().optional(),
  brandId: z.string().uuid().optional().nullable().or(z.literal('')),
  supplierId: z.string().uuid().optional().nullable(),
  shortDescription: z.string().trim().max(500).optional().nullable(),
  fullDescription: z.string().trim().max(10000).optional().nullable(),
  price: z.coerce.number().positive().max(99999999).optional(),
  discountPrice: z.coerce.number().nonnegative().max(99999999).optional().nullable(),
  costPrice: z.coerce.number().nonnegative().max(99999999).optional().nullable(),
  stockQuantity: z.coerce.number().int().min(0).optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  moq: z.coerce.number().int().min(1).max(100000).optional(),
  manageStock: z.boolean().optional(),
  status: productStatusSchema.optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  seoTitle: z.string().trim().max(200).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  specifications: z.array(productSpecInputSchema).optional(),
  images: z.array(productImageInputSchema).optional(),
});

export const productQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(150).optional(),
  category: z.string().trim().max(180).optional(),
  categoryId: z.string().uuid().optional(),
  brand: z.string().trim().max(180).optional(),
  brandId: z.string().uuid().optional(),
  featured: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  popular: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  status: productStatusSchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name_asc', 'popular']).default('newest'),
});

export const reorderProductImagesSchema = z.object({
  images: z
    .array(
      z.object({
        id: z.string().uuid(),
        displayOrder: z.coerce.number().int().min(0),
        isPrimary: z.boolean(),
      }),
    )
    .min(1),
});

// =============================================================================
// BANNERS
// =============================================================================

export const createBannerSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(320).optional().nullable(),
  textColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Enter a valid hex color (e.g. #FFFFFF)')
    .default('#FFFFFF'),
  badgeText: z.string().trim().max(60).optional().nullable(),
  ctaText: z.string().trim().max(60).optional().nullable(),
  ctaLink: z.string().trim().max(255).optional().nullable(),
  imageUrl: z.string().trim().url('Valid image URL is required'),
  imagePublicId: z.string().trim().max(255).optional().nullable(),
  placement: bannerPlacementSchema.default('HERO'),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateBannerSchema = createBannerSchema.partial();

// =============================================================================
// ORDERS & CHECKOUT
// =============================================================================

export const orderItemInputSchema = z.object({
  productId: z.string().uuid('Invalid product'),
  quantity: z.coerce.number().int().min(1, 'Minimum quantity is 1').max(9999),
});

export const createOrderSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid mobile number'),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid WhatsApp number'),
  email: z.string().trim().email('Enter a valid email address').optional().or(z.literal('')).nullable(),
  companyName: z.string().trim().max(180).optional().nullable(),
  address: z.string().trim().min(5, 'Full delivery address is required').max(1000),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  pincode: z.string().trim().regex(/^[A-Za-z0-9\-\s]{4,12}$/, 'Enter a valid pincode / postal code'),
  customerNotes: z.string().trim().max(1000).optional().nullable(),
  termsAccepted: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the Terms and Conditions' }),
  }),
  items: z.array(orderItemInputSchema).min(1, 'Your cart is empty').max(100),
});

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema,
  note: z.string().trim().max(500).optional().nullable(),
});

export const updateOrderNotesSchema = z.object({
  adminNotes: z.string().trim().max(2000).optional().nullable(),
});

export const adminOrderQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(150).optional(),
  status: orderStatusSchema.optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
});

export const dashboardFilterSchema = z.object({
  range: z.enum(['today', '7d', '30d', 'month', 'all', 'custom']).default('30d'),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
});

// =============================================================================
// SITE SETTINGS
// =============================================================================

export const updateSettingsSchema = z.object({
  storeName: z.string().trim().min(1).max(120).optional(),
  storeTagline: z.string().trim().max(200).optional(),
  logoUrl: z.string().trim().max(500).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  contactEmail: z.string().trim().email().or(z.literal('')).optional(),
  whatsappNumber: z.string().trim().regex(/^[0-9]{7,20}$/, 'Digits only with country code (e.g. 919876543210)').optional(),
  adminNotificationEmail: z.string().trim().email().optional(),
  address: z.string().trim().max(500).optional(),
  businessHours: z.string().trim().max(200).optional(),
  currencySymbol: z.string().trim().min(1).max(8).optional(),
  currencyCode: z.string().trim().min(3).max(5).optional(),
  shippingCharge: z.coerce.number().min(0).max(100000).optional(),
  freeShippingThreshold: z.coerce.number().min(0).max(10000000).optional(),
  notificationMethod: notificationChannelSchema.optional(),
  aboutTitle: z.string().trim().max(200).optional(),
  aboutContent: z.string().trim().max(5000).optional(),
  socialLinks: z
    .object({
      instagram: z.string().trim().max(300).optional(),
      facebook: z.string().trim().max(300).optional(),
      linkedin: z.string().trim().max(300).optional(),
    })
    .optional(),
  seoDefaultTitle: z.string().trim().max(200).optional(),
  seoDefaultDescription: z.string().trim().max(320).optional(),
  // Admin-only WhatsApp Cloud API settings
  whatsappApiEnabled: z.boolean().optional(),
  whatsappPhoneNumberId: z.string().trim().max(120).optional(),
  whatsappAccessToken: z.string().trim().max(2000).optional(),
  whatsappApiVersion: z.string().trim().max(20).optional(),
  whatsappTemplateName: z.string().trim().max(120).optional(),
  whatsappTemplateLang: z.string().trim().max(20).optional(),
  // Admin-only SMTP settings
  smtpHost: z.string().trim().max(200).optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpSecure: z.boolean().optional(),
  smtpUser: z.string().trim().max(200).optional(),
  smtpPass: z.string().trim().max(500).optional(),
  smtpFromName: z.string().trim().max(150).optional(),
  smtpFromEmail: z.string().trim().max(200).optional(),
});

// Export inferred types
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CreateBannerInput = z.infer<typeof createBannerSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

// =============================================================================
// CUSTOMER AUTH & ACCOUNT
// =============================================================================

export const customerRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(150),
    email: z.string().trim().email('Enter a valid email address'),
    mobile: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid mobile number'),
    whatsappNumber: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid WhatsApp number')
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const customerLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const customerProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid mobile number'),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid WhatsApp number'),
  companyName: z.string().trim().max(180).optional().nullable(),
});

export const customerAddressSchema = z.object({
  addressLine: z.string().trim().min(5, 'Full delivery address is required').max(1000),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  pincode: z.string().trim().regex(/^[A-Za-z0-9\-\s]{4,12}$/, 'Enter a valid pincode'),
  isDefault: z.boolean().default(false),
});

export type CustomerRegisterInput = z.infer<typeof customerRegisterSchema>;
export type CustomerLoginInput = z.infer<typeof customerLoginSchema>;
export type CustomerProfileUpdateInput = z.infer<typeof customerProfileUpdateSchema>;
export type CustomerAddressInput = z.infer<typeof customerAddressSchema>;
