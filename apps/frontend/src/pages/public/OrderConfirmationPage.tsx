import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Home, Mail, MessageCircle, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, PublicOrderConfirmationDTO } from '@hike/shared-types';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, Spinner } from '@/components/ui/primitives';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const location = useLocation();
  const stateConfirmation = (location.state as { confirmation?: PublicOrderConfirmationDTO } | null)?.confirmation;
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const { data, isLoading, isError } = useQuery({
    queryKey: ['order-confirmation', orderNumber],
    enabled: Boolean(orderNumber) && !stateConfirmation,
    queryFn: async () => {
      const res = await api.get<ApiResponse<PublicOrderConfirmationDTO>>(`/orders/${orderNumber}`);
      return res.data.data;
    },
    initialData: stateConfirmation,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-32"><Spinner className="h-8 w-8" /></div>
    );
  }

  if (isError || !data) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="text-2xl font-bold">Order Not Found</h1>
        <p className="text-sm text-slate-500">We could not find an order matching {orderNumber}.</p>
        <Link to="/products"><Button>Back to Catalog</Button></Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <Card className="p-5 sm:p-8 text-center space-y-4 border-emerald-200 bg-emerald-50/30">
        <div className="mx-auto h-14 w-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-display font-bold text-slate-900">Order Placed Successfully!</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Thank you, <strong>{data.customerName}</strong>. Your order has been securely saved.
        </p>
        <div className="inline-block rounded-lg bg-white border border-emerald-200 px-5 py-2.5">
          <span className="text-xs uppercase tracking-wider text-slate-500 block">Order Number</span>
          <span className="text-xl font-mono font-bold text-brand-700">{data.orderNumber}</span>
        </div>

        {/* Auto-sent notice vs optional WhatsApp fallback */}
        {data.notificationStatus === 'SENT' ? (
          <p className="inline-flex items-center gap-1.5 text-sm text-emerald-700 font-semibold pt-2">
            <CheckCircle2 className="h-4 w-4" /> Our team has been notified automatically. We will contact you shortly!
          </p>
        ) : (
          <p className="text-xs text-slate-600 pt-1">
            Our team can see your order immediately in the system.
          </p>
        )}

        {data.whatsappUrl && data.notificationStatus !== 'SENT' && (
          <div className="pt-2 space-y-1.5">
            <a href={data.whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-block w-full sm:w-auto">
              <Button size="sm" variant="whatsapp" className="w-full sm:w-auto px-6">
                <MessageCircle className="h-4 w-4" /> Send on WhatsApp (Optional)
              </Button>
            </a>
          </div>
        )}

        {data.emailNotificationSent && (
          <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium pt-1">
            <Mail className="h-3.5 w-3.5" /> An email notification has also been dispatched to our team.
          </p>
        )}
      </Card>

      {/* Order Summary */}
      <Card className="p-6 space-y-4">
        <h2 className="font-display font-bold text-lg text-slate-900">Order Summary</h2>
        <div className="divide-y divide-slate-100">
          {data.items.map((item, idx) => (
            <div key={idx} className="py-3 flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-3 min-w-0">
                {item.imageUrl && (
                  <img src={item.imageUrl} alt={item.productName} className="h-11 w-11 rounded object-cover border shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{item.productName}</p>
                  <p className="text-xs text-slate-500">
                    SKU: {item.sku} · Qty: {item.quantity} × {formatCurrency(item.unitPrice, currency)}
                  </p>
                </div>
              </div>
              <span className="font-semibold text-slate-900 shrink-0">
                {formatCurrency(item.lineTotal, currency)}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatCurrency(data.subtotal, currency)}</span>
          </div>
          {data.shippingCharge > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Shipping</span>
              <span>{formatCurrency(data.shippingCharge, currency)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-lg text-slate-900 pt-2">
            <span>Total Amount</span>
            <span className="text-brand-700">{formatCurrency(data.grandTotal, currency)}</span>
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link to="/">
          <Button size="lg">
            <Home className="h-4 w-4" /> Go to Home
          </Button>
        </Link>
        <Link to="/products">
          <Button size="lg" variant="outline">
            Continue Browsing Catalog <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
