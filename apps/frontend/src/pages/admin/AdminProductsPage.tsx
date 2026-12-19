import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Edit2, Archive, Power, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, CategoryDTO, ProductDTO } from '@hike/shared-types';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Select, Spinner } from '@/components/ui/primitives';

export function AdminProductsPage() {
  const queryClient = useQueryClient();
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api.get<ApiResponse<CategoryDTO[]>>('/admin/categories')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', search, categoryId, statusFilter, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: '15' });
      if (search) qs.set('search', search);
      if (categoryId) qs.set('categoryId', categoryId);
      if (statusFilter) qs.set('isActive', statusFilter);
      return (await api.get<ApiResponse<ProductDTO[]>>(`/admin/products?${qs.toString()}`)).data;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/admin/products/${id}/toggle-active`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Product status updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/products/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Product archived safely');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const products = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Products</h1>
          <p className="text-sm text-slate-500">Manage catalog items, pricing, stock, and Cloudinary images.</p>
        </div>
        <Link to="/admin/products/new">
          <Button><Plus className="h-4 w-4" /> Add Product</Button>
        </Link>
      </div>

      {/* Filters */}
      <Card className="p-4 grid sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name or SKU..."
            className="pl-9"
          />
        </div>
        <Select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </Select>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No products found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-center">Stock</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <img
                          src={p.primaryImageUrl || 'https://placehold.co/80x80?text=Img'}
                          alt={p.name}
                          className="h-11 w-11 rounded-md object-cover border bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate max-w-[220px]">{p.name}</p>
                          <p className="text-xs text-slate-400 truncate">/{p.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.sku}</td>
                    <td className="px-4 py-3 text-slate-600">{p.category?.name || '-'}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(p.effectivePrice, currency)}
                      {p.discountPrice && (
                        <span className="block text-[11px] font-normal text-slate-400 line-through">
                          {formatCurrency(p.price, currency)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {p.manageStock ? (
                        <span className={p.stockQuantity <= 10 ? 'text-amber-600 font-semibold' : 'text-slate-700'}>
                          {p.stockQuantity} {p.unit || 'piece'}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Unlimited ({p.unit || 'piece'})</span>
                      )}
                      {(p.moq ?? 1) > 1 && (
                        <span className="block text-[11px] text-brand-700 font-medium">
                          MOQ: {p.moq} {p.unit || 'piece'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={p.isActive ? 'success' : 'warning'}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link to={`/admin/products/${p.id}/edit`}>
                          <Button variant="ghost" size="icon" title="Edit">
                            <Edit2 className="h-4 w-4 text-slate-600" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          title={p.isActive ? 'Deactivate' : 'Activate'}
                          onClick={() => toggleMutation.mutate(p.id)}
                        >
                          <Power className={`h-4 w-4 ${p.isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Archive Product"
                          onClick={() => {
                            if (confirm(`Archive "${p.name}"? Order history will be preserved.`)) {
                              deleteMutation.mutate(p.id);
                            }
                          }}
                        >
                          <Archive className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Page {meta.page} of {meta.totalPages} ({meta.total} products)</span>
            <div className="flex gap-1.5">
              <Button variant="outline" size="sm" disabled={!meta.hasPrevPage} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <Button variant="outline" size="sm" disabled={!meta.hasNextPage} onClick={() => setPage(page + 1)}>
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
