import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search, Eye, X } from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, CustomerDTO } from '@hike/shared-types';
import { formatCurrency, formatDate, ORDER_STATUS_LABELS } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Spinner } from '@/components/ui/primitives';

export function AdminCustomersPage() {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const { data, isLoading } = useQuery({
    queryKey: ['admin-customers', search],
    queryFn: async () => {
      const qs = new URLSearchParams({ limit: '50' });
      if (search) qs.set('search', search);
      return (await api.get<ApiResponse<CustomerDTO[]>>(`/admin/customers?${qs.toString()}`)).data;
    },
  });

  const { data: detail } = useQuery({
    queryKey: ['admin-customer', selectedId],
    enabled: Boolean(selectedId),
    queryFn: async () => (await api.get<ApiResponse<CustomerDTO>>(`/admin/customers/${selectedId}`)).data.data,
  });

  const handleExport = () => {
    const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    window.open(`${base}/admin/customers/export?search=${encodeURIComponent(search)}`, '_blank');
  };

  const customers = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Customers</h1>
          <p className="text-sm text-slate-500">Auto-created from guest checkouts with full order history.</p>
        </div>
        <Button variant="outline" onClick={handleExport}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, mobile, email, or company..."
            className="pl-9"
          />
        </div>
      </Card>

      <div className={`grid gap-6 ${selectedId ? 'lg:grid-cols-3' : 'grid-cols-1'}`}>
        <Card className={`overflow-hidden ${selectedId ? 'lg:col-span-2' : ''}`}>
          {isLoading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : customers.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">No customers yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Mobile / WhatsApp</th>
                    <th className="px-4 py-3 text-center">Orders</th>
                    <th className="px-4 py-3 text-right">Total Value</th>
                    <th className="px-4 py-3 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{c.fullName}</p>
                        <p className="text-xs text-slate-500">{c.companyName || c.email || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{c.mobile}</p>
                        <p className="text-xs text-slate-400">WA: {c.whatsappNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-center font-medium">{c.totalOrders}</td>
                      <td className="px-4 py-3 text-right font-semibold text-brand-700">
                        {formatCurrency(c.totalOrderValue, currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedId(c.id)}>
                          <Eye className="h-4 w-4" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {selectedId && detail && (
          <Card className="p-5 space-y-4 h-fit">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">{detail.fullName}</h2>
                <p className="text-xs text-slate-500">{detail.mobile}</p>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 space-y-1 border-b pb-3">
              {detail.email && <p>Email: {detail.email}</p>}
              {detail.companyName && <p>Company: {detail.companyName}</p>}
              <p>Joined: {formatDate(detail.createdAt)}</p>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500">Order History</h3>
              {detail.orders?.length ? (
                <div className="space-y-2">
                  {detail.orders.map((o) => (
                    <div key={o.id} className="rounded-lg border p-2.5 text-xs flex items-center justify-between">
                      <div>
                        <p className="font-mono font-semibold text-brand-700">{o.orderNumber}</p>
                        <p className="text-slate-400">{formatDate(o.createdAt)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{formatCurrency(o.grandTotal, currency)}</p>
                        <Badge variant="outline" className="text-[10px] mt-0.5">{ORDER_STATUS_LABELS[o.status]}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No orders yet.</p>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
