import { prisma } from '../../config/prisma';
import { AdminSiteSettingsDTO, NotificationChannel, PublicSiteSettingsDTO } from '@hike/shared-types';
import { env } from '../../config/env';
import { UpdateSettingsInput } from '@hike/shared-validation';

const PUBLIC_KEYS = [
  'storeName',
  'storeTagline',
  'logoUrl',
  'contactPhone',
  'contactEmail',
  'whatsappNumber',
  'address',
  'businessHours',
  'currencySymbol',
  'currencyCode',
  'shippingCharge',
  'freeShippingThreshold',
  'notificationMethod',
  'aboutTitle',
  'aboutContent',
  'socialLinks',
  'seoDefaultTitle',
  'seoDefaultDescription',
] as const;

const DEFAULTS: PublicSiteSettingsDTO = {
  storeName: env.APP_NAME,
  storeTagline: 'Curated Pantry, Spices & Everyday Essentials',
  logoUrl: '',
  contactPhone: '+91 90239 79663',
  contactEmail: 'hifefnb@gmail.com',
  whatsappNumber: env.ADMIN_WHATSAPP_NUMBER,
  address: '',
  businessHours: 'Mon - Sat: 9:30 AM – 7:00 PM',
  currencySymbol: '₹',
  currencyCode: 'INR',
  shippingCharge: 0,
  freeShippingThreshold: 1500,
  notificationMethod: env.DEFAULT_NOTIFICATION_METHOD as NotificationChannel,
  aboutTitle: 'Quality You Can Trust, Ordered Simply',
  aboutContent:
    'Browse our curated catalog, add products to your cart, and place your order directly through WhatsApp or Email.',
  socialLinks: { instagram: '', facebook: '', linkedin: '' },
  seoDefaultTitle: `${env.APP_NAME} — Product Catalog`,
  seoDefaultDescription: 'Modern product catalog with WhatsApp and Email ordering.',
};

export interface NotificationRuntimeConfig {
  adminNotificationEmail: string;
  adminWhatsAppNumber: string;
  whatsappApiEnabled: boolean;
  whatsappPhoneNumberId: string;
  whatsappAccessToken: string;
  whatsappApiVersion: string;
  whatsappTemplateName: string;
  whatsappTemplateLang: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpFromName: string;
  smtpFromEmail: string;
}

export const settingsService = {
  async getPublicSettings(): Promise<PublicSiteSettingsDTO> {
    const rows = await prisma.siteSetting.findMany({ where: { isPublic: true } });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      storeName: String(map.get('storeName') ?? DEFAULTS.storeName),
      storeTagline: String(map.get('storeTagline') ?? DEFAULTS.storeTagline),
      logoUrl: String(map.get('logoUrl') ?? DEFAULTS.logoUrl),
      contactPhone: String(map.get('contactPhone') ?? DEFAULTS.contactPhone),
      contactEmail: String(map.get('contactEmail') ?? DEFAULTS.contactEmail),
      whatsappNumber: String(map.get('whatsappNumber') ?? DEFAULTS.whatsappNumber),
      address: String(map.get('address') ?? DEFAULTS.address),
      businessHours: String(map.get('businessHours') ?? DEFAULTS.businessHours),
      currencySymbol: String(map.get('currencySymbol') ?? DEFAULTS.currencySymbol),
      currencyCode: String(map.get('currencyCode') ?? DEFAULTS.currencyCode),
      shippingCharge: Number(map.get('shippingCharge') ?? DEFAULTS.shippingCharge),
      freeShippingThreshold: Number(map.get('freeShippingThreshold') ?? DEFAULTS.freeShippingThreshold),
      notificationMethod: (map.get('notificationMethod') as NotificationChannel) ?? DEFAULTS.notificationMethod,
      aboutTitle: String(map.get('aboutTitle') ?? DEFAULTS.aboutTitle),
      aboutContent: String(map.get('aboutContent') ?? DEFAULTS.aboutContent),
      socialLinks: (map.get('socialLinks') as PublicSiteSettingsDTO['socialLinks']) ?? DEFAULTS.socialLinks,
      seoDefaultTitle: String(map.get('seoDefaultTitle') ?? DEFAULTS.seoDefaultTitle),
      seoDefaultDescription: String(map.get('seoDefaultDescription') ?? DEFAULTS.seoDefaultDescription),
    };
  },

  /**
   * Internal backend-only helper returning live DB credentials with .env fallback.
   * Never return this object directly from an API route!
   */
  async getNotificationRuntimeConfig(): Promise<NotificationRuntimeConfig> {
    const rows = await prisma.siteSetting.findMany();
    const map = new Map(rows.map((r) => [r.key, r.value]));

    const str = (key: string, fallback: string) => {
      const val = map.get(key);
      if (typeof val === 'string' && val.trim() !== '') return val.trim();
      return fallback;
    };

    const boolVal = (key: string, fallback: boolean) => {
      const val = map.get(key);
      if (typeof val === 'boolean') return val;
      return fallback;
    };

    return {
      adminNotificationEmail: str('adminNotificationEmail', env.ADMIN_NOTIFICATION_EMAIL),
      adminWhatsAppNumber: str('whatsappNumber', env.ADMIN_WHATSAPP_NUMBER),
      whatsappApiEnabled: boolVal('whatsappApiEnabled', env.WHATSAPP_API_ENABLED),
      whatsappPhoneNumberId: str('whatsappPhoneNumberId', env.WHATSAPP_PHONE_NUMBER_ID),
      whatsappAccessToken: str('whatsappAccessToken', env.WHATSAPP_ACCESS_TOKEN),
      whatsappApiVersion: str('whatsappApiVersion', env.WHATSAPP_API_VERSION || 'v21.0'),
      whatsappTemplateName: str('whatsappTemplateName', env.WHATSAPP_TEMPLATE_NAME),
      whatsappTemplateLang: str('whatsappTemplateLang', env.WHATSAPP_TEMPLATE_LANG || 'en_US'),
      smtpHost: str('smtpHost', env.SMTP_HOST),
      smtpPort: Number(map.get('smtpPort') ?? env.SMTP_PORT ?? 587),
      smtpSecure: boolVal('smtpSecure', env.SMTP_SECURE),
      smtpUser: str('smtpUser', env.SMTP_USER),
      smtpPass: str('smtpPass', env.SMTP_PASS),
      smtpFromName: str('smtpFromName', env.SMTP_FROM_NAME),
      smtpFromEmail: str('smtpFromEmail', env.SMTP_FROM_EMAIL),
    };
  },

  async getAdminSettings(): Promise<AdminSiteSettingsDTO> {
    const [pub, rt] = await Promise.all([this.getPublicSettings(), this.getNotificationRuntimeConfig()]);
    return {
      ...pub,
      adminNotificationEmail: rt.adminNotificationEmail,
      whatsappApiEnabled: rt.whatsappApiEnabled,
      whatsappPhoneNumberId: rt.whatsappPhoneNumberId,
      whatsappApiVersion: rt.whatsappApiVersion,
      whatsappTemplateName: rt.whatsappTemplateName,
      whatsappTemplateLang: rt.whatsappTemplateLang,
      hasWhatsappAccessToken: Boolean(rt.whatsappAccessToken),
      smtpHost: rt.smtpHost === 'smtp.example.com' ? '' : rt.smtpHost,
      smtpPort: rt.smtpPort,
      smtpSecure: rt.smtpSecure,
      smtpUser: rt.smtpUser === 'your_smtp_user' ? '' : rt.smtpUser,
      smtpFromName: rt.smtpFromName,
      smtpFromEmail: rt.smtpFromEmail,
      hasSmtpPass: Boolean(rt.smtpPass && rt.smtpPass !== 'your_smtp_password'),
    };
  },

  async updateSettings(input: UpdateSettingsInput, updatedBy: string): Promise<AdminSiteSettingsDTO> {
    const entries = Object.entries(input).filter(([key, value]) => {
      if (value === undefined) return false;
      // Preserve existing secrets if admin leaves password fields blank while saving other settings
      if ((key === 'whatsappAccessToken' || key === 'smtpPass') && value === '') return false;
      return true;
    });

    await prisma.$transaction(
      entries.map(([key, value]) =>
        prisma.siteSetting.upsert({
          where: { key },
          update: { value: value as object, updatedBy, isPublic: (PUBLIC_KEYS as readonly string[]).includes(key) },
          create: {
            key,
            value: value as object,
            isPublic: (PUBLIC_KEYS as readonly string[]).includes(key),
            updatedBy,
          },
        }),
      ),
    );
    return this.getAdminSettings();
  },
};
