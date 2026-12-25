import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle, ShieldCheck, Truck, Tag } from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, BannerDTO, BrandDTO, CategoryDTO, ProductDTO } from '@hike/shared-types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/primitives';

export function HomePage() {
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';
  const whatsappNumber = (settings?.whatsappNumber || '919023979663').replace(/[^0-9]/g, '');
  const whatsappHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hello ${settings?.storeName || 'Hike Essentials'}, I would like to discuss product requirements.`)}`;

  const { data: banners = [] } = useQuery({
    queryKey: ['public-banners'],
    queryFn: async () => (await api.get<ApiResponse<BannerDTO[]>>('/banners')).data.data,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get<ApiResponse<CategoryDTO[]>>('/categories')).data.data,
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['public-brands'],
    queryFn: async () => (await api.get<ApiResponse<BrandDTO[]>>('/brands')).data.data,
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
            <Link to="/brands" className="hover:text-brand-700 transition-colors shrink-0">
              Brands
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

      {/* 3. Why Partner With Us */}
      <section className="w-full px-[15px] lg:px-[85px] py-12 sm:py-14 bg-white border-t border-slate-100">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-4xl font-display font-bold text-slate-900">
            Why Partner with {settings?.storeName || 'Hike Essentials'}?
          </h2>
          <p className="mt-3 text-sm sm:text-[16px] text-slate-600 leading-relaxed">
            We make it easy for you to stock your shelves with quality food &amp; beverage products,
            backed by a trusted supply chain and excellent customer service.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
          {/* Card 1: Reliable Supply Chain */}
          <div className="group bg-white border border-slate-200 p-6 sm:p-7 min-h-[230px] flex flex-col justify-between hover:border-brand-500 hover:shadow-card transition-all duration-200">
            <div>
              <h3 className="text-lg sm:text-[21px] font-display font-semibold text-brand-700">
                Reliable Supply Chain
              </h3>
              <p className="mt-2 text-[15px] text-slate-700 leading-relaxed max-w-xs">
                Efficient delivery across cities with consistent stock availability.
              </p>
            </div>
            <div className="flex justify-end pt-4">
              <svg
                viewBox="0 0 96 96"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-24 w-24 text-brand-700 transition-transform duration-200 group-hover:scale-105"
                aria-hidden="true"
              >
                <path d="M16 32 L42 20 L68 32 L42 44 Z" />
                <path d="M16 32 V62 L42 74 V44" />
                <path d="M68 32 V48" />
                <path d="M29 26 L55 38" />
                <path d="M42 74 L48 71" />
                <path d="M24 58 L32 62" />
                <circle cx="64" cy="66" r="14" className="fill-white" />
                <circle cx="64" cy="66" r="6" />
                <path d="M64 47 V52 M64 80 V85 M45 66 H50 M78 66 H83 M50.6 52.6 L54.1 56.1 M73.9 75.9 L77.4 79.4 M77.4 52.6 L73.9 56.1 M54.1 75.9 L50.6 79.4" />
              </svg>
            </div>
          </div>

          {/* Card 2: Diverse Product Range */}
          <div className="group bg-white border border-slate-200 p-6 sm:p-7 min-h-[230px] flex flex-col justify-between hover:border-brand-500 hover:shadow-card transition-all duration-200">
            <div>
              <h3 className="text-lg sm:text-[21px] font-display font-semibold text-brand-700">
                Diverse Product Range
              </h3>
              <p className="mt-2 text-[15px] text-slate-700 leading-relaxed max-w-xs">
                Extensive product range tailored to meet your needs.
              </p>
            </div>
            <div className="flex justify-end pt-4">
              <svg
                viewBox="0 0 96 96"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-24 w-24 text-brand-700 transition-transform duration-200 group-hover:scale-105"
                aria-hidden="true"
              >
                <path d="M18 18 H68 V74 C68 78 65 81 61 81 H25 C21 81 18 78 18 74 Z" />
                <path d="M18 72 H55 C55 77 58 81 62 81" />
                <rect x="26" y="26" width="8" height="8" />
                <rect x="39" y="26" width="8" height="8" />
                <rect x="52" y="26" width="8" height="8" />
                <rect x="26" y="39" width="8" height="8" />
                <rect x="39" y="39" width="8" height="8" />
                <rect x="52" y="39" width="8" height="8" />
                <rect x="26" y="52" width="8" height="8" />
                <path d="M39 56 H50" />
                <path d="M26 65 H48" />
                <path
                  d="M60 44 V63 L55 59 C53.5 57.8 51 58.6 51 60.8 C51 61.8 51.5 62.7 52.3 63.4 L61.5 72.5 C63.2 74.2 65.5 75 68 75 H72 C76.4 75 80 71.4 80 67 V56 C80 53.8 78.2 52 76 52 C74.9 52 74 52.4 73.3 53.1 C72.8 51.3 71.2 50 69.3 50 C68.1 50 67 50.5 66.3 51.3 V44 C66.3 42.2 64.9 40.8 63.1 40.8 C61.4 40.8 60 42.2 60 44 Z"
                  className="fill-white"
                />
              </svg>
            </div>
          </div>

          {/* Card 3: Expert Support */}
          <div className="group bg-white border border-slate-200 p-6 sm:p-7 min-h-[230px] flex flex-col justify-between hover:border-brand-500 hover:shadow-card transition-all duration-200">
            <div>
              <h3 className="text-lg sm:text-[21px] font-display font-semibold text-brand-700">
                Expert Support
              </h3>
              <p className="mt-2 text-[15px] text-slate-700 leading-relaxed max-w-xs">
                Our team is ready to assist you with personalized support.
              </p>
            </div>
            <div className="flex justify-end pt-4">
              <svg
                viewBox="0 0 96 96"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-24 w-24 text-brand-700 transition-transform duration-200 group-hover:scale-105"
                aria-hidden="true"
              >
                <path d="M22 50 C22 33 33.6 20 48 20 C62.4 20 74 33 74 50" />
                <path d="M48 30 C35.8 30 26 38.6 26 49.2 C26 55.2 29.1 60.5 34.1 64 L32 72 L40.8 67.3 C43.1 68 45.5 68.4 48 68.4 C60.2 68.4 70 59.8 70 49.2 C70 38.6 60.2 30 48 30 Z" />
                <circle cx="40" cy="49" r="2" className="fill-brand-700" />
                <circle cx="48" cy="49" r="2" className="fill-brand-700" />
                <circle cx="56" cy="49" r="2" className="fill-brand-700" />
                <rect x="15" y="46" width="9" height="17" rx="4.5" className="fill-white" />
                <rect x="72" y="46" width="9" height="17" rx="4.5" className="fill-white" />
                <path d="M76 63 V70 C76 74.4 72.4 78 68 78 H57" />
                <rect x="46" y="75" width="11" height="6" rx="3" className="fill-white" />
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Featured Products */}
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

      {/* 7. Trusted Brands We Distribute */}
      {brands.length > 0 && (
        <section className="w-full px-[15px] lg:px-[85px] py-14 sm:py-16 bg-white border-t border-slate-100">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-4xl font-display font-bold text-slate-900">
              Trusted Brands We Distribute
            </h2>
            <p className="mt-3 text-sm sm:text-[16px] text-slate-600 leading-relaxed">
              We partner with leading brands to bring quality products directly to our customers.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8 items-center justify-items-center mt-12">
            {brands.slice(0, 6).map((brand) => (
              <Link
                key={brand.id}
                to={`/products?brand=${encodeURIComponent(brand.slug)}`}
                title={brand.name}
                className="group w-full h-20 flex items-center justify-center p-2 transition-transform duration-200 hover:scale-105"
              >
                {brand.logoUrl ? (
                  <img
                    src={brand.logoUrl}
                    alt={brand.name}
                    loading="lazy"
                    className="max-h-16 max-w-full object-contain"
                  />
                ) : (
                  <span className="font-display font-bold text-lg text-slate-800 group-hover:text-brand-700 text-center">
                    {brand.name}
                  </span>
                )}
              </Link>
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/brands"
              className="inline-flex items-center justify-center bg-brand-700 hover:bg-brand-800 text-white font-semibold text-sm sm:text-[15px] px-7 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              See All Brands
            </Link>
          </div>
        </section>
      )}

      {/* 7. How It Works */}
      <section className="w-full px-[15px] lg:px-[85px] py-14 sm:py-16 bg-white border-t border-slate-100">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-4xl font-display font-bold text-slate-900">
            How It Works
          </h2>
          <p className="mt-3 text-sm sm:text-[16px] text-slate-600 leading-relaxed">
            Simple steps to explore and order quality products directly for your business.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-14 mt-12 sm:mt-14">
          {/* Step 1: Reach Out to Us */}
          <div className="group flex flex-col">
            <div className="flex items-start justify-between pr-4">
              <svg
                viewBox="0 0 64 64"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-14 w-14 text-brand-700 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              >
                <path d="M56 10 L10 30 L28 36 L34 54 L56 10 Z" />
                <path d="M28 36 L56 10" />
                <path d="M16 42 L10 48 M22 46 L17 51 M12 36 L7 40" strokeDasharray="3 4" />
              </svg>
              <span className="text-5xl font-light text-slate-200 leading-none select-none">1.</span>
            </div>
            <h3 className="mt-5 text-lg sm:text-xl font-display font-bold text-slate-900">
              Reach Out to Us
            </h3>
            <p className="mt-2.5 text-[15px] text-slate-700 leading-relaxed flex-1">
              Contact our team to discuss your wholesale requirements. We&apos;ll provide personalized
              recommendations based on your specific business needs.
            </p>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 w-fit text-[15px] font-medium text-brand-700 underline underline-offset-4 hover:text-brand-900 transition-colors"
            >
              Get In Touch
            </a>
          </div>

          {/* Step 2: Explore Our Catalogue */}
          <div className="group flex flex-col">
            <div className="flex items-start justify-between pr-4">
              <svg
                viewBox="0 0 64 64"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-14 w-14 text-brand-700 transition-transform duration-200 group-hover:scale-105"
                aria-hidden="true"
              >
                <path d="M8 16 C16 12 24 12 32 16 C40 12 48 12 56 16 V48 C48 44 40 44 32 48 C24 44 16 44 8 48 Z" />
                <path d="M32 16 V48" />
                <path d="M14 23 H26 M14 29 H26 M14 35 H22 M14 41 H25" />
                <rect x="38" y="21" width="6" height="6" />
                <rect x="46" y="21" width="5" height="6" />
                <path d="M38 33 H51 M38 39 H48" />
              </svg>
              <span className="text-5xl font-light text-slate-200 leading-none select-none">2.</span>
            </div>
            <h3 className="mt-5 text-lg sm:text-xl font-display font-bold text-slate-900">
              Explore Our Catalogue
            </h3>
            <p className="mt-2.5 text-[15px] text-slate-700 leading-relaxed flex-1">
              Browse our comprehensive product catalog to explore the full range of quality products
              available for immediate dispatch.
            </p>
            <Link
              to="/products"
              className="mt-4 w-fit text-[15px] font-medium text-brand-700 underline underline-offset-4 hover:text-brand-900 transition-colors"
            >
              See Catalogue
            </Link>
          </div>

          {/* Step 3: Place Your Order */}
          <div className="group flex flex-col">
            <div className="flex items-start justify-between pr-4">
              <svg
                viewBox="0 0 64 64"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-14 w-14 text-brand-700 transition-transform duration-200 group-hover:scale-105"
                aria-hidden="true"
              >
                <path d="M14 30 L32 38 L50 30" />
                <path d="M14 30 V48 L32 56 L50 48 V30" />
                <path d="M32 38 V56" />
                <path d="M14 30 L8 24 L26 17 L32 23" />
                <path d="M50 30 L56 24 L38 17 L32 23" />
                <circle cx="32" cy="18" r="9" className="fill-white" />
                <path d="M28 18 L31 21 L36.5 15" />
              </svg>
              <span className="text-5xl font-light text-slate-200 leading-none select-none">3.</span>
            </div>
            <h3 className="mt-5 text-lg sm:text-xl font-display font-bold text-slate-900">
              Place Your Order
            </h3>
            <p className="mt-2.5 text-[15px] text-slate-700 leading-relaxed flex-1">
              Select the products that best meet your business demands. From packaging to efficient
              delivery, we&apos;ll take care of every detail.
            </p>
            <Link
              to="/products"
              className="mt-4 w-fit text-[15px] font-medium text-brand-700 underline underline-offset-4 hover:text-brand-900 transition-colors"
            >
              Order Now
            </Link>
          </div>
        </div>
      </section>

      {/* 9. Sign Up To Be Our Customer Banner (Flush above footer) */}
      <section className="relative w-full overflow-hidden -mb-14 min-h-[290px] sm:min-h-[340px] flex items-center justify-center">
        <img
          src="/images/signup-cta-banner.jpg"
          alt="Sunlit wheat field"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-slate-900/45" />
        <div className="relative z-10 w-full px-[15px] lg:px-[85px] py-16 sm:py-20 text-center text-white max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-4xl font-display font-bold tracking-tight drop-shadow-md">
            Sign Up To Be Our Customer
          </h2>
          <p className="mt-4 text-sm sm:text-[16px] text-white/95 leading-relaxed drop-shadow max-w-3xl mx-auto">
            Becoming a {settings?.storeName || 'Hike Essentials'} partner means more than just access to
            premium products&mdash;it&apos;s your ticket to unbeatable wholesale pricing, exclusive offers,
            and incredible savings. Open an account with us today and enjoy the benefits of being part
            of a growing community of successful distributors.
          </p>
          <div className="mt-7">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center bg-brand-700 hover:bg-brand-800 text-white font-semibold text-sm sm:text-[15px] px-7 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
            >
              Book Your Call Now
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
