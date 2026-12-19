import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  MapPin,
  User,
  Lock,
  ShoppingBag,
  LogOut,
} from 'lucide-react';
import { useCustomer, useCustomerLogout } from '@/hooks/useCustomerAuth';
import { Card, Spinner } from '@/components/ui/primitives';

const LINKS = [
  { to: '/account', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/account/orders', label: 'My Orders', icon: Package },
  { to: '/account/addresses', label: 'Saved Addresses', icon: MapPin },
  { to: '/account/profile', label: 'Profile', icon: User },
  { to: '/account/password', label: 'Change Password', icon: Lock },
  { to: '/cart', label: 'My Cart', icon: ShoppingBag },
];

export function CustomerAccountLayout() {
  const { data: customer, isLoading, isError } = useCustomer();
  const logout = useCustomerLogout();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex justify-center py-28">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (isError || !customer) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  return (
    <div className="w-full px-[15px] lg:px-[85px] py-8 sm:py-10">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <Card className="lg:col-span-3 p-4 space-y-4">
          <div className="pb-4 border-b border-slate-100">
            <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Customer Account</p>
            <p className="font-display font-bold text-lg text-slate-900 mt-1 truncate">{customer.fullName}</p>
            <p className="text-xs text-slate-500 truncate">{customer.email}</p>
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
            {LINKS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Logout</span>
            </button>
          </nav>
        </Card>

        {/* Main Content */}
        <div className="lg:col-span-9 min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
