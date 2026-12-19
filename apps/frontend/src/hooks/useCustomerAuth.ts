import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { ApiResponse, CustomerAccountDTO, ProductDTO } from '@hike/shared-types';
import { useCartStore, type CartItem } from '@/store/cart.store';
import { getSafeRedirectPath, usePendingActionStore } from '@/store/pendingAction.store';

export const CUSTOMER_QUERY_KEY = ['customer-me'] as const;

export function useCustomer() {
  return useQuery({
    queryKey: CUSTOMER_QUERY_KEY,
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ customer: CustomerAccountDTO }>>('/customer/me');
      return data.data.customer;
    },
    retry: false,
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Syncs guest localStorage cart into PostgreSQL when a customer logs in,
 * and keeps the active browser cart synced with the logged-in user's DB cart.
 */
export function useSyncCartWithAccount() {
  const { data: customer } = useCustomer();
  const setItems = useCartStore((s) => s.setItems);
  const lastSyncedUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!customer) {
      lastSyncedUserId.current = null;
      return;
    }
    if (lastSyncedUserId.current === customer.userId) return;
    lastSyncedUserId.current = customer.userId;

    const localItems = useCartStore.getState().items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
    }));

    api
      .post<ApiResponse<CartItem[]>>('/customer/cart/sync', { items: localItems })
      .then((res) => {
        if (Array.isArray(res.data?.data)) {
          setItems(res.data.data);
        }
      })
      .catch(() => {
        // Keep local cart intact if network sync fails transiently
      });
  }, [customer, setItems]);
}

export function useCustomerLogout() {
  const queryClient = useQueryClient();
  const clearCart = useCartStore((s) => s.clearCart);
  const navigate = useNavigate();

  return async () => {
    try {
      await api.post('/customer/auth/logout');
    } finally {
      // Clear local cart on sign-out so the next user on this device starts clean;
      // the logged-out customer's cart stays safely saved in PostgreSQL.
      clearCart();
      queryClient.setQueryData(CUSTOMER_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: CUSTOMER_QUERY_KEY });
      queryClient.removeQueries({ queryKey: ['customer-orders'] });
      toast.success('Signed out successfully');
      navigate('/');
    }
  };
}

/**
 * Add to Cart and Order Now work immediately for BOTH guests (localStorage)
 * and logged-in customers (localStorage + PostgreSQL DB cart sync) — NO forced login!
 */
export function useCustomerCartActions() {
  const { data: customer } = useCustomer();
  const addItem = useCartStore((s) => s.addItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const setItems = useCartStore((s) => s.setItems);
  const navigate = useNavigate();

  const syncQtyToDb = (productId: string, quantity: number) => {
    if (!customer) return;
    api
      .put<ApiResponse<CartItem[]>>('/customer/cart/items', { productId, quantity })
      .then((res) => {
        if (Array.isArray(res.data?.data)) setItems(res.data.data);
      })
      .catch(() => {
        // Silent background fallback; localStorage already updated
      });
  };

  const handleAddToCart = (product: ProductDTO, quantity?: number, _returnTo?: string) => {
    if (!product.inStock) return;
    addItem(product, quantity);
    const latest = useCartStore.getState().items.find((i) => i.productId === product.id);
    if (latest) syncQtyToDb(product.id, latest.quantity);
    toast.success(`${product.name} added to your cart`);
  };

  const handleUpdateQty = (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      removeItem(productId);
      syncQtyToDb(productId, 0);
      return;
    }
    updateQuantity(productId, nextQty);
    const latest = useCartStore.getState().items.find((i) => i.productId === productId);
    if (latest) syncQtyToDb(productId, latest.quantity);
  };

  const handleOrderNow = (product: ProductDTO, quantity?: number) => {
    if (!product.inStock) return;
    addItem(product, quantity);
    const latest = useCartStore.getState().items.find((i) => i.productId === product.id);
    if (latest) syncQtyToDb(product.id, latest.quantity);
    navigate('/checkout');
  };

  return { handleAddToCart, handleUpdateQty, handleOrderNow, isLoggedIn: Boolean(customer) };
}

/**
 * Completes any pending action immediately after successful login or registration.
 */
export function useExecutePendingAction() {
  const consumePendingAction = usePendingActionStore((s) => s.consumePendingAction);
  const addItem = useCartStore((s) => s.addItem);
  const navigate = useNavigate();

  return (fallbackRedirect: string) => {
    const action = consumePendingAction();
    if (!action) {
      navigate(getSafeRedirectPath(fallbackRedirect, '/account'), { replace: true });
      return;
    }

    if (action.type === 'ADD_TO_CART') {
      addItem(action.product, action.quantity);
      toast.success(`${action.product.name} added to your cart!`);
      navigate(getSafeRedirectPath(action.returnTo, '/cart'), { replace: true });
      return;
    }

    if (action.type === 'ORDER_NOW') {
      addItem(action.product, action.quantity);
      navigate('/checkout', { replace: true });
      return;
    }

    navigate('/checkout', { replace: true });
  };
}
