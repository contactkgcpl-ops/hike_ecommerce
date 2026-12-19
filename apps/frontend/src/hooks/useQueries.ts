import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ApiResponse, AuthUserDTO, PublicSiteSettingsDTO } from '@hike/shared-types';

const FALLBACK_SETTINGS: PublicSiteSettingsDTO = {
  storeName: 'Hike Essentials',
  storeTagline: 'Curated Pantry, Spices & Everyday Essentials',
  logoUrl: '',
  contactPhone: '+91 90239 79663',
  contactEmail: 'hifefnb@gmail.com',
  whatsappNumber: '919023979663',
  address: 'Bengaluru, Karnataka',
  businessHours: 'Mon - Sat: 9:30 AM – 7:00 PM',
  currencySymbol: '₹',
  currencyCode: 'INR',
  shippingCharge: 0,
  freeShippingThreshold: 1500,
  notificationMethod: 'BOTH',
  aboutTitle: 'Quality You Can Trust, Ordered Simply',
  aboutContent:
    'Browse our curated catalog, add products to your cart, and place your order directly via WhatsApp or Email.',
  socialLinks: {},
  seoDefaultTitle: 'Hike Essentials — Product Catalog',
  seoDefaultDescription: 'Modern product catalog with WhatsApp and Email ordering.',
};

export function usePublicSettings() {
  return useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<PublicSiteSettingsDTO>>('/settings');
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    placeholderData: FALLBACK_SETTINGS,
  });
}

export function useAuthUser() {
  return useQuery({
    queryKey: ['auth-me'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ user: AuthUserDTO }>>('/auth/me');
      return data.data.user;
    },
    retry: false,
    staleTime: 2 * 60 * 1000,
  });
}
