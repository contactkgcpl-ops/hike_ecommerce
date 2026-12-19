import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, OrderDTO } from '@hike/shared-types';
import { formatCurrency, formatDateTime, ORDER_STATUS_LABELS, ORDER_STATUS_STYLES } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Select, Spinner } from '@/components/ui/primitives';

export function AdminOrdersPage() {
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const qs = new URLSearchParams({ page: String(page), limit: '20' });
  if (search) qs.set('search', search);
  if (status) qs.set('status', status);
  if (dateFrom) qs.set('dateFrom', dateFrom);
  if (dateTo) qs.set('dateTo', dateTo);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', search, status, dateFrom, dateTo, page],
    queryFn: async () => (await api.get<ApiResponse<OrderDTO[]>>(`/admin/orders?${qs.toString()}`)).data,
  });

  const handleExport = () => {
    const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const exportQs = new URLSearchParams();
    if (search) exportQs.set('search', search);
    if (status) exportQs.set('status', status);
    if (dateFrom) exportQs.set('dateFrom', dateFrom);
    if (dateTo) exportQs.set('dateTo', dateTo);
    window.open(`${base}/admin/orders/export?${exportQs.toString()}`, '_blank');
  };

  const orders = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Orders</h1>
          <p className="text-sm text-slate-500">Track customer orders, statuses, and notifications.</p>
        </div>
        <Button variant="outline" onClick={handleExport}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      <Card className="p-4 grid sm:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Order # or customer..."
            className="pl-9"
          />
        </div>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </Select>
        <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
        <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">No orders match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-center">Order Status</th>
                  <th className="px-4 py-3 text-center">Notification</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-brand-700">{order.orderNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{order.shippingFullName}</p>
                      <p className="text-xs text-slate-500">{order.shippingMobile}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{formatDateTime(order.createdAt)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(order.grandTotal, currency)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ORDER_STATUS_STYLES[order.status] || ''}`}>
                        {ORDER_STATUS_LABELS[order.status] || order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="outline" className="text-[11px]">{order.notificationStatus}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/admin/orders/${order.id}`}>
                        <Button variant="ghost" size="sm"><Eye className="h-4 w-4" /> View</Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Page {meta.page} of {meta.totalPages} ({meta.total} orders)</span>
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
