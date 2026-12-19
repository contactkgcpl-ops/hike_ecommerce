import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Minus, Plus, ShoppingCart, Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import { useCustomerCartActions } from '@/hooks/useCustomerAuth';
import type { ApiResponse, ProductDTO } from '@hike/shared-types';
import { formatCurrency, getDiscountPercent } from '@/lib/utils';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Button } from '@/components/ui/button';
import { Badge, Spinner } from '@/components/ui/primitives';

export function ProductDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { handleAddToCart, handleOrderNow } = useCustomerCartActions();
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-product', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ product: ProductDTO; relatedProducts: ProductDTO[] }>>(
        `/products/${slug}`,
      );
      return res.data.data;
    },
  });

  const product = data?.product;
  const related = data?.relatedProducts || [];

  useEffect(() => {
    if (product) {
      setSelectedImage(product.primaryImageUrl);
      setQuantity(Math.max(1, product.moq || 1));
      document.title = product.seoTitle || `${product.name} | ${settings?.storeName || 'Catalog'}`;
    }
  }, [product, settings?.storeName]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-32">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Product Not Found</h1>
        <p className="text-sm text-slate-500">This product may be unavailable or removed.</p>
        <Link to="/products">
          <Button variant="outline"><ArrowLeft className="h-4 w-4" /> Back to Catalog</Button>
        </Link>
      </div>
    );
  }

  const discountPct = getDiscountPercent(product.price, product.discountPrice);
  const maxQty = product.manageStock ? Math.max(1, product.stockQuantity) : 999;

  const jsonLd = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product.name,
    image: product.images.map((i) => i.imageUrl),
    description: product.shortDescription || product.fullDescription || '',
    sku: product.sku,
    offers: {
      '@type': 'Offer',
      priceCurrency: settings?.currencyCode || 'INR',
      price: product.effectivePrice,
      availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="w-full px-[15px] lg:px-[85px] py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Back button & Breadcrumb */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/')}
          className="h-9 px-3 border-slate-300"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Button>
        <nav className="text-xs sm:text-sm text-slate-500 flex items-center gap-2 flex-wrap">
          <Link to="/" className="hover:text-brand-600">Home</Link>
          <span>/</span>
          <Link to="/products" className="hover:text-brand-600">Products</Link>
          {product.category && (
            <>
              <span>/</span>
              <Link to={`/products?category=${product.category.slug}`} className="hover:text-brand-600">
                {product.category.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-slate-800 font-medium">{product.name}</span>
        </nav>
      </div>

      {/* Main Split */}
      <div className="grid lg:grid-cols-2 gap-10 lg:gap-14">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="aspect-square rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden relative">
            {selectedImage ? (
              <img
                src={selectedImage}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-300">No Image</div>
            )}
            {discountPct > 0 && (
              <Badge className="absolute top-4 left-4 bg-amber-500 text-white border-none text-xs px-3 py-1">
                Save {discountPct}%
              </Badge>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-5 gap-3">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.imageUrl)}
                  className={`aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                    selectedImage === img.imageUrl ? 'border-brand-600' : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={img.imageUrl} alt={img.altText || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info Panel */}
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              {product.category && (
                <Badge variant="secondary">{product.category.name}</Badge>
              )}
              <span className="text-xs font-mono text-slate-500">SKU: {product.sku}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900">{product.name}</h1>
            {product.shortDescription && (
              <p className="text-slate-600 text-base leading-relaxed">{product.shortDescription}</p>
            )}
          </div>

          {/* Pricing */}
          <div className="flex items-baseline gap-2.5 pb-4 border-b border-slate-100 flex-wrap">
            <span className="text-3xl font-bold text-slate-900">
              {formatCurrency(product.effectivePrice, currency)}
            </span>
            <span className="text-sm font-medium text-slate-500">/ {product.unit || 'piece'}</span>
            {discountPct > 0 && (
              <span className="text-lg text-slate-400 line-through">
                {formatCurrency(product.price, currency)}
              </span>
            )}
          </div>

          {/* Availability & MOQ */}
          <div className="flex items-center gap-2.5 text-sm flex-wrap">
            {product.inStock ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs">
                <Check className="h-3.5 w-3.5" />
                {product.manageStock
                  ? `In Stock (${product.stockQuantity} ${product.unit || 'piece'} available)`
                  : 'In Stock'}
              </span>
            ) : (
              <Badge variant="destructive">Out of Stock</Badge>
            )}
            {(product.moq ?? 1) > 1 && (
              <Badge variant="secondary">
                MOQ: {product.moq} {product.unit || 'piece'}
              </Badge>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-slate-700">
                Quantity ({product.unit || 'piece'})
              </span>
              <div className="inline-flex items-center border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(Math.max(1, product.moq || 1), q - 1))}
                  disabled={!product.inStock || quantity <= Math.max(1, product.moq || 1)}
                  className="p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-12 text-center font-semibold text-sm">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  disabled={!product.inStock}
                  className="p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Button
                size="lg"
                variant="outline"
                disabled={!product.inStock}
                onClick={() => handleAddToCart(product, quantity, `/products/${product.slug}`)}
              >
                <ShoppingCart className="h-4 w-4" /> Add to Cart
              </Button>
              <Button
                size="lg"
                disabled={!product.inStock}
                onClick={() => handleOrderNow(product, quantity)}
              >
                <Zap className="h-4 w-4" /> Order Now
              </Button>
            </div>
            <p className="text-xs text-slate-500">
              No online payment required. Complete your order details and confirm via WhatsApp or Email.
            </p>
          </div>

          {/* Full Description */}
          {product.fullDescription && (
            <div className="pt-6 border-t border-slate-100 space-y-2">
              <h2 className="font-display font-semibold text-lg text-slate-900">Description</h2>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {product.fullDescription}
              </p>
            </div>
          )}

          {/* Specifications */}
          {product.specifications.length > 0 && (
            <div className="pt-4 space-y-3">
              <h2 className="font-display font-semibold text-lg text-slate-900">Specifications</h2>
              <div className="border border-slate-200 overflow-hidden divide-y divide-slate-100">
                {product.specifications.map((spec, idx) => (
                  <div key={spec.id || idx} className="grid grid-cols-1 sm:grid-cols-3 text-sm">
                    <div className="bg-slate-50 px-4 py-2 sm:py-2.5 font-medium text-slate-600">{spec.label}</div>
                    <div className="sm:col-span-2 px-4 py-2 sm:py-2.5 text-slate-900">{spec.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 pt-10 border-t border-slate-100">
          <h2 className="text-2xl font-display font-bold text-slate-900 mb-6">Related Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} currencySymbol={currency} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
