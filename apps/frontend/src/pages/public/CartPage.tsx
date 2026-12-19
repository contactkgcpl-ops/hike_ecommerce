import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/store/cart.store';
import { usePublicSettings } from '@/hooks/useQueries';
import { useCustomer } from '@/hooks/useCustomerAuth';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/primitives';

export function CartPage() {
  const navigate = useNavigate();
  const { items, updateQuantity, removeItem, clearCart, getSubtotal } = useCartStore();
  const { data: settings } = usePublicSettings();
  const { data: customer } = useCustomer();
  const currency = settings?.currencySymbol || '₹';

  const handleUpdateQty = (productId: string, nextQty: number) => {
    updateQuantity(productId, nextQty);
    if (customer) {
      api.put('/customer/cart/items', { productId, quantity: Math.max(0, nextQty) }).catch(() => {});
    }
  };

  const handleRemove = (productId: string) => {
    removeItem(productId);
    if (customer) {
      api.delete(`/customer/cart/items/${productId}`).catch(() => {});
    }
  };

  const handleClear = () => {
    clearCart();
    if (customer) {
      api.delete('/customer/cart').catch(() => {});
    }
  };

  const subtotal = getSubtotal();
  const shippingCharge =
    subtotal > 0 &&
    (settings?.shippingCharge ?? 0) > 0 &&
    ((settings?.freeShippingThreshold ?? 0) <= 0 || subtotal < (settings?.freeShippingThreshold ?? 0))
      ? settings!.shippingCharge
      : 0;
  const grandTotal = subtotal + shippingCharge;

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-5">
        <div className="mx-auto h-16 w-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-display font-bold text-slate-900">Your cart is empty</h1>
        <p className="text-sm text-slate-500">
          Explore our catalog and add products to place an order via WhatsApp or Email.
        </p>
        <Link to="/products" className="inline-block">
          <Button size="lg">Browse Products <ArrowRight className="h-4 w-4" /></Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full px-[15px] lg:px-[85px] py-8 sm:py-10">
      <div className="flex items-center gap-3 mb-5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/')}
          className="h-9 px-3 border-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Button>
        <nav className="text-xs sm:text-sm text-slate-500 flex items-center gap-2">
          <Link to="/" className="hover:text-brand-700">Home</Link>
          <span>/</span>
          <span className="text-slate-900 font-medium">My Cart</span>
        </nav>
      </div>

      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900">Shopping Cart</h1>
          <p className="text-sm text-slate-500 mt-1">Review your selected items before checkout.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={handleClear} className="text-rose-600 hover:bg-rose-50">
          <Trash2 className="h-4 w-4" /> Clear Cart
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Items */}
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <Card key={item.productId} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <Link to={`/products/${item.slug}`} className="h-20 w-20 bg-slate-50 border overflow-hidden shrink-0">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-300">No Img</div>
                  )}
                </Link>

                <div className="flex-1 min-w-0">
                  <Link to={`/products/${item.slug}`} className="font-semibold text-slate-900 hover:text-brand-600 line-clamp-2 leading-snug">
                    {item.name}
                  </Link>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">SKU: {item.sku}</p>
                  <p className="text-sm font-semibold text-brand-700 mt-1">
                    {formatCurrency(item.unitPrice, currency)} / {item.unit || 'piece'}
                  </p>
                  {(item.moq ?? 1) > 1 && (
                    <p className="text-[11px] text-slate-500">Min order: {item.moq} {item.unit || 'piece'}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div className="inline-flex items-center border border-slate-200">
                  <button
                    type="button"
                    disabled={item.quantity <= Math.max(1, item.moq || 1)}
                    onClick={() => handleUpdateQty(item.productId, item.quantity - 1)}
                    className="h-9 w-9 flex items-center justify-center hover:bg-slate-50 text-slate-600 disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => handleUpdateQty(item.productId, item.quantity + 1)}
                    className="h-9 w-9 flex items-center justify-center hover:bg-slate-50 text-slate-600"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right min-w-[72px]">
                    <span className="font-bold text-slate-900 text-sm">
                      {formatCurrency(item.unitPrice * item.quantity, currency)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemove(item.productId)}
                    className="h-9 w-9 flex items-center justify-center border border-transparent hover:border-rose-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Summary */}
        <div>
          <Card className="p-6 space-y-5 sticky top-24">
            <h2 className="font-display font-bold text-lg text-slate-900">Order Summary</h2>
            <div className="space-y-2.5 text-sm border-b border-slate-100 pb-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-medium text-slate-900">{formatCurrency(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Estimated Shipping</span>
                <span className="font-medium text-slate-900">
                  {shippingCharge === 0 ? 'Free / To be confirmed' : formatCurrency(shippingCharge, currency)}
                </span>
              </div>
            </div>
            <div className="flex justify-between items-baseline">
              <span className="font-semibold text-slate-900">Grand Total</span>
              <span className="text-2xl font-bold text-brand-700">{formatCurrency(grandTotal, currency)}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Final prices and stock availability are verified with the server when you submit your order.
            </p>
            <div className="space-y-2.5">
              <Link to="/checkout" className="block">
                <Button size="lg" className="w-full">
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              {!customer && (
                <p className="text-xs text-center text-slate-500">
                  <Link to="/login?redirect=/cart" className="text-brand-700 font-semibold hover:underline">
                    Sign in
                  </Link>{' '}
                  to save your cart across devices.
                </p>
              )}
              <Link to="/products" className="block">
                <Button variant="outline" className="w-full">Continue Shopping</Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
