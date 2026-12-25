import React, { useState, useRef, useEffect } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  Phone,
  Mail,
  MapPin,
  Leaf,
  MessageCircle,
  ChevronDown,
  LayoutGrid,
  User,
  Package,
  LogOut,
  LogIn,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/store/cart.store';
import { usePublicSettings } from '@/hooks/useQueries';
import { useCustomer, useCustomerLogout, useSyncCartWithAccount } from '@/hooks/useCustomerAuth';
import type { ApiResponse, CategoryDTO } from '@hike/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/primitives';

export function PublicLayout() {
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const catRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const cartCount = useCartStore((s) => s.items.length);
  const { data: settings } = usePublicSettings();
  const { data: customer } = useCustomer();
  const logout = useCustomerLogout();
  useSyncCartWithAccount();

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get<ApiResponse<CategoryDTO[]>>('/categories')).data.data,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(e.target as Node)) setCatMenuOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
    setMobileMenuOpen(false);
  };

  const whatsappHref = `https://wa.me/${(settings?.whatsappNumber || '919023979663').replace(/[^0-9]/g, '')}`;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Compact top bar */}
      <div className="bg-brand-800 text-brand-50 text-[13px] py-1.5 hidden sm:block">
        <div className="w-full px-[15px] lg:px-[85px] flex items-center justify-between gap-4">
          <span className="truncate">Direct catalog ordering — confirm effortlessly via WhatsApp or Email.</span>
          <div className="flex items-center gap-4 shrink-0">
            {settings?.contactPhone && (
              <a href={`tel:${settings.contactPhone}`} className="flex items-center gap-1 hover:text-white">
                <Phone className="h-3.5 w-3.5" /> {settings.contactPhone}
              </a>
            )}
            {settings?.contactEmail && (
              <a href={`mailto:${settings.contactEmail}`} className="flex items-center gap-1 hover:text-white">
                <Mail className="h-3.5 w-3.5" /> {settings.contactEmail}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main sticky compact header */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
        <div className="w-full px-[15px] lg:px-[85px] h-[76px] sm:h-[84px] flex items-center justify-between gap-3 lg:gap-5">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0 min-w-0">
            {settings?.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.storeName || 'Logo'}
                className="h-[58px] sm:h-[68px] w-auto object-contain"
              />
            ) : (
              <>
                <div className="h-9 w-9 bg-brand-700 text-white flex items-center justify-center shrink-0">
                  <Leaf className="h-5 w-5" />
                </div>
                <span className="font-display font-bold text-lg text-slate-900 tracking-tight truncate max-w-[150px] sm:max-w-none">
                  {settings?.storeName || 'Hike Essentials'}
                </span>
              </>
            )}
          </Link>

          {/* Search bar (center, prominent like thedesifood) */}
          <form onSubmit={handleSearch} className="hidden md:flex items-center relative flex-1 max-w-2xl">
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products, spices, oils or SKU..."
              className="pl-4 pr-12 h-11 bg-slate-50 border-slate-300 focus:bg-white rounded-none text-[15px]"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-0 top-0 h-11 w-11 bg-brand-700 hover:bg-brand-800 text-white flex items-center justify-center transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {/* Compact Right Actions: Categories, Account, WhatsApp, My Cart */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Categories Dropdown */}
            <div className="relative hidden lg:block" ref={catRef}>
              <button
                type="button"
                onClick={() => setCatMenuOpen((v) => !v)}
                className="h-10 px-3 border border-slate-200 hover:border-brand-400 hover:bg-slate-50 text-slate-800 flex items-center gap-1.5 text-[14px] font-medium transition-colors"
              >
                <LayoutGrid className="h-4 w-4 text-brand-700" />
                Categories
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              </button>

              {catMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 bg-white border border-slate-200 shadow-card z-50">
                  <Link
                    to="/products"
                    onClick={() => setCatMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm font-semibold text-brand-700 bg-brand-50/60 border-b border-slate-100 hover:bg-brand-50"
                  >
                    All Products
                  </Link>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-50">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/products?category=${encodeURIComponent(cat.slug)}`}
                        onClick={() => setCatMenuOpen(false)}
                        className="flex items-center justify-between px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-brand-700"
                      >
                        <span className="truncate">{cat.name}</span>
                        <span className="text-xs text-slate-400">{cat.productCount ?? 0}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* WhatsApp Quick Contact */}
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Contact on WhatsApp"
              className="hidden sm:flex h-10 w-10 items-center justify-center border border-[#25D366]/40 bg-[#25D366]/10 text-[#15803d] hover:bg-[#25D366] hover:text-white transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
            </a>

            {/* Login / My Account Dropdown */}
            <div className="relative" ref={accountRef}>
              {customer ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((v) => !v)}
                    className="h-10 px-3 border border-slate-200 hover:bg-slate-50 flex items-center gap-2 text-[14px] font-medium text-slate-800"
                  >
                    <User className="h-4 w-4 text-brand-700" />
                    <span className="hidden md:inline max-w-[110px] truncate">
                      {customer.fullName.split(' ')[0]}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-500 hidden md:block" />
                  </button>
                  {accountMenuOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-slate-200 shadow-card z-50 divide-y divide-slate-100">
                      <div className="px-4 py-2.5 bg-slate-50">
                        <p className="text-xs font-semibold text-slate-900 truncate">{customer.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{customer.email}</p>
                      </div>
                      <div className="py-1">
                        <Link
                          to="/account"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <User className="h-4 w-4" /> My Account
                        </Link>
                        <Link
                          to="/account/orders"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <Package className="h-4 w-4" /> My Orders
                        </Link>
                        <Link
                          to="/cart"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <ShoppingBag className="h-4 w-4" /> My Cart ({cartCount})
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" /> Logout
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <Link to="/login">
                  <Button variant="outline" size="sm" className="h-10 px-3 border-slate-200 text-[14px]">
                    <LogIn className="h-4 w-4 text-brand-700" />
                    <span className="hidden sm:inline">Login</span>
                  </Button>
                </Link>
              )}
            </div>

            {/* Dark My Cart Button */}
            <Link to="/cart">
              <Button size="sm" className="relative h-10 px-3 sm:px-4 bg-brand-700 hover:bg-brand-800 text-white border border-brand-700">
                <ShoppingBag className="h-4 w-4 text-white" />
                <span className="hidden sm:inline text-[14px] font-semibold">My Cart</span>
                {cartCount > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center min-w-[20px] h-[20px] px-1 bg-white text-brand-800 text-[12px] font-bold">
                    {cartCount}
                  </span>
                )}
              </Button>
            </Link>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden h-10 w-10 flex items-center justify-center border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden border-t border-slate-100 px-[15px] py-2 bg-slate-50">
          <form onSubmit={handleSearch} className="relative flex">
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products or SKU..."
              className="pr-11 h-9 bg-white text-sm"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-0 top-0 h-9 w-9 bg-brand-700 text-white flex items-center justify-center"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-[15px] py-3 space-y-2 shadow-card">
            <nav className="flex flex-col divide-y divide-slate-100 text-sm font-medium">
              <Link to="/" onClick={() => setMobileMenuOpen(false)} className="py-2.5 text-slate-800">Home</Link>
              <Link to="/products" onClick={() => setMobileMenuOpen(false)} className="py-2.5 text-slate-800">All Products</Link>
              {categories.slice(0, 6).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/products?category=${encodeURIComponent(cat.slug)}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 pl-3 text-slate-600"
                >
                  {cat.name}
                </Link>
              ))}
              {customer ? (
                <>
                  <Link to="/account" onClick={() => setMobileMenuOpen(false)} className="py-2.5 text-brand-700">My Account</Link>
                  <Link to="/account/orders" onClick={() => setMobileMenuOpen(false)} className="py-2.5 text-slate-700">My Orders</Link>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="py-2.5 text-brand-700">Customer Login</Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="py-2.5 text-slate-700">Create Account</Link>
                </>
              )}
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 text-[#15803d] flex items-center gap-2"
              >
                <MessageCircle className="h-4 w-4" /> Contact on WhatsApp
              </a>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-brand-800 text-brand-50 mt-14">
        <div className="w-full px-[15px] lg:px-[85px] py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10">
          <div className="space-y-4">
            <span className="font-display font-bold text-xl text-white block">
              {settings?.storeName || 'Hike Essentials'}
            </span>
            <p className="text-[15px] text-brand-100/90 leading-relaxed">
              {settings?.storeTagline || 'Curated quality products ordered directly via WhatsApp or Email.'}
            </p>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 text-sm font-semibold bg-[#25D366] text-white px-4 py-2.5 hover:bg-[#1fb858] hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 transition-all duration-200"
            >
              <MessageCircle className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
              Chat on WhatsApp
            </a>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 pb-2 border-b border-brand-600/70 w-fit">
              Shop
            </h4>
            <ul className="space-y-2.5 text-[15px] text-brand-100">
              {[
                { to: '/', label: 'Home' },
                { to: '/products', label: 'All Products' },
                { to: '/brands', label: 'Shop by Brand' },
                { to: '/products?sort=popular', label: 'Best Sellers' },
                { to: '/products?sort=newest', label: 'Latest Arrivals' },
              ].map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group relative inline-flex items-center text-brand-100 hover:text-white hover:translate-x-1.5 transition-all duration-200 after:content-[''] after:absolute after:left-0 after:-bottom-0.5 after:h-[1px] after:w-0 after:bg-brand-200 hover:after:w-full after:transition-all after:duration-200"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 pb-2 border-b border-brand-600/70 w-fit">
              My Account
            </h4>
            <ul className="space-y-2.5 text-[15px] text-brand-100">
              {[
                { to: '/account', label: 'Account Dashboard' },
                { to: '/account/orders', label: 'My Orders' },
                { to: '/account/addresses', label: 'Saved Addresses' },
                { to: '/cart', label: 'My Cart' },
                { to: '/login', label: 'Customer Login' },
              ].map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group relative inline-flex items-center text-brand-100 hover:text-white hover:translate-x-1.5 transition-all duration-200 after:content-[''] after:absolute after:left-0 after:-bottom-0.5 after:h-[1px] after:w-0 after:bg-brand-200 hover:after:w-full after:transition-all after:duration-200"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 pb-2 border-b border-brand-600/70 w-fit">
              Contact
            </h4>
            <ul className="space-y-3 text-[15px] text-brand-100">
              {settings?.contactPhone && (
                <li className="group flex items-center gap-2.5 transition-transform duration-200 hover:translate-x-1">
                  <Phone className="h-4 w-4 shrink-0 text-brand-200 transition-all duration-200 group-hover:text-white group-hover:scale-110" />
                  <a
                    href={`tel:${settings.contactPhone}`}
                    className="relative hover:text-white transition-colors duration-200 after:content-[''] after:absolute after:left-0 after:-bottom-0.5 after:h-[1px] after:w-0 after:bg-brand-200 group-hover:after:w-full after:transition-all after:duration-200"
                  >
                    {settings.contactPhone}
                  </a>
                </li>
              )}
              {settings?.contactEmail && (
                <li className="group flex items-center gap-2.5 transition-transform duration-200 hover:translate-x-1">
                  <Mail className="h-4 w-4 shrink-0 text-brand-200 transition-all duration-200 group-hover:text-white group-hover:scale-110" />
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="relative hover:text-white transition-colors duration-200 after:content-[''] after:absolute after:left-0 after:-bottom-0.5 after:h-[1px] after:w-0 after:bg-brand-200 group-hover:after:w-full after:transition-all after:duration-200"
                  >
                    {settings.contactEmail}
                  </a>
                </li>
              )}
              {settings?.address && (
                <li className="group flex items-start gap-2.5 transition-colors duration-200 hover:text-white">
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-brand-200 transition-all duration-200 group-hover:text-white group-hover:scale-110" />
                  <span>{settings.address}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="border-t border-brand-700 py-4 px-4 text-center text-xs text-brand-200">
          © {new Date().getFullYear()} {settings?.storeName || 'Hike Essentials'}. All rights reserved. ·{' '}
          <Link
            to="/admin/login"
            className="hover:text-white underline-offset-4 hover:underline transition-colors duration-200"
          >
            Admin Portal
          </Link>
        </div>
      </footer>
    </div>
  );
}
