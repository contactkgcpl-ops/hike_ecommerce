import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, BrandDTO, CategoryDTO, ProductDTO } from '@hike/shared-types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Input, Select, Spinner } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';

export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const brand = params.get('brand') || '';
  const sort = params.get('sort') || 'newest';
  const page = Math.max(1, Number(params.get('page') || 1));

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get<ApiResponse<CategoryDTO[]>>('/categories')).data.data,
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['public-brands'],
    queryFn: async () => (await api.get<ApiResponse<BrandDTO[]>>('/brands')).data.data,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-products-list', search, category, brand, sort, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: '12', sort });
      if (search) qs.set('search', search);
      if (category) qs.set('category', category);
      if (brand) qs.set('brand', brand);
      const res = await api.get<ApiResponse<ProductDTO[]>>(`/products?${qs.toString()}`);
      return res.data;
    },
  });

  const products = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="w-full px-[15px] lg:px-[85px] py-8 sm:py-10">
      {/* Breadcrumb */}
      <nav className="text-xs sm:text-sm text-slate-500 flex items-center gap-2 mb-5">
        <Link to="/" className="hover:text-brand-700">Home</Link>
        <span>/</span>
        {brand ? (
          <>
            <Link to="/brands" className="hover:text-brand-700">Brands</Link>
            <span>/</span>
            <span className="text-slate-900 font-medium">
              {brands.find((b) => b.slug === brand)?.name || brand}
            </span>
          </>
        ) : (
          <span className="text-slate-900 font-medium">
            {category
              ? categories.find((c) => c.slug === category)?.name || 'Products'
              : sort === 'popular'
                ? 'Best Sellers'
                : 'Product Catalog'}
          </span>
        )}
      </nav>

      {/* Title + Inline Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-5 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 shrink-0">
          {brand ? `${brands.find((b) => b.slug === brand)?.name || brand} Products` : 'Product Catalog'}
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-2.5 lg:justify-end w-full lg:w-auto">
          <div className="relative sm:col-span-2 lg:w-56">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => updateParam('search', e.target.value)}
              placeholder="Search name or SKU..."
              className="pl-9 bg-white h-10"
            />
          </div>

          <Select
            value={category}
            onChange={(e) => updateParam('category', e.target.value)}
            className="h-10 lg:w-44"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.parentCategoryId ? `— ${cat.name}` : cat.name}
              </option>
            ))}
          </Select>

          {brands.length > 0 && (
            <Select
              value={brand}
              onChange={(e) => updateParam('brand', e.target.value)}
              className="h-10 lg:w-40"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.slug}>{b.name}</option>
              ))}
            </Select>
          )}

          <Select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="h-10 lg:w-40"
          >
            <option value="newest">Sort: Newest</option>
            <option value="popular">Sort: Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </Select>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between mb-6 text-sm text-slate-600">
        <span className="flex items-center gap-1.5">
          <SlidersHorizontal className="h-4 w-4 text-slate-400" />
          {meta ? `Showing ${products.length} of ${meta.total} products` : 'Loading products...'}
        </span>
        {(search || category || brand) && (
          <button
            type="button"
            onClick={() => setParams({})}
            className="text-brand-600 font-medium hover:underline text-xs"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="flex justify-center py-24"><Spinner className="h-8 w-8" /></div>
      ) : isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-8 text-center text-rose-700 text-sm">
          Failed to load products. Please refresh the page.
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-16 text-center space-y-2">
          <p className="font-semibold text-slate-800">No products found</p>
          <p className="text-sm text-slate-500">Try adjusting your search query or category filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} currencySymbol={currency} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!meta.hasPrevPage}
            onClick={() => updateParam('page', String(page - 1))}
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </Button>
          <span className="text-sm text-slate-600 px-3">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={!meta.hasNextPage}
            onClick={() => updateParam('page', String(page + 1))}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
