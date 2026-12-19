import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Leaf, Lock, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  type LoginInput,
} from '@hike/shared-validation';
import { api, getApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, Input, Label, Spinner } from '@/components/ui/primitives';
import { z } from 'zod';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-12 w-12 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-sm">
            <Leaf className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-display font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        <Card className="p-6 sm:p-8 shadow-card">{children}</Card>
        <div className="text-center">
          <Link to="/" className="text-xs text-slate-500 hover:text-brand-600 inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginInput) => {
    setSubmitting(true);
    try {
      await api.post('/auth/login', values);
      await queryClient.invalidateQueries({ queryKey: ['auth-me'] });
      toast.success('Signed in to Admin Dashboard');
      navigate('/admin', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid email or password'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Admin Sign In" subtitle="Secure access to manage catalog, categories, and orders.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email Address</Label>
          <Input id="email" type="email" {...register('email')} placeholder="admin@example.com" autoComplete="email" />
          {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/admin/forgot-password" className="text-xs text-brand-600 hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            {...register('password')}
            placeholder="••••••••"
            autoComplete="current-password"
          />
          {errors.password && <p className="text-xs text-rose-600">{errors.password.message}</p>}
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={submitting}>
          {submitting ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <Lock className="h-4 w-4" />}
          {submitting ? 'Signing in...' : 'Sign In'}
        </Button>
      </form>
    </AuthShell>
  );
}

export function AdminForgotPasswordPage() {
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
      await api.post('/auth/forgot-password', values);
      setSent(true);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Reset Password" subtitle="Enter your admin email to receive a time-limited reset link.">
      {sent ? (
        <div className="text-center space-y-4">
          <p className="text-sm text-slate-600">
            If an account matches that email address, a password reset link has been sent. Check your inbox.
          </p>
          <Link to="/admin/login" className="inline-block">
            <Button variant="outline">Return to Sign In</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Admin Email</Label>
            <Input id="email" type="email" {...register('email')} placeholder="admin@example.com" />
            {errors.email && <p className="text-xs text-rose-600">{errors.email.message}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </Button>
          <div className="text-center pt-1">
            <Link to="/admin/login" className="text-xs text-slate-500 hover:text-brand-600">
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}

export function AdminResetPasswordPage() {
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
      await api.post('/auth/reset-password', values);
      toast.success('Password updated! Please sign in.');
      navigate('/admin/login');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Create New Password" subtitle="Choose a strong password for your admin account.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="token">Reset Token</Label>
          <Input id="token" {...register('token')} />
          {errors.token && <p className="text-xs text-rose-600">{errors.token.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="newPassword">New Password</Label>
          <Input id="newPassword" type="password" {...register('newPassword')} placeholder="Min 8 chars, upper, lower, number" />
          {errors.newPassword && <p className="text-xs text-rose-600">{errors.newPassword.message}</p>}
        </div>
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Updating...' : 'Reset Password'}
        </Button>
      </form>
    </AuthShell>
  );
}
