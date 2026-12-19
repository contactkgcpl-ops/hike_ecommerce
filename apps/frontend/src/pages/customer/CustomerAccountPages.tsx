import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import { CUSTOMER_QUERY_KEY, useCustomer } from '@/hooks/useCustomerAuth';
import { usePublicSettings } from '@/hooks/useQueries';
import { useCartStore } from '@/store/cart.store';
import type {
  ApiResponse,
  CustomerAddressDTO,
  CustomerOrderDetailDTO,
  CustomerOrderSummaryDTO,
} from '@hike/shared-types';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Label, Spinner, Textarea } from '@/components/ui/primitives';

export function CustomerDashboardHome() {
  const { data: customer } = useCustomer();
  const { data: settings } = usePublicSettings();
  const cartCount = useCartStore((s) => s.items.length);
  const currency = settings?.currencySymbol || '₹';

  const { data: orders = [] } = useQuery({
    queryKey: ['customer-orders'],
    queryFn: async () => (await api.get<ApiResponse<CustomerOrderSummaryDTO[]>>('/customer/orders')).data.data,
  });

  return (
    <div className="space-y-6">
      <Card className="p-6 bg-brand-700 text-white border-brand-700">
        <h1 className="text-2xl sm:text-3xl font-display font-bold">
          Welcome back, {customer?.fullName}!
        </h1>
        <p className="text-brand-100 text-sm mt-1">
          Manage your orders, saved addresses, and account details in one place.
        </p>
      </Card>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase text-slate-500 font-semibold">Total Orders</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{customer?.totalOrders ?? orders.length}</p>
          </div>
          <Package className="h-7 w-7 text-brand-700" />
        </Card>
        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase text-slate-500 font-semibold">Saved Addresses</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{customer?.addresses.length ?? 0}</p>
          </div>
          <MapPin className="h-7 w-7 text-brand-700" />
        </Card>
        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase text-slate-500 font-semibold">Items in Cart</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{cartCount}</p>
          </div>
          <ShoppingBag className="h-7 w-7 text-brand-700" />
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-slate-900">Recent Orders</h2>
          <Link to="/account/orders" className="text-sm font-medium text-brand-700 hover:underline flex items-center gap-1">
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-500">You haven&apos;t placed any orders yet.</p>
            <Link to="/products"><Button>Browse Catalog</Button></Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Order #</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.slice(0, 5).map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono font-semibold text-brand-700">{o.orderNumber}</td>
                    <td className="px-5 py-3 text-slate-600">{formatDate(o.createdAt)}</td>
                    <td className="px-5 py-3 text-right font-semibold">{formatCurrency(o.grandTotal, currency)}</td>
                    <td className="px-5 py-3 text-center">
                      <span className={`inline-flex border px-2.5 py-0.5 text-xs font-medium ${ORDER_STATUS_STYLES[o.status] || ''}`}>
                        {ORDER_STATUS_LABELS[o.status] || o.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link to={`/account/orders/${o.orderNumber}`} className="text-brand-700 font-medium hover:underline">
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function CustomerOrdersPage() {
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['customer-orders'],
    queryFn: async () => (await api.get<ApiResponse<CustomerOrderSummaryDTO[]>>('/customer/orders')).data.data,
  });

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b">
        <h1 className="text-xl font-display font-bold text-slate-900">My Order History</h1>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : orders.length === 0 ? (
        <div className="p-12 text-center space-y-3">
          <p className="text-sm text-slate-500">No orders placed yet.</p>
          <Link to="/products"><Button>Start Shopping</Button></Link>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Order #</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3 text-center">Items</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-center">Status</th>
                <th className="px-5 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-mono font-semibold text-brand-700">{o.orderNumber}</td>
                  <td className="px-5 py-3 text-slate-600">{formatDate(o.createdAt)}</td>
                  <td className="px-5 py-3 text-center">{o.itemCount}</td>
                  <td className="px-5 py-3 text-right font-semibold">{formatCurrency(o.grandTotal, currency)}</td>
                  <td className="px-5 py-3 text-center">
                    <span className={`inline-flex border px-2.5 py-0.5 text-xs font-medium ${ORDER_STATUS_STYLES[o.status] || ''}`}>
                      {ORDER_STATUS_LABELS[o.status] || o.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link to={`/account/orders/${o.orderNumber}`} className="text-brand-700 font-medium hover:underline">
                      View Order
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function CustomerOrderDetailPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const { data: order, isLoading } = useQuery({
    queryKey: ['customer-order', orderNumber],
    enabled: Boolean(orderNumber),
    queryFn: async () =>
      (await api.get<ApiResponse<CustomerOrderDetailDTO>>(`/customer/orders/${orderNumber}`)).data.data,
  });

  if (isLoading || !order) {
    return <div className="flex justify-center py-20"><Spinner /></div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/account/orders">
            <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <h1 className="text-xl font-display font-bold font-mono text-slate-900">{order.orderNumber}</h1>
            <p className="text-xs text-slate-500">Placed {formatDateTime(order.createdAt)}</p>
          </div>
        </div>
        <a href={order.whatsappUrl} target="_blank" rel="noopener noreferrer">
          <Button variant="whatsapp" size="sm">
            <MessageCircle className="h-4 w-4" /> Send on WhatsApp
          </Button>
        </a>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        <Card className="md:col-span-2 overflow-hidden">
          <div className="px-5 py-3 border-b bg-slate-50 font-semibold text-sm">Order Items</div>
          <div className="divide-y divide-slate-100">
            {order.items.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  {item.imageUrlSnapshot && (
                    <img src={item.imageUrlSnapshot} alt={item.productNameSnapshot} className="h-12 w-12 object-cover border shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{item.productNameSnapshot}</p>
                    <p className="text-xs text-slate-500">SKU: {item.skuSnapshot} · Qty: {item.quantity} × {formatCurrency(item.unitPriceSnapshot, currency)}</p>
                  </div>
                </div>
                <span className="font-bold shrink-0">{formatCurrency(item.lineTotal, currency)}</span>
              </div>
            ))}
          </div>
          <div className="p-4 border-t bg-slate-50 space-y-1 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal, currency)}</span></div>
            <div className="flex justify-between"><span>Shipping</span><span>{formatCurrency(order.shippingCharge, currency)}</span></div>
            <div className="flex justify-between font-bold text-lg pt-2 border-t">
              <span>Grand Total</span><span className="text-brand-700">{formatCurrency(order.grandTotal, currency)}</span>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5 space-y-2 text-sm">
            <p className="font-semibold text-slate-900">Status</p>
            <span className={`inline-flex border px-3 py-1 text-xs font-semibold ${ORDER_STATUS_STYLES[order.status] || ''}`}>
              {ORDER_STATUS_LABELS[order.status] || order.status}
            </span>
            <p className="font-semibold text-slate-900 pt-3">Delivery Address</p>
            <p className="text-slate-600 leading-relaxed">
              {order.shippingFullName}<br />
              {order.shippingAddress}<br />
              {order.shippingCity}, {order.shippingState} – {order.shippingPincode}<br />
              {order.shippingMobile}
            </p>
          </Card>

          <Card className="p-5 space-y-3">
            <p className="font-semibold text-sm text-slate-900">Order Timeline</p>
            <div className="space-y-2 border-l-2 border-slate-200 pl-3">
              {order.statusHistory?.map((h) => (
                <div key={h.id} className="text-xs">
                  <p className="font-semibold text-slate-900">{ORDER_STATUS_LABELS[h.toStatus]}</p>
                  {h.note && <p className="text-slate-600">{h.note}</p>}
                  <p className="text-slate-400">{formatDateTime(h.createdAt)}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function CustomerAddressesPage() {
  const queryClient = useQueryClient();
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [isDefault, setIsDefault] = useState(true);

  const { data: addresses = [], isLoading } = useQuery({
    queryKey: ['customer-addresses'],
    queryFn: async () => (await api.get<ApiResponse<CustomerAddressDTO[]>>('/customer/addresses')).data.data,
  });

  const addMutation = useMutation({
    mutationFn: async () => api.post('/customer/addresses', { addressLine, city, state, pincode, isDefault }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-addresses'] });
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEY });
      setAddressLine('');
      setCity('');
      setState('');
      setPincode('');
      toast.success('Address saved');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/customer/addresses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-addresses'] });
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEY });
      toast.success('Address removed');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-4">
        <h1 className="text-xl font-display font-bold text-slate-900">Saved Addresses</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMutation.mutate();
          }}
          className="grid sm:grid-cols-2 gap-4"
        >
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Full Delivery Address *</Label>
            <Textarea required rows={2} value={addressLine} onChange={(e) => setAddressLine(e.target.value)} placeholder="Street, building, landmark" />
          </div>
          <div className="space-y-1.5">
            <Label>City *</Label>
            <Input required value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>State *</Label>
            <Input required value={state} onChange={(e) => setState(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Pincode *</Label>
            <Input required value={pincode} onChange={(e) => setPincode(e.target.value)} />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer pb-2">
              <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
              Set as default address
            </label>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={addMutation.isPending}>
              <Plus className="h-4 w-4" /> {addMutation.isPending ? 'Saving...' : 'Save Address'}
            </Button>
          </div>
        </form>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {addresses.map((a) => (
            <Card key={a.id} className="p-4 flex items-start justify-between gap-3">
              <div className="text-sm text-slate-700 space-y-1">
                {a.isDefault && <Badge variant="secondary" className="mb-1">Default</Badge>}
                <p className="font-medium text-slate-900">{a.addressLine}</p>
                <p className="text-slate-500">{a.city}, {a.state} – {a.pincode}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(a.id)}>
                <Trash2 className="h-4 w-4 text-rose-500" />
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function CustomerProfilePage() {
  const { data: customer } = useCustomer();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [companyName, setCompanyName] = useState('');

  useEffect(() => {
    if (customer) {
      setFullName(customer.fullName);
      setMobile(customer.mobile);
      setWhatsappNumber(customer.whatsappNumber);
      setCompanyName(customer.companyName || '');
    }
  }, [customer]);

  const mutation = useMutation({
    mutationFn: async () =>
      api.put('/customer/profile', {
        fullName,
        mobile,
        whatsappNumber,
        companyName: companyName || null,
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(CUSTOMER_QUERY_KEY, res.data.data.customer);
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <Card className="p-6 space-y-5">
      <h1 className="text-xl font-display font-bold text-slate-900">Profile Details</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="grid sm:grid-cols-2 gap-4"
      >
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Email Address</Label>
          <Input disabled value={customer?.email || ''} className="bg-slate-50" />
        </div>
        <div className="space-y-1.5">
          <Label>Full Name *</Label>
          <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Company Name (Optional)</Label>
          <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Mobile Number *</Label>
          <Input required value={mobile} onChange={(e) => setMobile(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>WhatsApp Number *</Label>
          <Input required value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function CustomerPasswordPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const mutation = useMutation({
    mutationFn: async () => api.post('/customer/change-password', { currentPassword, newPassword }),
    onSuccess: () => {
      queryClient.setQueryData(CUSTOMER_QUERY_KEY, null);
      toast.success('Password updated. Please sign in again.');
      navigate('/login');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <Card className="p-6 space-y-5 max-w-xl">
      <h1 className="text-xl font-display font-bold text-slate-900">Change Password</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="space-y-1.5">
          <Label>Current Password *</Label>
          <Input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>New Password *</Label>
          <Input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min 8 chars with uppercase, lowercase & number"
          />
        </div>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Updating...' : 'Update Password'}
        </Button>
      </form>
    </Card>
  );
}
