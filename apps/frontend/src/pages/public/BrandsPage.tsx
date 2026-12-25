import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Award } from 'lucide-react';
import { api } from '@/lib/api';
import type { ApiResponse, BrandDTO } from '@hike/shared-types';
import { Spinner } from '@/components/ui/primitives';

export function BrandsPage() {
  const { data: brands = [], isLoading, isError } = useQuery({
    queryKey: ['public-brands'],
    queryFn: async () => (await api.get<ApiResponse<BrandDTO[]>>('/brands')).data.data,
  });

  return (
    <div className="w-full px-[15px] lg:px-[85px] py-8 sm:py-12">
      {/* Breadcrumb */}
      <nav className="text-xs sm:text-sm text-slate-500 flex items-center gap-2 mb-6">
        <Link to="/" className="hover:text-brand-700">Home</Link>
        <span>/</span>
        <span className="text-slate-900 font-medium">Shop by Brand</span>
      </nav>

      {/* Heading */}
      <div className="text-center max-w-2xl mx-auto mb-10 pb-6 border-b border-slate-200">
        <h1 className="text-2xl sm:text-4xl font-display font-bold text-slate-900">
          Shop by Brand
        </h1>
        <p className="mt-2.5 text-sm sm:text-[16px] text-slate-600 leading-relaxed">
          Explore all our trusted partner brands. Click any brand logo to browse all products from that brand.
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24"><Spinner className="h-8 w-8" /></div>
      ) : isError ? (
        <div className="border border-rose-200 bg-rose-50 p-8 text-center text-rose-700 text-sm">
          Failed to load brands. Please refresh the page.
        </div>
      ) : brands.length === 0 ? (
        <div className="border border-dashed border-slate-300 p-16 text-center space-y-2">
          <Award className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="font-semibold text-slate-800">No brands available yet</p>
          <p className="text-sm text-slate-500">Check back soon as we add our partner brands.</p>
          <Link to="/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline pt-2">
            Browse All Products <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
          {brands.map((brand) => (
            <Link
              key={brand.id}
              to={`/products?brand=${encodeURIComponent(brand.slug)}`}
              className="group bg-white border border-slate-200 p-5 flex flex-col items-center justify-between text-center hover:border-brand-500 hover:shadow-card transition-all duration-200"
            >
              <div className="w-full h-24 flex items-center justify-center">
                {brand.logoUrl ? (
                  <img
                    src={brand.logoUrl}
                    alt={brand.name}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                ) : (
                  <span className="font-display font-bold text-lg text-brand-800 group-hover:text-brand-700">
                    {brand.name}
                  </span>
                )}
              </div>
              <div className="pt-3 mt-3 border-t border-slate-100 w-full">
                <p className="font-semibold text-sm text-slate-900 group-hover:text-brand-700 truncate">
                  {brand.name}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {brand.productCount ?? 0} {brand.productCount === 1 ? 'product' : 'products'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
