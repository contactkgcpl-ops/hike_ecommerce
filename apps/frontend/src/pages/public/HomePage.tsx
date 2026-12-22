import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle, ShieldCheck, Truck, Tag } from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, BannerDTO, CategoryDTO, ProductDTO } from '@hike/shared-types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/primitives';

export function HomePage() {
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const { data: banners = [] } = useQuery({
    queryKey: ['public-banners'],
    queryFn: async () => (await api.get<ApiResponse<BannerDTO[]>>('/banners')).data.data,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get<ApiResponse<CategoryDTO[]>>('/categories')).data.data,
  });

  const { data: featured = [], isLoading: loadingFeatured } = useQuery({
    queryKey: ['public-products', 'featured'],
    queryFn: async () => (await api.get<ApiResponse<ProductDTO[]>>('/products?featured=true&limit=4')).data.data,
  });

  const { data: bestSellers = [] } = useQuery({
    queryKey: ['public-products', 'popular'],
    queryFn: async () => (await api.get<ApiResponse<ProductDTO[]>>('/products?popular=true&limit=4')).data.data,
  });

  const { data: latest = [] } = useQuery({
    queryKey: ['public-products', 'latest'],
    queryFn: async () => (await api.get<ApiResponse<ProductDTO[]>>('/products?sort=newest&limit=4')).data.data,
  });

  const heroBanners = banners.filter((b) => b.placement === 'HERO');
  const promoBanner = banners.find((b) => b.placement === 'PROMO');
  const popularCategories = [...categories].sort((a, b) => (b.productCount ?? 0) - (a.productCount ?? 0)).slice(0, 6);

  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (heroBanners.length <= 1 || paused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroBanners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroBanners.length, paused]);

  const currentHero = heroBanners[activeSlide % Math.max(1, heroBanners.length)];

  return (
    <div>
      {/* Compact Category Navigation Strip (inspired by thedesifood) */}
      <div className="bg-white border-b border-slate-200 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="w-full px-[15px] lg:px-[85px] overflow-x-auto">
          <nav className="flex items-center lg:justify-center gap-6 sm:gap-8 h-11 whitespace-nowrap text-[14px] font-medium text-slate-800">
            <Link to="/products?sort=popular" className="hover:text-brand-700 transition-colors shrink-0">
              Best Sellers
            </Link>
            <Link to="/products" className="hover:text-brand-700 transition-colors shrink-0">
              All Products
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="hover:text-brand-700 transition-colors shrink-0"
              >
                {cat.name}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* 1. Hero Banner Slider (Centered Title & Subtitle overlay, side margins matched) */}
      {currentHero && (
        <section className="w-full px-[15px] lg:px-[85px] pt-4 pb-2 bg-white">
          <div
            className="relative w-full aspect-[16/6] sm:aspect-[16/4.8] min-h-[170px] sm:min-h-[260px] max-h-[460px] bg-slate-100 border border-slate-200 overflow-hidden group"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <Link to={currentHero.ctaLink || '/products'} className="block relative w-full h-full">
              <img
                src={currentHero.imageUrl}
                alt={currentHero.title}
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
              />
              {(currentHero.title?.trim() || currentHero.subtitle?.trim()) && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-12 sm:px-16">
                  {currentHero.title?.trim() && (
                    <h1
                      className="font-display font-bold text-xl sm:text-3xl lg:text-5xl leading-tight tracking-tight drop-shadow-md max-w-3xl"
                      style={{ color: currentHero.textColor || '#FFFFFF' }}
                    >
                      {currentHero.title}
                    </h1>
                  )}
                  {currentHero.subtitle?.trim() && (
                    <p
                      className="mt-2 sm:mt-3 text-xs sm:text-base lg:text-lg leading-relaxed drop-shadow max-w-2xl"
                      style={{ color: currentHero.textColor || '#FFFFFF' }}
                    >
                      {currentHero.subtitle}
                    </p>
                  )}
                </div>
              )}
            </Link>

            {heroBanners.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous banner"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + heroBanners.length) % heroBanners.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 sm:h-10 sm:w-10 bg-white/90 hover:bg-white text-slate-800 border border-slate-200 shadow-sm flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next banner"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % heroBanners.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 sm:h-10 sm:w-10 bg-white/90 hover:bg-white text-slate-800 border border-slate-200 shadow-sm flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                  {heroBanners.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      aria-label={`Go to slide ${idx + 1}`}
                      onClick={() => setActiveSlide(idx)}
                      className={`h-2 transition-all ${
                        idx === activeSlide % heroBanners.length
                          ? 'w-7 bg-brand-700'
                          : 'w-2 bg-white/80 hover:bg-white border border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Value Props Strip */}
      <section className="border-b border-slate-200/80 bg-slate-50">
        <div className="w-full px-[15px] lg:px-[85px] py-5 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 bg-brand-50 border border-brand-100 text-brand-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">Quality Assured</h3>
              <p className="text-[13px] text-slate-500">Freshly sourced with transparent SKUs & pricing.</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 bg-brand-50 border border-brand-100 text-brand-700 flex items-center justify-center shrink-0">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">WhatsApp & Email Checkout</h3>
              <p className="text-[13px] text-slate-500">Place orders in seconds — no card required.</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 bg-brand-50 border border-brand-100 text-brand-700 flex items-center justify-center shrink-0">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">Personal Order Confirmation</h3>
              <p className="text-[13px] text-slate-500">Fast dispatch updates right in your account.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Browse Categories */}
      <section id="categories" className="w-full px-[15px] lg:px-[85px] py-12">
        <div className="flex items-end justify-between mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">Shop By Department</span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 mt-1">Browse Categories</h2>
          </div>
          <Link to="/products" className="text-sm font-semibold text-brand-700 hover:underline flex items-center gap-1">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {categories.slice(0, 5).map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category=${encodeURIComponent(cat.slug)}`}
              className="group border border-slate-200 bg-white overflow-hidden hover:border-brand-400 hover:shadow-card transition-all"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                {cat.imageUrl ? (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs">Category</div>
                )}
              </div>
              <div className="p-3.5 text-center border-t border-slate-100">
                <h3 className="font-semibold text-[16px] text-slate-900 group-hover:text-brand-700 truncate">{cat.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{cat.productCount ?? 0} Products</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Featured Products */}
      <section className="w-full px-[15px] lg:px-[85px] py-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">Handpicked For You</span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 mt-1">Featured Products</h2>
          </div>
          <Link to="/products" className="text-sm font-semibold text-brand-700 hover:underline flex items-center gap-1">
            See All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingFeatured ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : featured.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-sm border border-dashed">
            No featured products available yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} currencySymbol={currency} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Best Sellers */}
      {bestSellers.length > 0 && (
        <section className="w-full px-[15px] lg:px-[85px] py-10 mt-6 bg-slate-50/80 border-y border-slate-100">
          <div className="flex items-end justify-between mb-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-600">Most Ordered</span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 mt-1">Best Sellers</h2>
            </div>
            <Link to="/products?sort=popular" className="text-sm font-semibold text-brand-700 hover:underline flex items-center gap-1">
              Explore All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} currencySymbol={currency} />
            ))}
          </div>
        </section>
      )}

      {/* 5. Promotional Banner */}
      {promoBanner && (
        <section className="w-full px-[15px] lg:px-[85px] py-12">
          <div className="relative overflow-hidden bg-brand-800 text-white border border-brand-900">
            <img
              src={promoBanner.imageUrl}
              alt={promoBanner.title}
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
            <div className="relative px-6 py-10 sm:px-14 sm:py-16 max-w-2xl space-y-4">
              {promoBanner.badgeText && (
                <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-amber-300">
                  <Tag className="h-3.5 w-3.5" /> {promoBanner.badgeText}
                </span>
              )}
              <h2 className="text-2xl sm:text-4xl font-display font-bold">{promoBanner.title}</h2>
              {promoBanner.subtitle && <p className="text-brand-100 text-sm sm:text-base">{promoBanner.subtitle}</p>}
              <Link to={promoBanner.ctaLink || '/products'} className="inline-block pt-2">
                <Button className="bg-white text-brand-900 hover:bg-brand-50 font-semibold">
                  {promoBanner.ctaText || 'Explore Now'} <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 6. Latest Products */}
      <section className="w-full px-[15px] lg:px-[85px] py-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">Fresh Arrivals</span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 mt-1">Latest Products</h2>
          </div>
          <Link to="/products?sort=newest" className="text-sm font-semibold text-brand-700 hover:underline flex items-center gap-1">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {latest.map((product) => (
            <ProductCard key={product.id} product={product} currencySymbol={currency} />
          ))}
        </div>
      </section>

      {/* 7. Popular Categories */}
      {popularCategories.length > 0 && (
        <section className="w-full px-[15px] lg:px-[85px] py-10">
          <div className="flex items-end justify-between mb-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-600">Trending Collections</span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 mt-1">Popular Categories</h2>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {popularCategories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="group border border-slate-200 bg-slate-50 hover:bg-brand-700 hover:border-brand-700 p-4 text-center transition-colors"
              >
                <p className="font-semibold text-sm text-slate-900 group-hover:text-white truncate">{cat.name}</p>
                <p className="text-xs text-slate-500 group-hover:text-brand-100 mt-1">{cat.productCount ?? 0} items</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
