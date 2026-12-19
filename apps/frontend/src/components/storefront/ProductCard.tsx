import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Zap, Eye, Minus, Plus, Check } from 'lucide-react';
import type { ProductDTO } from '@hike/shared-types';
import { formatCurrency, getDiscountPercent } from '@/lib/utils';
import { useCustomerCartActions } from '@/hooks/useCustomerAuth';
import { useCartStore } from '@/store/cart.store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/primitives';

interface ProductCardProps {
  product: ProductDTO;
  currencySymbol?: string;
}

export function ProductCard({ product, currencySymbol = '₹' }: ProductCardProps) {
  const navigate = useNavigate();
  const { handleAddToCart, handleUpdateQty, handleOrderNow } = useCustomerCartActions();
  const cartItem = useCartStore((s) => s.items.find((i) => i.productId === product.id));

  const minMoq = Math.max(1, product.moq || 1);
  const maxStock = product.manageStock ? Math.max(0, product.stockQuantity) : 9999;
  const unit = product.unit || 'piece';

  const [selectedQty, setSelectedQty] = useState(minMoq);
  useEffect(() => {
    setSelectedQty(minMoq);
  }, [minMoq]);

  const discountPct = getDiscountPercent(product.price, product.discountPrice);
  const inCartQty = cartItem?.quantity ?? 0;

  return (
    <div
      className={`group border bg-white overflow-hidden transition-all duration-200 hover:shadow-card flex flex-col ${
        inCartQty > 0 ? 'border-brand-500 ring-1 ring-brand-500/20' : 'border-slate-200/90 hover:border-brand-200'
      }`}
    >
      {/* Image */}
      <Link to={`/products/${product.slug}`} className="relative aspect-[4/3] bg-slate-50 overflow-hidden block">
        {product.primaryImageUrl ? (
          <img
            src={product.primaryImageUrl}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300 text-sm">No Image</div>
        )}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {discountPct > 0 && (
            <Badge className="bg-amber-500 text-white border-none shadow-sm">{discountPct}% OFF</Badge>
          )}
          {!product.inStock && (
            <Badge variant="destructive" className="shadow-sm">Out of Stock</Badge>
          )}
        </div>
        {inCartQty > 0 && (
          <div className="absolute top-3 right-3 bg-brand-700 text-white px-2.5 py-1 text-xs font-semibold flex items-center gap-1 shadow-sm">
            <Check className="h-3.5 w-3.5" /> {inCartQty} {unit} in cart
          </div>
        )}
      </Link>

      {/* Body */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[13px] font-medium uppercase tracking-wider text-brand-600 truncate">
            {product.category?.name || 'Catalog'}
          </span>
          <span className="text-[13px] text-slate-400 font-mono shrink-0">{product.sku}</span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="font-display font-semibold text-slate-900 text-[18px] leading-snug line-clamp-2 hover:text-brand-600 transition-colors mb-1.5"
        >
          {product.name}
        </Link>

        {product.shortDescription && (
          <p className="text-[15px] text-slate-500 line-clamp-2 mb-3">{product.shortDescription}</p>
        )}

        <div className="mt-auto pt-2 space-y-2.5">
          {/* Price & Availability */}
          <div className="flex items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-[22px] font-bold text-slate-900">
                {formatCurrency(product.effectivePrice, currencySymbol)}
              </span>
              <span className="text-xs text-slate-500 font-medium">/ {unit}</span>
              {discountPct > 0 && (
                <span className="text-[15px] text-slate-400 line-through">
                  {formatCurrency(product.price, currencySymbol)}
                </span>
              )}
            </div>
            <span
              className={`text-[13px] font-medium shrink-0 ${
                product.inStock ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {product.inStock
                ? product.manageStock && product.stockQuantity <= 10
                  ? `${product.stockQuantity} ${unit} left`
                  : 'In Stock'
                : 'Unavailable'}
            </span>
          </div>

          {minMoq > 1 && (
            <p className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 px-2.5 py-0.5 inline-block">
              MOQ: {minMoq} {unit}
            </p>
          )}

          {/* Quantity Picker Row (always visible before adding) */}
          {product.inStock && inCartQty === 0 && (
            <div className="flex items-center justify-between gap-2 border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <span className="text-xs font-medium text-slate-600">Qty ({unit})</span>
              <div className="inline-flex items-center border border-slate-200 bg-white">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={selectedQty <= minMoq}
                  onClick={() => setSelectedQty((q) => Math.max(minMoq, q - 1))}
                  className="h-7 w-7 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-semibold text-slate-900">{selectedQty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={selectedQty >= maxStock}
                  onClick={() => setSelectedQty((q) => Math.min(maxStock, q + 1))}
                  className="h-7 w-7 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Actions: Live Cart Counter when already in cart, or Add to Cart + Order Now */}
          <div className="grid grid-cols-2 gap-2">
            {inCartQty > 0 ? (
              <div className="h-10 border border-brand-700 bg-brand-700 text-white flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Decrease cart quantity"
                  onClick={() => {
                    if (inCartQty <= minMoq) handleUpdateQty(product.id, 0);
                    else handleUpdateQty(product.id, inCartQty - 1);
                  }}
                  className="h-full w-9 flex items-center justify-center hover:bg-brand-800 transition-colors"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-sm font-bold px-1 select-none">{inCartQty}</span>
                <button
                  type="button"
                  aria-label="Increase cart quantity"
                  disabled={inCartQty >= maxStock}
                  onClick={() => handleUpdateQty(product.id, inCartQty + 1)}
                  className="h-full w-9 flex items-center justify-center hover:bg-brand-800 disabled:opacity-40 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleAddToCart(product, selectedQty)}
                disabled={!product.inStock}
                className="w-full h-10 text-[14px]"
              >
                <ShoppingCart className="h-4 w-4" /> Add to Cart
              </Button>
            )}

            <Button
              size="sm"
              onClick={() => {
                if (inCartQty > 0) navigate('/checkout');
                else handleOrderNow(product, selectedQty);
              }}
              disabled={!product.inStock}
              className="w-full h-10 text-[14px]"
            >
              <Zap className="h-4 w-4" /> Order Now
            </Button>
          </div>

          <Link
            to={`/products/${product.slug}`}
            className="flex items-center justify-center gap-1 text-[14px] text-slate-500 hover:text-brand-600 pt-0.5"
          >
            <Eye className="h-3.5 w-3.5" /> View Details
          </Link>
        </div>
      </div>
    </div>
  );
}
