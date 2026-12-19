import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ShieldCheck, ArrowLeft, MapPin } from 'lucide-react';
import { createOrderSchema, type CreateOrderInput } from '@hike/shared-validation';
import type { ApiResponse, CustomerAddressDTO, PublicOrderConfirmationDTO } from '@hike/shared-types';
import { api, getApiErrorMessage } from '@/lib/api';
import { useCartStore } from '@/store/cart.store';
import { usePublicSettings } from '@/hooks/useQueries';
import { CUSTOMER_QUERY_KEY, useCustomer } from '@/hooks/useCustomerAuth';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, Input, Label, Spinner, Textarea } from '@/components/ui/primitives';

export function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { items, getSubtotal, clearCart } = useCartStore();
  const { data: settings } = usePublicSettings();
  const { data: customer } = useCustomer();
  const currency = settings?.currencySymbol || '₹';

  const subtotal = getSubtotal();
  const shippingCharge =
    subtotal > 0 &&
    (settings?.shippingCharge ?? 0) > 0 &&
    ((settings?.freeShippingThreshold ?? 0) <= 0 || subtotal < (settings?.freeShippingThreshold ?? 0))
      ? settings!.shippingCharge
      : 0;
  const grandTotal = subtotal + shippingCharge;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateOrderInput>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: {
      fullName: '',
      mobile: '',
      whatsappNumber: '',
      email: '',
      companyName: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      customerNotes: '',
      termsAccepted: true as const,
      items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    },
  });

  const mobileValue = watch('mobile');

  // Keep whatsappNumber synced automatically with mobile (no extra input needed)
  useEffect(() => {
    setValue('whatsappNumber', mobileValue || '');
  }, [mobileValue, setValue]);

  // Auto-prefill saved customer profile & default address
  useEffect(() => {
    if (!customer) return;
    setValue('fullName', customer.fullName);
    setValue('mobile', customer.mobile);
    setValue('whatsappNumber', customer.whatsappNumber || customer.mobile);
    setValue('email', customer.email);
    const defaultAddr = customer.addresses.find((a) => a.isDefault) || customer.addresses[0];
    if (defaultAddr) {
      setValue('address', defaultAddr.addressLine);
      setValue('city', defaultAddr.city);
      setValue('state', defaultAddr.state);
      setValue('pincode', defaultAddr.pincode);
    }
  }, [customer, setValue]);

  const selectSavedAddress = (addr: CustomerAddressDTO) => {
    setValue('address', addr.addressLine, { shouldValidate: true });
    setValue('city', addr.city, { shouldValidate: true });
    setValue('state', addr.state, { shouldValidate: true });
    setValue('pincode', addr.pincode, { shouldValidate: true });
    toast.success('Address selected');
  };

  const mutation = useMutation({
    mutationFn: async (values: CreateOrderInput) => {
      const payload: CreateOrderInput = {
        ...values,
        whatsappNumber: values.whatsappNumber || values.mobile,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      };
      const { data } = await api.post<ApiResponse<PublicOrderConfirmationDTO>>('/orders', payload);
      return data.data;
    },
    onSuccess: (confirmation) => {
      clearCart();
      queryClient.invalidateQueries({ queryKey: ['customer-orders'] });
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEY });
      toast.success(`Order ${confirmation.orderNumber} placed successfully!`);
      navigate(`/order-confirmation/${encodeURIComponent(confirmation.orderNumber)}`, {
        state: { confirmation },
      });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="text-2xl font-display font-bold">Your cart is empty</h1>
        <p className="text-sm text-slate-500">Add products before proceeding to checkout.</p>
        <Link to="/products"><Button>Browse Catalog</Button></Link>
      </div>
    );
  }

  return (
    <div className="w-full px-[15px] lg:px-[85px] py-10">
      <Link to="/cart" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600 mb-6">
        <ArrowLeft className="h-4 w-4" /> Back to Cart
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-slate-900">Checkout</h1>
        <p className="text-sm text-slate-500 mt-1">
          {customer ? (
            <>Signed in as <strong className="text-slate-800">{customer.fullName}</strong>. </>
          ) : (
            <>Guest checkout — or <Link to="/login?redirect=/checkout" className="text-brand-700 font-semibold hover:underline">sign in</Link> to use saved addresses. </>
          )}
          No online payment required — confirm via WhatsApp or Email.
        </p>
      </div>

      {customer && customer.addresses.length > 0 && (
        <div className="mb-6 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-brand-700" /> Use a Saved Address
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {customer.addresses.map((addr) => (
              <button
                key={addr.id}
                type="button"
                onClick={() => selectSavedAddress(addr)}
                className="text-left border border-slate-200 hover:border-brand-600 bg-white p-3.5 text-xs transition-colors"
              >
                {addr.isDefault && <span className="text-[10px] font-bold uppercase text-brand-700 block mb-1">Default</span>}
                <p className="font-semibold text-slate-900 line-clamp-1">{addr.addressLine}</p>
                <p className="text-slate-500 mt-0.5">{addr.city}, {addr.state} – {addr.pincode}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit((data) => mutation.mutate(data))} className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Card className="p-4 sm:p-8 space-y-6">
            <h2 className="font-display font-bold text-lg text-slate-900">Customer & Delivery Details</h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input id="fullName" {...register('fullName')} placeholder="e.g. John Doe" />
                {errors.fullName && <p className="text-xs text-rose-600">{errors.fullName.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mobile">Mobile Number *</Label>
                <Input id="mobile" {...register('mobile')} placeholder="e.g. 9876543210" />
                {errors.mobile && <p className="text-xs text-rose-600">{errors.mobile.message}</p>}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" type="email" {...register('email')} placeholder="you@example.com" />
                {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="address">Delivery Address *</Label>
                <Textarea id="address" {...register('address')} placeholder="Street, building, landmark" rows={3} />
                {errors.address && <p className="text-xs text-rose-600">{errors.address.message}</p>}
              </div>

              <div className="grid sm:grid-cols-3 gap-4 sm:col-span-2">
                <div className="space-y-1.5">
                  <Label htmlFor="city">City *</Label>
                  <Input id="city" {...register('city')} placeholder="Ahmedabad" />
                  {errors.city && <p className="text-xs text-rose-600">{errors.city.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="state">State *</Label>
                  <Input id="state" {...register('state')} placeholder="Gujarat" />
                  {errors.state && <p className="text-xs text-rose-600">{errors.state.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pincode">Pincode *</Label>
                  <Input id="pincode" {...register('pincode')} placeholder="380001" />
                  {errors.pincode && <p className="text-xs text-rose-600">{errors.pincode.message}</p>}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="flex items-start gap-2.5 cursor-pointer text-sm text-slate-600">
                <input
                  type="checkbox"
                  {...register('termsAccepted')}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span>
                  I accept the Terms and Conditions and understand that my order will be confirmed manually via WhatsApp or Email before dispatch.
                </span>
              </label>
              {errors.termsAccepted && <p className="text-xs text-rose-600 mt-1">{errors.termsAccepted.message}</p>}
            </div>
          </Card>
        </div>

        {/* Summary */}
        <div>
          <Card className="p-6 space-y-5 sticky top-24">
            <h2 className="font-display font-bold text-lg text-slate-900">Your Order</h2>
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.productId} className="py-2.5 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.quantity} × {formatCurrency(item.unitPrice, currency)}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900 shrink-0">
                    {formatCurrency(item.unitPrice * item.quantity, currency)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm border-t border-slate-100 pt-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span>{shippingCharge === 0 ? 'Free / Confirm on WhatsApp' : formatCurrency(shippingCharge, currency)}</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
                <span className="font-semibold text-slate-900">Order Total</span>
                <span className="text-2xl font-bold text-brand-700">{formatCurrency(grandTotal, currency)}</span>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <>
                  <Spinner className="h-4 w-4 border-white/40 border-t-white" /> Placing Order...
                </>
              ) : (
                'Place Order Now'
              )}
            </Button>

            <div className="flex items-center gap-2 text-xs text-slate-500 justify-center">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Prices are verified securely on our server.
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}
