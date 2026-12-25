import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';

import { PublicLayout } from '@/components/layout/PublicLayout';
import { HomePage } from '@/pages/public/HomePage';
import { BrandsPage } from '@/pages/public/BrandsPage';
import { ProductsPage } from '@/pages/public/ProductsPage';
import { ProductDetailsPage } from '@/pages/public/ProductDetailsPage';
import { CartPage } from '@/pages/public/CartPage';
import { CheckoutPage } from '@/pages/public/CheckoutPage';
import { OrderConfirmationPage } from '@/pages/public/OrderConfirmationPage';

import {
  CustomerLoginPage,
  CustomerRegisterPage,
  CustomerForgotPasswordPage,
  CustomerResetPasswordPage,
} from '@/pages/customer/CustomerAuthPages';
import { CustomerAccountLayout } from '@/pages/customer/CustomerAccountLayout';
import {
  CustomerDashboardHome,
  CustomerOrdersPage,
  CustomerOrderDetailPage,
  CustomerAddressesPage,
  CustomerProfilePage,
  CustomerPasswordPage,
} from '@/pages/customer/CustomerAccountPages';

import { AdminLayout } from '@/components/layout/AdminLayout';
import {
  AdminLoginPage,
  AdminForgotPasswordPage,
  AdminResetPasswordPage,
} from '@/pages/admin/AdminAuthPages';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { AdminProductFormPage } from '@/pages/admin/AdminProductFormPage';
import { AdminCategoriesPage } from '@/pages/admin/AdminCategoriesPage';
import { AdminBrandsPage } from '@/pages/admin/AdminBrandsPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage } from '@/pages/admin/AdminOrderDetailPage';
import { AdminCustomersPage } from '@/pages/admin/AdminCustomersPage';
import { AdminMediaPage } from '@/pages/admin/AdminMediaPage';
import { AdminNotificationsPage } from '@/pages/admin/AdminNotificationsPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { AdminProfilePage } from '@/pages/admin/AdminProfilePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public Storefront */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/brands" element={<BrandsPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:slug" element={<ProductDetailsPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />

            {/* Customer Auth */}
            <Route path="/login" element={<CustomerLoginPage />} />
            <Route path="/register" element={<CustomerRegisterPage />} />
            <Route path="/forgot-password" element={<CustomerForgotPasswordPage />} />
            <Route path="/reset-password" element={<CustomerResetPasswordPage />} />

            {/* Protected Customer Account Dashboard */}
            <Route path="/account" element={<CustomerAccountLayout />}>
              <Route index element={<CustomerDashboardHome />} />
              <Route path="orders" element={<CustomerOrdersPage />} />
              <Route path="orders/:orderNumber" element={<CustomerOrderDetailPage />} />
              <Route path="addresses" element={<CustomerAddressesPage />} />
              <Route path="profile" element={<CustomerProfilePage />} />
              <Route path="password" element={<CustomerPasswordPage />} />
            </Route>
          </Route>

          {/* Admin Auth (no public signup) */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/forgot-password" element={<AdminForgotPasswordPage />} />
          <Route path="/admin/reset-password" element={<AdminResetPasswordPage />} />

          {/* Protected Admin Dashboard */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="products/new" element={<AdminProductFormPage />} />
            <Route path="products/:id/edit" element={<AdminProductFormPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="brands" element={<AdminBrandsPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="orders/:id" element={<AdminOrderDetailPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="media" element={<AdminMediaPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="profile" element={<AdminProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-right" toastOptions={{ style: { borderRadius: 0 } }} />
    </QueryClientProvider>
  );
}

export default App;
