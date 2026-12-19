import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  IndianRupee,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ProductImage from '@/components/common/ProductImage';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { adminApi } from '../services/adminApi';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatCard,
  AdminStatusBadge,
  AdminTableSkeleton,
  formatDateShort,
  formatInr,
} from '../components/AdminPrimitives';

const RANGE_OPTIONS = [
  { days: 7, label: 'Last 7 Days' },
  { days: 30, label: 'Last 30 Days' },
  { days: 90, label: 'Last 90 Days' },
];

const CHART_MODES = [
  { id: 'comparison', label: 'Revenue & Comparison' },
  { id: 'orders', label: 'Order Trends' },
  { id: 'daily', label: 'Daily Sales Performance' },
];

const CATEGORY_COLORS = ['#EAB308', '#171717', '#CA8A04', '#525252', '#FACC15', '#737373'];

const ORDER_FILTER_STATUSES = [
  'pending_payment',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
];

const PAYMENT_FILTER_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

function GrowthBadge({ value, context }) {
  if (value === null || value === undefined) {
    return <span className="text-ink-secondary">{context || 'No prior baseline'}</span>;
  }
  const positive = value >= 0;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span
        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
          positive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
        }`}
      >
        {positive ? (
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        ) : (
          <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
        )}
        {positive ? `+${value}%` : `${value}%`}
      </span>
      {context && <span className="text-ink-secondary">{context}</span>}
    </span>
  );
}

export default function AdminDashboardPage() {
  const { admin } = useAdminAuth();
  const [days, setDays] = useState(30);
  const [chartMode, setChartMode] = useState('comparison');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Interactive Recent Orders state (search, filters, pagination)
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentMeta, setRecentMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [orderPage, setOrderPage] = useState(1);

  const loadDashboard = useCallback(async (selectedDays) => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.getDashboard(selectedDays);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRecentOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const res = await adminApi.listOrders({
        search: orderSearch,
        status: orderStatusFilter,
        paymentStatus: paymentStatusFilter,
        page: orderPage,
        limit: 6,
      });
      setRecentOrders(res.data || []);
      setRecentMeta(res.meta || { page: 1, totalPages: 1, total: (res.data || []).length });
    } catch {
      setRecentOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [orderSearch, orderStatusFilter, paymentStatusFilter, orderPage]);

  useEffect(() => {
    loadDashboard(days);
  }, [days, loadDashboard]);

  useEffect(() => {
    const timer = window.setTimeout(loadRecentOrders, 180);
    return () => window.clearTimeout(timer);
  }, [loadRecentOrders]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          eyebrow="Overview"
          title={`Welcome back, ${admin?.name || 'Administrator'}`}
          subtitle="Loading live store performance, MongoDB order aggregations, and inventory alerts..."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-surface-primary" />
          ))}
        </div>
        <AdminTableSkeleton rows={6} />
      </div>
    );
  }

  const m = data?.metrics || {};
  const batchSummary = data?.batchSummary || {};
  const attention = data?.needsAttention || {};
  const salesChart = data?.salesChart || [];
  const salesByCategory = data?.salesByCategory || [];
  const salesByBrand = data?.salesByBrand || [];
  const topProducts = data?.topSellingProducts || [];

  const allAttentionCandidates = [
    {
      key: 'pendingFulfillment',
      label: 'Pending Orders to Fulfill',
      count: attention.pendingFulfillment || 0,
      to: '/admin/orders?status=pending_payment,confirmed,processing',
      icon: Clock,
      tone: 'warning',
    },
    {
      key: 'cancellationRequests',
      label: 'Cancelled Orders Awaiting Refund Review',
      count: attention.cancellationRequests || 0,
      to: '/admin/orders?status=cancelled&refundStatus=pending_gateway_review',
      icon: RotateCcw,
      tone: 'danger',
    },
    {
      key: 'returnRequests',
      label: 'Customer Return Requests',
      count: attention.returnRequests || 0,
      to: '/admin/orders?status=return_requested',
      icon: RotateCcw,
      tone: 'warning',
    },
    {
      key: 'lowStockSkus',
      label: 'Low-Stock SKUs Requiring Restock',
      count: attention.lowStockSkus || 0,
      to: '/admin/inventory',
      icon: AlertTriangle,
      tone: 'warning',
    },
    {
      key: 'outOfStockSkus',
      label: 'Out-of-Stock SKUs',
      count: attention.outOfStockSkus || 0,
      to: '/admin/inventory',
      icon: Package,
      tone: 'danger',
    },
    {
      key: 'nearExpiryBatches',
      label: 'Products Approaching Expiry (<= 90d)',
      count: attention.nearExpiryBatches || 0,
      to: '/admin/batch-expiry',
      icon: CalendarClock,
      tone: 'danger',
    },
    {
      key: 'failedOrPendingPayments',
      label: 'Failed or Pending Payments',
      count: attention.failedOrPendingPayments || 0,
      detail: `${attention.failedPayments || 0} failed · ${attention.pendingPayments || 0} pending`,
      to: '/admin/orders?paymentStatus=failed,pending',
      icon: CreditCard,
      tone: 'danger',
    },
  ];

  // Display only alerts backed by actual database records (> 0)
  const activeAttentionAlerts = allAttentionCandidates.filter((item) => item.count > 0);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow={`Overview · ${data?.currency || 'INR'} · ${data?.timezone || 'Asia/Kolkata'}`}
        title={`Welcome back, ${admin?.name || 'Administrator'}`}
        subtitle="Database-driven revenue trends, category & brand performance, inventory health, and live order operations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-xl border border-line bg-surface-primary p-1 shadow-sm"
              role="group"
              aria-label="Select analytics date range"
            >
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setDays(opt.days)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    days === opt.days
                      ? 'bg-accent-yellow text-ink-primary'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                loadDashboard(days);
                loadRecentOrders();
              }}
              aria-label="Refresh dashboard metrics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs font-bold text-ink-primary shadow-sm transition-colors hover:bg-surface-secondary"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        }
      />

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadDashboard(days)}
            className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-800"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary Revenue & Customer KPIs (5 cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <AdminStatCard
          label="Today's Revenue"
          value={formatInr(m.todayRevenueInr)}
          hint={`${m.todayOrdersCount ?? 0} order(s) placed today`}
          icon={IndianRupee}
          tone="dark"
          delay={0}
        />
        <AdminStatCard
          label="Total Revenue"
          value={formatInr(m.totalRevenueInr)}
          hint={
            <GrowthBadge
              value={m.revenueGrowthPercent}
              context={`${days}D: ${formatInr(m.periodRevenueInr)}`}
            />
          }
          icon={Wallet}
          delay={0.03}
        />
        <AdminStatCard
          label="Total Orders"
          value={m.totalOrders ?? 0}
          hint={
            <GrowthBadge
              value={m.ordersGrowthPercent}
              context={`${days}D: ${m.periodOrdersCount ?? 0} orders`}
            />
          }
          icon={ShoppingBag}
          delay={0.06}
        />
        <AdminStatCard
          label={`New Customers (${days}D)`}
          value={m.newCustomersCount ?? 0}
          hint={`${m.totalCustomers ?? 0} total registered`}
          icon={Users}
          delay={0.09}
        />
        <AdminStatCard
          label="Average Order Value"
          value={formatInr(m.averageOrderValueInr)}
          hint={`${days}D AOV: ${formatInr(m.periodAverageOrderValueInr)}`}
          icon={TrendingUp}
          delay={0.12}
        />
      </div>

      {/* Order Fulfillment & Catalog Health KPIs (4 cards -> completes all 9 required stats) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Pending Orders"
          value={m.pendingOrdersCount ?? 0}
          hint="Pending payment, confirmed, or processing"
          icon={Clock}
          tone={m.pendingOrdersCount > 0 ? 'warning' : 'default'}
        />
        <AdminStatCard
          label="Completed Orders"
          value={m.completedOrdersCount ?? 0}
          hint={`${m.paidOrders ?? 0} paid orders overall`}
          icon={CheckCircle2}
        />
        <AdminStatCard
          label="Total Products"
          value={m.totalProductsCount ?? 0}
          hint={`${m.activeProductsCount ?? 0} active storefront listings`}
          icon={Boxes}
        />
        <AdminStatCard
          label="Low-Stock Products"
          value={m.lowStockProductsCount ?? 0}
          hint={`${m.lowStockCount ?? 0} low · ${m.outOfStockCount ?? 0} out-of-stock SKUs`}
          icon={AlertTriangle}
          tone={(m.outOfStockCount || 0) > 0 ? 'danger' : (m.lowStockCount || 0) > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Batch & Expiry Widgets (FEFO & Shelf-Life Protection) */}
      <div className="rounded-2xl border border-line bg-surface-primary p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-sm font-bold text-ink-primary">
              Batch &amp; Expiry Health (FEFO)
            </h2>
            <p className="text-[11px] text-ink-secondary">
              Server-verified lot tracking · Expired and blocked batches are excluded from customer checkout
            </p>
          </div>
          <Link to="/admin/batch-expiry" className="text-xs font-bold text-[#B45309] hover:underline">
            Open Batch Console
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Active Batches', value: batchSummary.totalActiveBatches ?? 0, tone: 'bg-surface-secondary text-ink-primary' },
            { label: 'Expiring <= 90d', value: batchSummary.expiring90d ?? 0, tone: 'bg-amber-50 text-amber-900' },
            { label: 'Expiring <= 60d', value: batchSummary.expiring60d ?? 0, tone: 'bg-orange-50 text-orange-900' },
            { label: 'Expiring <= 30d', value: batchSummary.expiring30d ?? 0, tone: 'bg-red-50 text-red-800' },
            { label: 'Expired Batches', value: batchSummary.expiredBatches ?? 0, tone: 'bg-red-100 text-red-900' },
            { label: 'Blocked / Recalled', value: batchSummary.blockedBatches ?? 0, tone: 'bg-surface-dark text-accent-yellow' },
          ].map((w) => (
            <Link
              key={w.label}
              to="/admin/batch-expiry"
              className={`rounded-xl border border-line px-3.5 py-2.5 transition-transform hover:-translate-y-0.5 ${w.tone}`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">{w.label}</p>
              <p className="mt-1 font-heading text-xl font-bold">{w.value}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Sales Analytics Chart + Needs Attention Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm lg:col-span-8">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">
                Sales &amp; Order Analytics ({days} Days)
              </h2>
              <p className="text-xs text-ink-secondary">
                Current period {formatInr(m.periodRevenueInr)} vs previous {days}D{' '}
                {formatInr(m.previousPeriodRevenueInr)} ·{' '}
                <GrowthBadge value={m.revenueGrowthPercent} context="revenue growth" />
              </p>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface-secondary p-1">
              {CHART_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setChartMode(mode.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    chartMode === mode.id
                      ? 'bg-surface-dark text-accent-yellow'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'comparison' ? (
                <AreaChart data={salesChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="aureaYellowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EAB308" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#EAB308" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#555555' }} minTickGap={18} />
                  <YAxis tick={{ fontSize: 11, fill: '#555555' }} width={58} />
                  <Tooltip
                    formatter={(val, name) => [
                      formatInr(val),
                      name === 'revenueInr' ? `Current ${days}D Revenue` : `Previous ${days}D Revenue`,
                    ]}
                    contentStyle={{ borderRadius: 12, borderColor: '#E5E5E5', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="revenueInr"
                    name={`Current ${days}D`}
                    stroke="#171717"
                    strokeWidth={2.2}
                    fill="url(#aureaYellowGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="previousRevenueInr"
                    name={`Previous ${days}D`}
                    stroke="#A3A3A3"
                    strokeWidth={1.7}
                    strokeDasharray="4 4"
                    fill="transparent"
                  />
                </AreaChart>
              ) : chartMode === 'orders' ? (
                <BarChart data={salesChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#555555' }} minTickGap={18} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#555555' }} width={40} />
                  <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E5E5E5', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="ordersCount"
                    name={`Current ${days}D Orders`}
                    fill="#EAB308"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="previousOrdersCount"
                    name={`Previous ${days}D Orders`}
                    fill="#D4D4D4"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              ) : (
                <ComposedChart data={salesChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#555555' }} minTickGap={18} />
                  <YAxis yAxisId="rev" tick={{ fontSize: 11, fill: '#555555' }} width={58} />
                  <YAxis
                    yAxisId="ord"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#555555' }}
                    width={36}
                  />
                  <Tooltip
                    formatter={(val, name) =>
                      String(name).includes('Revenue')
                        ? [formatInr(val), name]
                        : [val, name]
                    }
                    contentStyle={{ borderRadius: 12, borderColor: '#E5E5E5', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    yAxisId="rev"
                    dataKey="revenueInr"
                    name="Daily Revenue (INR)"
                    fill="#EAB308"
                    radius={[6, 6, 0, 0]}
                  />
                  <Line
                    yAxisId="ord"
                    type="monotone"
                    dataKey="ordersCount"
                    name="Daily Orders"
                    stroke="#171717"
                    strokeWidth={2.2}
                    dot={false}
                  />
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Needs Attention (only real DB alerts) */}
        <div className="flex flex-col rounded-2xl border border-line bg-surface-primary p-5 shadow-sm lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">Needs Attention</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Live operational queues verified against store records
              </p>
            </div>
            <span className="rounded-full bg-surface-secondary px-2.5 py-0.5 text-[11px] font-bold text-ink-primary">
              {activeAttentionAlerts.length} active
            </span>
          </div>

          {activeAttentionAlerts.length === 0 ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface-secondary/60 px-4 py-10 text-center">
              <div className="mb-2.5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-heading text-sm font-bold text-ink-primary">All Queues Clear</p>
              <p className="mt-1 text-xs text-ink-secondary">
                No pending fulfillment orders, return/refund requests, failed payments, or stock/expiry alerts require action.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {activeAttentionAlerts.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-secondary/70 px-3.5 py-2.5 transition-colors hover:border-accent-yellow hover:bg-accent-yellowLight/50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          item.tone === 'danger'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink-primary">
                          {item.label}
                        </p>
                        {item.detail && (
                          <p className="text-[11px] text-ink-secondary">{item.detail}</p>
                        )}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-dark px-2.5 py-0.5 text-xs font-bold text-accent-yellow">
                      {item.count}
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sales by Category & Revenue Distribution + Sales by Brand */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">
                Sales by Category &amp; Revenue Distribution ({days}D)
              </h2>
              <p className="text-xs text-ink-secondary">
                Best-performing supplement categories ranked by revenue
              </p>
            </div>
            <Link to="/admin/reports" className="text-xs font-bold text-[#B45309] hover:underline">
              Full report
            </Link>
          </div>

          {salesByCategory.length === 0 ? (
            <AdminEmptyState
              icon={Award}
              title="No category sales in this window"
              description="Category revenue breakdown and share distribution will appear once customer orders are placed."
            />
          ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
              <div className="h-56 sm:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={salesByCategory}
                      dataKey="revenueInr"
                      nameKey="categoryName"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {salesByCategory.map((entry, idx) => (
                        <Cell
                          key={entry.categorySlug || entry.categoryName}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, _n, props) => [
                        `${formatInr(val)} (${props?.payload?.sharePercent || 0}%)`,
                        props?.payload?.categoryName || 'Category',
                      ]}
                      contentStyle={{ borderRadius: 12, borderColor: '#E5E5E5', fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5 sm:col-span-7">
                {salesByCategory.slice(0, 6).map((cat, idx) => (
                  <div key={cat.categorySlug || cat.categoryName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold text-ink-primary">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                        />
                        {cat.categoryName}
                      </span>
                      <span className="font-bold text-ink-primary">
                        {formatInr(cat.revenueInr)}{' '}
                        <span className="font-normal text-ink-secondary">({cat.sharePercent}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(4, cat.sharePercent))}%`,
                          backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">
                Sales by Brand ({days}D)
              </h2>
              <p className="text-xs text-ink-secondary">
                Revenue and unit volume across active supplement brands
              </p>
            </div>
          </div>

          {salesByBrand.length === 0 ? (
            <AdminEmptyState
              icon={Boxes}
              title="No brand sales in this window"
              description="Brand revenue rankings will populate from recorded order line items."
            />
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={salesByBrand.slice(0, 8)}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#555555' }} />
                  <YAxis
                    type="category"
                    dataKey="brandName"
                    width={118}
                    tick={{ fontSize: 11, fill: '#171717', fontWeight: 600 }}
                  />
                  <Tooltip
                    formatter={(val, _n, props) => [
                      `${formatInr(val)} · ${props?.payload?.unitsSold || 0} units`,
                      'Revenue',
                    ]}
                    contentStyle={{ borderRadius: 12, borderColor: '#E5E5E5', fontSize: 12 }}
                  />
                  <Bar dataKey="revenueInr" fill="#171717" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Top-Selling Products & Recent Orders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Top-Selling Products (with image, SKU, brand, units, revenue) */}
        <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">
                Top-Selling Products ({days}D)
              </h2>
              <p className="text-xs text-ink-secondary">Ranked by units sold &amp; verified revenue</p>
            </div>
            <Link to="/admin/reports" className="text-xs font-bold text-[#B45309] hover:underline">
              Full sales report
            </Link>
          </div>

          {topProducts.length === 0 ? (
            <AdminEmptyState
              icon={ShoppingBag}
              title="No product sales recorded"
              description="Product sales rankings will populate once customer orders are placed."
            />
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((item) => (
                <div
                  key={`${item.sku}-${item.productSlug}`}
                  className="flex items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-ink-primary/30"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-secondary">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.productName}
                      compact
                      showFrame={false}
                      preset="thumbnail"
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-ink-primary">{item.productName}</p>
                    <p className="truncate text-[11px] text-ink-secondary">
                      {item.brandName || 'Brand'} · SKU:{' '}
                      <span className="font-mono font-semibold text-ink-primary">{item.sku}</span>
                    </p>
                    <p className="text-[11px] font-medium text-ink-secondary">
                      {item.unitsSold} units sold
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-heading text-sm font-bold text-ink-primary">
                      {formatInr(item.revenueInr)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Orders (search, filters, pagination, View Order button) */}
        <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">Recent Orders</h2>
              <p className="text-xs text-ink-secondary">
                {recentMeta.total ?? recentOrders.length} matching order(s)
              </p>
            </div>
            <Link to="/admin/orders" className="text-xs font-bold text-[#B45309] hover:underline">
              Open Orders Console
            </Link>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search
                className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary"
                aria-hidden="true"
              />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setOrderPage(1);
                }}
                placeholder="Search order ID, customer..."
                aria-label="Search recent orders"
                className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-8 pr-3 text-xs outline-none focus:border-ink-primary"
              />
            </div>
            <select
              value={orderStatusFilter}
              onChange={(e) => {
                setOrderStatusFilter(e.target.value);
                setOrderPage(1);
              }}
              aria-label="Filter recent orders by status"
              className="rounded-xl border border-line bg-surface-secondary px-2.5 py-2 text-xs outline-none focus:border-ink-primary"
            >
              <option value="">All Statuses</option>
              {ORDER_FILTER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <select
              value={paymentStatusFilter}
              onChange={(e) => {
                setPaymentStatusFilter(e.target.value);
                setOrderPage(1);
              }}
              aria-label="Filter recent orders by payment status"
              className="rounded-xl border border-line bg-surface-secondary px-2.5 py-2 text-xs outline-none focus:border-ink-primary"
            >
              <option value="">All Payments</option>
              {PAYMENT_FILTER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {ordersLoading ? (
            <AdminTableSkeleton rows={5} />
          ) : recentOrders.length === 0 ? (
            <AdminEmptyState
              icon={ShoppingBag}
              title="No matching orders"
              description="Orders will appear here automatically once customers complete checkout or adjust filters."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="py-2 pr-3">Order ID</th>
                      <th className="py-2 pr-3">Customer</th>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3 text-center">Items</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2 pr-3">Payment</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {recentOrders.map((ord) => {
                      const productCount =
                        ord.itemsCount ??
                        (ord.items || []).reduce((s, item) => s + Number(item.quantity || 1), 0);
                      return (
                        <tr key={ord.orderNumber} className="hover:bg-surface-secondary/50">
                          <td className="py-2.5 pr-3 font-mono font-bold text-ink-primary">
                            {ord.orderNumber}
                          </td>
                          <td className="max-w-[140px] truncate py-2.5 pr-3 text-ink-primary">
                            {ord.customer?.name || ord.customerName || ord.deliveryAddress?.fullName || 'Customer'}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-3 text-ink-secondary">
                            {formatDateShort(ord.createdAt)}
                          </td>
                          <td className="py-2.5 pr-3 text-center font-semibold text-ink-primary">
                            {productCount}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-3 font-semibold text-ink-primary">
                            {formatInr(ord.pricing?.totalAmountInr ?? ord.totalAmountInr)}
                          </td>
                          <td className="py-2.5 pr-3">
                            <AdminStatusBadge status={ord.paymentStatus} />
                          </td>
                          <td className="py-2.5 pr-3">
                            <AdminStatusBadge status={ord.orderStatus} />
                          </td>
                          <td className="py-2.5 text-right">
                            <Link
                              to={`/admin/orders?order=${encodeURIComponent(ord.orderNumber)}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-primary px-2.5 py-1 text-[11px] font-bold text-ink-primary transition-colors hover:border-ink-primary hover:bg-accent-yellowLight"
                            >
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              View
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {recentMeta.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="text-ink-secondary">
                    Page {recentMeta.page} of {recentMeta.totalPages}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={orderPage <= 1}
                      onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-semibold text-ink-primary disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={orderPage >= recentMeta.totalPages}
                      onClick={() => setOrderPage((p) => Math.min(recentMeta.totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 font-semibold text-ink-primary disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
