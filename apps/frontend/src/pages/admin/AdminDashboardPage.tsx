import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Package,
  CheckCircle2,
  PauseCircle,
  ClipboardList,
  Clock,
  BadgeCheck,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { api } from '@/lib/api';
import { usePublicSettings } from '@/hooks/useQueries';
import type { ApiResponse, DashboardChartsDTO, DashboardStatsDTO } from '@hike/shared-types';
import { formatCurrency, ORDER_STATUS_LABELS } from '@/lib/utils';
import { Card, Input, Select, Spinner } from '@/components/ui/primitives';

const PIE_COLORS = ['#f59e0b', '#3b82f6', '#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f43f5e'];

export function AdminDashboardPage() {
  const [range, setRange] = useState<'today' | '7d' | '30d' | 'month' | 'all' | 'custom'>('30d');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const { data: settings } = usePublicSettings();
  const currency = settings?.currencySymbol || '₹';

  const qs = new URLSearchParams({ range });
  if (range === 'custom' && dateFrom) qs.set('dateFrom', dateFrom);
  if (range === 'custom' && dateTo) qs.set('dateTo', dateTo);

  const { data: stats, isLoading: loadingStats } = useQuery({
    queryKey: ['admin-dashboard-stats', range, dateFrom, dateTo],
    queryFn: async () =>
      (await api.get<ApiResponse<DashboardStatsDTO>>(`/admin/dashboard/stats?${qs.toString()}`)).data.data,
  });

  const { data: charts, isLoading: loadingCharts } = useQuery({
    queryKey: ['admin-dashboard-charts', range, dateFrom, dateTo],
    queryFn: async () =>
      (await api.get<ApiResponse<DashboardChartsDTO>>(`/admin/dashboard/charts?${qs.toString()}`)).data.data,
  });

  const statCards = [
    { label: 'Total Products', value: stats?.totalProducts ?? 0, icon: Package, color: 'text-slate-700 bg-slate-100' },
    { label: 'Active Products', value: stats?.activeProducts ?? 0, icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-50' },
    { label: 'Inactive Products', value: stats?.inactiveProducts ?? 0, icon: PauseCircle, color: 'text-amber-700 bg-amber-50' },
    { label: 'Total Orders', value: stats?.totalOrders ?? 0, icon: ClipboardList, color: 'text-blue-700 bg-blue-50' },
    { label: 'Pending Orders', value: stats?.pendingOrders ?? 0, icon: Clock, color: 'text-amber-700 bg-amber-50' },
    { label: 'Confirmed Orders', value: stats?.confirmedOrders ?? 0, icon: BadgeCheck, color: 'text-indigo-700 bg-indigo-50' },
    { label: 'Completed Orders', value: stats?.completedOrders ?? 0, icon: Trophy, color: 'text-emerald-700 bg-emerald-50' },
    {
      label: 'Total Order Value',
      value: formatCurrency(stats?.totalOrderValue ?? 0, currency),
      icon: TrendingUp,
      color: 'text-brand-700 bg-brand-50',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Dashboard Overview</h1>
          <p className="text-sm text-slate-500">Live catalog metrics and order analytics from PostgreSQL.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select value={range} onChange={(e) => setRange(e.target.value as typeof range)} className="w-full sm:w-44 h-9">
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="month">This Month</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Range</option>
          </Select>
          {range === 'custom' && (
            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full sm:w-36 h-9" />
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full sm:w-36 h-9" />
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      {loadingStats ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
              </div>
              <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Charts */}
      {loadingCharts ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-5">
            <h2 className="font-display font-semibold text-slate-900 mb-4">Orders by Month</h2>
            <div className="h-64">
              {charts?.ordersByMonth?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.ordersByMonth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="orders" fill="#1b4332" radius={[0, 0, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">No order data in range</div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display font-semibold text-slate-900 mb-4">Order Value Trend ({currency})</h2>
            <div className="h-64">
              {charts?.valueTrend?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts.valueTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="value" stroke="#2d6a4f" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">No order trend data</div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display font-semibold text-slate-900 mb-4">Order Status Distribution</h2>
            <div className="h-64">
              {charts?.statusDistribution?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.statusDistribution.map((s) => ({
                        name: ORDER_STATUS_LABELS[s.status] || s.status,
                        value: s.count,
                      }))}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={88}
                      label
                    >
                      {charts.statusDistribution.map((entry, idx) => (
                        <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">No status data</div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display font-semibold text-slate-900 mb-4">Top Selling Products</h2>
            {charts?.topSellingProducts?.length ? (
              <div className="divide-y divide-slate-100">
                {charts.topSellingProducts.map((p, idx) => (
                  <div key={`${p.sku}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{p.name}</p>
                      <p className="text-xs text-slate-400 font-mono">SKU: {p.sku}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold text-slate-900">{p.quantitySold} sold</p>
                      <p className="text-xs text-emerald-700">{formatCurrency(p.revenue, currency)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-56 flex items-center justify-center text-sm text-slate-400">No sales yet</div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
