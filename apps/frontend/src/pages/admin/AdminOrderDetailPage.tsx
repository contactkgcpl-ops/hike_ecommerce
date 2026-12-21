import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Printer, MessageCircle, Save } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, OrderDTO, OrderStatus } from '@hike/shared-types';
import { formatCurrency, formatDateTime, ORDER_STATUS_LABELS, ORDER_STATUS_STYLES } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, Label, Select, Spinner, Textarea } from '@/components/ui/primitives';

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const [newStatus, setNewStatus] = useState<OrderStatus>('PENDING');
  const [statusNote, setStatusNote] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  const { data: order, isLoading } = useQuery({
    queryKey: ['admin-order', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<ApiResponse<OrderDTO>>(`/admin/orders/${id}`)).data.data,
  });

  useEffect(() => {
    if (order) {
      setNewStatus(order.status);
      setAdminNotes(order.adminNotes || '');
    }
  }, [order]);

  const statusMutation = useMutation({
    mutationFn: async (overrideStatus?: OrderStatus) =>
      api.patch(`/admin/orders/${id}/status`, { status: overrideStatus || newStatus, note: statusNote || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-order', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-stats'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-charts'] });
      setStatusNote('');
      toast.success('Order status updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const notesMutation = useMutation({
    mutationFn: async () => api.patch(`/admin/orders/${id}/notes`, { adminNotes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-order', id] });
      toast.success('Admin notes saved');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading || !order) {
    return <div className="flex justify-center py-24"><Spinner /></div>;
  }

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <Link to="/admin/orders">
            <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-display font-bold font-mono text-slate-900">{order.orderNumber}</h1>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ORDER_STATUS_STYLES[order.status] || ''}`}>
                {ORDER_STATUS_LABELS[order.status]}
              </span>
            </div>
            <p className="text-xs text-slate-500">Placed on {formatDateTime(order.createdAt)}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {order.whatsappUrl && (
            <a href={`https://wa.me/${order.shippingWhatsapp.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer">
              <Button variant="whatsapp" size="sm">
                <MessageCircle className="h-4 w-4" /> WhatsApp Customer
              </Button>
            </a>
          )}
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print Invoice
          </Button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block border-b pb-4 mb-4">
        <h2 className="text-2xl font-bold">{settings?.storeName || 'Hike Essentials'} — Order Receipt</h2>
        <p className="text-sm">Order: {order.orderNumber} | Date: {formatDateTime(order.createdAt)}</p>
      </div>

      {/* Order Status Stepper (Pending → Confirmed → Dispatched → Delivered) */}
      {order.status !== 'CANCELLED' && (
        <Card className="p-4 sm:p-5 no-print">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { key: 'PENDING', label: '1. Pending' },
                { key: 'CONFIRMED', label: '2. Confirmed' },
                { key: 'DISPATCHED', label: '3. Dispatched' },
                { key: 'COMPLETED', label: '4. Delivered' },
              ] as Array<{ key: OrderStatus; label: string }>
            ).map((step, idx) => {
              const rankMap: Record<OrderStatus, number> = {
                PENDING: 0,
                CONFIRMED: 1,
                PROCESSING: 1,
                READY_FOR_DISPATCH: 1,
                DISPATCHED: 2,
                COMPLETED: 3,
                CANCELLED: -1,
              };
              const currentRank = rankMap[order.status] ?? 0;
              const isDone = idx <= currentRank;
              const isCurrent = idx === currentRank;
              return (
                <button
                  key={step.key}
                  type="button"
                  disabled={statusMutation.isPending || isCurrent}
                  onClick={() => statusMutation.mutate(step.key)}
                  className={`px-3 py-2.5 text-xs font-semibold border transition-colors text-left sm:text-center disabled:cursor-default ${
                    isCurrent
                      ? 'bg-brand-800 text-white border-brand-800'
                      : isDone
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-brand-400'
                  }`}
                >
                  {step.label}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Items Snapshot */}
          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b bg-slate-50 font-semibold text-sm text-slate-900">
              Order Items (Historical Snapshot)
            </div>
            <table className="w-full text-sm">
              <thead className="border-b text-xs text-slate-500 uppercase bg-slate-50/50">
                <tr>
                  <th className="px-6 py-2.5 text-left">Product</th>
                  <th className="px-4 py-2.5 text-center">Qty</th>
                  <th className="px-4 py-2.5 text-right">Unit Price</th>
                  <th className="px-6 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-6 py-3">
                      <p className="font-medium text-slate-900">{item.productNameSnapshot}</p>
                      <p className="text-xs font-mono text-slate-400">SKU: {item.skuSnapshot}</p>
                    </td>
                    <td className="px-4 py-3 text-center font-medium">{item.quantity}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(item.unitPriceSnapshot, currency)}</td>
                    <td className="px-6 py-3 text-right font-semibold text-slate-900">{formatCurrency(item.lineTotal, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-6 border-t bg-slate-50/50 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span><span>{formatCurrency(order.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span><span>{formatCurrency(order.shippingCharge, currency)}</span>
              </div>
              <div className="flex justify-between font-bold text-lg text-slate-900 pt-2 border-t">
                <span>Grand Total</span><span className="text-brand-700">{formatCurrency(order.grandTotal, currency)}</span>
              </div>
            </div>
          </Card>

          {/* Status History */}
          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-slate-900">Order Status Timeline</h2>
            <div className="space-y-3 border-l-2 border-slate-200 pl-4">
              {order.statusHistory?.map((h) => (
                <div key={h.id} className="relative">
                  <div className="w-2.5 h-2.5 rounded-full bg-brand-600 absolute -left-[22px] top-1.5" />
                  <p className="text-sm font-semibold text-slate-900">
                    {ORDER_STATUS_LABELS[h.toStatus] || h.toStatus}
                  </p>
                  {h.note && <p className="text-xs text-slate-600">{h.note}</p>}
                  <p className="text-[11px] text-slate-400">
                    {formatDateTime(h.createdAt)} {h.changedBy ? `· by ${h.changedBy.name}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Customer Details */}
          <Card className="p-6 space-y-3 text-sm">
            <h2 className="font-semibold text-slate-900">Customer Details</h2>
            <div>
              <p className="font-semibold text-slate-900">{order.shippingFullName}</p>
              {order.shippingCompany && <p className="text-xs text-slate-500">{order.shippingCompany}</p>}
            </div>
            <p className="text-slate-600">Mobile: <span className="font-medium text-slate-900">{order.shippingMobile}</span></p>
            <p className="text-slate-600">WhatsApp: <span className="font-medium text-slate-900">{order.shippingWhatsapp}</span></p>
            {order.shippingEmail && <p className="text-slate-600">Email: {order.shippingEmail}</p>}
            <div className="pt-2 border-t text-slate-600 leading-relaxed">
              {order.shippingAddress}<br />
              {order.shippingCity}, {order.shippingState} – {order.shippingPincode}
            </div>
            {order.customerNotes && (
              <div className="pt-2 border-t">
                <p className="text-xs font-semibold text-slate-500 uppercase">Customer Notes</p>
                <p className="text-slate-700 mt-1">{order.customerNotes}</p>
              </div>
            )}
          </Card>

          {/* Update Status */}
          <Card className="p-6 space-y-3 no-print">
            <h2 className="font-semibold text-slate-900">Update Order Status</h2>
            <div className="space-y-1.5">
              <Label>New Status</Label>
              <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value as OrderStatus)}>
                {Object.entries(ORDER_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status Note (Optional)</Label>
              <Textarea rows={2} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="e.g. Dispatched via DTDC..." />
            </div>
            <Button className="w-full" onClick={() => statusMutation.mutate(newStatus)} disabled={statusMutation.isPending}>
              {statusMutation.isPending ? 'Updating...' : 'Update Status'}
            </Button>
          </Card>

          {/* Admin Notes */}
          <Card className="p-6 space-y-3 no-print">
            <h2 className="font-semibold text-slate-900">Internal Admin Notes</h2>
            <Textarea rows={3} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Private notes for your team..." />
            <Button variant="outline" className="w-full" onClick={() => notesMutation.mutate()} disabled={notesMutation.isPending}>
              <Save className="h-4 w-4" /> Save Notes
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
