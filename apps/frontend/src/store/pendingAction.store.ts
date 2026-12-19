import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ProductDTO } from '@hike/shared-types';

export type PendingCustomerAction =
  | {
      type: 'ADD_TO_CART';
      product: ProductDTO;
      quantity: number;
      returnTo: string;
    }
  | {
      type: 'ORDER_NOW';
      product: ProductDTO;
      quantity: number;
      returnTo: string;
    }
  | {
      type: 'CHECKOUT';
      returnTo: string;
    };

/**
 * Validates redirect paths strictly to prevent open-redirect vulnerabilities.
 * Only permits same-origin relative paths beginning with a single '/'.
 */
export function getSafeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (trimmed.startsWith('/admin')) return fallback;
  if (trimmed.startsWith('/login') || trimmed.startsWith('/register')) return fallback;
  return trimmed;
}

interface PendingActionState {
  pendingAction: PendingCustomerAction | null;
  setPendingAction: (action: PendingCustomerAction) => void;
  consumePendingAction: () => PendingCustomerAction | null;
  clearPendingAction: () => void;
}

export const usePendingActionStore = create<PendingActionState>()(
  persist(
    (set, get) => ({
      pendingAction: null,
      setPendingAction: (action) => set({ pendingAction: action }),
      consumePendingAction: () => {
        const current = get().pendingAction;
        set({ pendingAction: null });
        return current;
      },
      clearPendingAction: () => set({ pendingAction: null }),
    }),
    {
      name: 'hike-pending-action-v1',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
