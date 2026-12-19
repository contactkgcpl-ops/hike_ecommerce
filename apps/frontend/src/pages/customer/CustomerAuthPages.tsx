import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ShoppingBag, ArrowLeft, LogIn, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  customerLoginSchema,
  customerRegisterSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  type CustomerLoginInput,
  type CustomerRegisterInput,
} from '@hike/shared-validation';
import type { ApiResponse, CustomerAccountDTO } from '@hike/shared-types';
import { api, getApiErrorMessage } from '@/lib/api';
import { CUSTOMER_QUERY_KEY, useExecutePendingAction } from '@/hooks/useCustomerAuth';
import { getSafeRedirectPath, usePendingActionStore } from '@/store/pendingAction.store';
import { Button } from '@/components/ui/button';
import { Card, Input, Label, Spinner } from '@/components/ui/primitives';

function CustomerAuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const pending = usePendingActionStore((s) => s.pendingAction);

  return (
    <div className="w-full px-[15px] lg:px-[85px] py-10 sm:py-16">
      <div className="max-w-lg mx-auto space-y-5">
        {pending && (pending.type === 'ADD_TO_CART' || pending.type === 'ORDER_NOW') && (
          <div className="border border-brand-200 bg-brand-50 p-3.5 flex items-center gap-3 text-sm text-brand-900">
            <ShoppingBag className="h-5 w-5 text-brand-700 shrink-0" />
            <div>
              <p className="font-semibold">
                Sign in to {pending.type === 'ORDER_NOW' ? 'order' : 'add'}: {pending.product.name}
              </p>
              <p className="text-xs text-brand-700">
                Quantity {pending.quantity} is saved — we&apos;ll continue right where you left off.
              </p>
            </div>
          </div>
        )}

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900">{title}</h1>
            <p className="text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </Card>

        <div className="text-center">
          <Link to="/products" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-700">
            <ArrowLeft className="h-4 w-4" /> Continue browsing products
          </Link>
        </div>
      </div>
    </div>
  );
}

export function CustomerLoginPage() {
  const [params] = useSearchParams();
  const redirectParam = getSafeRedirectPath(params.get('redirect'), '/account');
  const queryClient = useQueryClient();
  const executePending = useExecutePendingAction();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CustomerLoginInput>({ resolver: zodResolver(customerLoginSchema) });

  const onSubmit = async (values: CustomerLoginInput) => {
    setSubmitting(true);
    try {
      const { data } = await api.post<ApiResponse<{ customer: CustomerAccountDTO }>>('/customer/auth/login', values);
      queryClient.setQueryData(CUSTOMER_QUERY_KEY, data.data.customer);
      toast.success(`Welcome back, ${data.data.customer.fullName}!`);
      executePending(redirectParam);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid email or password'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CustomerAuthFrame
      title="Customer Sign In"
      subtitle="Access your cart, saved addresses, and order history."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email Address *</Label>
          <Input id="login-email" type="email" {...register('email')} placeholder="you@example.com" autoComplete="email" />
          {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password *</Label>
            <Link to="/forgot-password" className="text-xs text-brand-700 hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            {...register('password')}
            placeholder="••••••••"
            autoComplete="current-password"
          />
          {errors.password && <p className="text-xs text-rose-600">{errors.password.message}</p>}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <LogIn className="h-4 w-4" />}
          {submitting ? 'Signing in...' : 'Sign In'}
        </Button>
      </form>

      <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
        New customer?{' '}
        <Link
          to={`/register${params.get('redirect') ? `?redirect=${encodeURIComponent(redirectParam)}` : ''}`}
          className="font-semibold text-brand-700 hover:underline"
        >
          Create an account
        </Link>
      </div>
    </CustomerAuthFrame>
  );
}

export function CustomerRegisterPage() {
  const [params] = useSearchParams();
  const redirectParam = getSafeRedirectPath(params.get('redirect'), '/account');
  const queryClient = useQueryClient();
  const executePending = useExecutePendingAction();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CustomerRegisterInput>({ resolver: zodResolver(customerRegisterSchema) });

  const onSubmit = async (values: CustomerRegisterInput) => {
    setSubmitting(true);
    try {
      const { data } = await api.post<ApiResponse<{ customer: CustomerAccountDTO }>>('/customer/auth/register', values);
      queryClient.setQueryData(CUSTOMER_QUERY_KEY, data.data.customer);
      toast.success('Account created! Welcome aboard.');
      executePending(redirectParam);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CustomerAuthFrame
      title="Create Account"
      subtitle="Register once for faster WhatsApp & Email ordering."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="reg-name">Full Name *</Label>
          <Input id="reg-name" {...register('fullName')} placeholder="e.g. Aarav Patel" />
          {errors.fullName && <p className="text-xs text-rose-600">{errors.fullName.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-email">Email Address *</Label>
          <Input id="reg-email" type="email" {...register('email')} placeholder="you@example.com" />
          {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="reg-mobile">Mobile Number *</Label>
            <Input id="reg-mobile" {...register('mobile')} placeholder="9876543210" />
            {errors.mobile && <p className="text-xs text-rose-600">{errors.mobile.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-wa">WhatsApp Number (Optional)</Label>
            <Input id="reg-wa" {...register('whatsappNumber')} placeholder="Same as mobile if blank" />
            {errors.whatsappNumber && <p className="text-xs text-rose-600">{errors.whatsappNumber.message}</p>}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="reg-pw">Password *</Label>
            <Input id="reg-pw" type="password" {...register('password')} placeholder="Min 8 chars (A-z, 0-9)" />
            {errors.password && <p className="text-xs text-rose-600">{errors.password.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-cpw">Confirm Password *</Label>
            <Input id="reg-cpw" type="password" {...register('confirmPassword')} placeholder="Re-enter password" />
            {errors.confirmPassword && <p className="text-xs text-rose-600">{errors.confirmPassword.message}</p>}
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <UserPlus className="h-4 w-4" />}
          {submitting ? 'Creating Account...' : 'Create Account'}
        </Button>
      </form>

      <div className="pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link
          to={`/login${params.get('redirect') ? `?redirect=${encodeURIComponent(redirectParam)}` : ''}`}
          className="font-semibold text-brand-700 hover:underline"
        >
          Sign in
        </Link>
      </div>
    </CustomerAuthFrame>
  );
}

export function CustomerForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof forgotPasswordSchema>>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = async (values: z.infer<typeof forgotPasswordSchema>) => {
    setSubmitting(true);
    try {
      await api.post('/customer/auth/forgot-password', values);
      setSent(true);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CustomerAuthFrame title="Forgot Password" subtitle="We'll email you a secure link to reset your password.">
      {sent ? (
        <div className="space-y-4 text-sm text-slate-600">
          <p>If an account matches that email, a reset link has been sent. Please check your inbox.</p>
          <Link to="/login"><Button variant="outline">Back to Sign In</Button></Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fp-email">Email Address</Label>
            <Input id="fp-email" type="email" {...register('email')} placeholder="you@example.com" />
            {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </Button>
        </form>
      )}
    </CustomerAuthFrame>
  );
}

export function CustomerResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, newPassword: '' },
  });

  const onSubmit = async (values: z.infer<typeof resetPasswordSchema>) => {
    setSubmitting(true);
    try {
      await api.post('/customer/auth/reset-password', values);
      toast.success('Password updated! Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CustomerAuthFrame title="Reset Password" subtitle="Choose a strong new password for your account.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="rp-token">Reset Token</Label>
          <Input id="rp-token" {...register('token')} />
          {errors.token && <p className="text-xs text-rose-600">{errors.token.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rp-pw">New Password</Label>
          <Input id="rp-pw" type="password" {...register('newPassword')} placeholder="Min 8 chars, upper, lower & number" />
          {errors.newPassword && <p className="text-xs text-rose-600">{errors.newPassword.message}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? 'Updating...' : 'Update Password'}
        </Button>
      </form>
    </CustomerAuthFrame>
  );
}
