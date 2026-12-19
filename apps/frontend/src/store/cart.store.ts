import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ProductDTO } from '@hike/shared-types';

export interface CartItem {
  productId: string;
  slug: string;
  sku: string;
  name: string;
  imageUrl: string | null;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  maxStock: number | null;
  unit?: string;
  moq?: number;
}

interface CartState {
  items: CartItem[];
  addItem: (product: ProductDTO, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  setItems: (items: CartItem[]) => void;
  getItemCount: () => number;
  getSubtotal: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, quantity) => {
        const minMoq = Math.max(1, product.moq || 1);
        const safeQty = Math.max(minMoq, Math.floor(quantity ?? minMoq));
        const maxStock = product.manageStock ? product.stockQuantity : null;
        if (maxStock !== null && maxStock <= 0) return;

        set((state) => {
          const existing = state.items.find((i) => i.productId === product.id);
          if (existing) {
            const nextQty = maxStock !== null ? Math.min(existing.quantity + safeQty, maxStock) : existing.quantity + safeQty;
            return {
              items: state.items.map((i) =>
                i.productId === product.id
                  ? {
                      ...i,
                      unitPrice: product.effectivePrice,
                      regularPrice: product.price,
                      imageUrl: product.primaryImageUrl,
                      maxStock,
                      unit: product.unit || 'piece',
                      moq: minMoq,
                      quantity: nextQty,
                    }
                  : i,
              ),
            };
          }

          return {
            items: [
              ...state.items,
              {
                productId: product.id,
                slug: product.slug,
                sku: product.sku,
                name: product.name,
                imageUrl: product.primaryImageUrl,
                unitPrice: product.effectivePrice,
                regularPrice: product.price,
                quantity: maxStock !== null ? Math.min(safeQty, maxStock) : safeQty,
                maxStock,
                unit: product.unit || 'piece',
                moq: minMoq,
              },
            ],
          };
        });
      },

      updateQuantity: (productId, quantity) => {
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.productId !== productId) };
          }
          return {
            items: state.items.map((i) => {
              if (i.productId !== productId) return i;
              const minMoq = Math.max(1, i.moq || 1);
              const capped = i.maxStock !== null ? Math.min(quantity, i.maxStock) : quantity;
              return { ...i, quantity: Math.max(minMoq, Math.floor(capped)) };
            }),
          };
        });
      },

      removeItem: (productId) => {
        set((state) => ({ items: state.items.filter((i) => i.productId !== productId) }));
      },

      clearCart: () => set({ items: [] }),

      setItems: (items) => set({ items }),

      getItemCount: () => get().items.length,

      getSubtotal: () =>
        Math.round(get().items.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0) * 100) / 100,
    }),
    {
      name: 'hike-catalog-cart-v1',
    },
  ),
);
