import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminPageHeader,
  AdminStatCard,
  AdminTableSkeleton,
  CsvExportButton,
  formatInr,
} from '../components/AdminPrimitives';

export default function AdminReportsPage() {
  const { pushToast } = useAdminToast();
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('sales');

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getReports();
      setReports(res.data);
    } catch (err) {
      pushToast({ title: 'Failed to load reports', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (loading || !reports) {
    return (
      <div>
        <AdminPageHeader title="Analytics & Reports" />
        <AdminTableSkeleton rows={6} />
      </div>
    );
  }

  const inv = reports.inventorySummary || {};
  const pay = reports.paymentSummary || {};

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Business Intelligence"
        title="Sales, Brand & Inventory Reports"
        subtitle="Export CSV reports across sales orders, categories, brands, SKU valuation, and Razorpay payments."
        actions={
          <CsvExportButton
            filename={`aurea-report-${tab}.csv`}
            rows={
              tab === 'brands'
                ? reports.brandPerformance || []
                : tab === 'categories'
                  ? reports.categoryPerformance || []
                  : tab === 'products'
                    ? reports.productPerformance || []
                    : reports.salesByStatus || []
            }
            headers={
              tab === 'brands'
                ? [
                    { label: 'Brand', key: 'brandName' },
                    { label: 'Products', key: 'productCount' },
                    { label: 'Units Sold', key: 'unitsSold' },
                    { label: 'Revenue INR', key: 'revenueInr' },
                  ]
                : tab === 'categories'
                  ? [
                      { label: 'Category', key: 'categoryName' },
                      { label: 'Products', key: 'productCount' },
                      { label: 'Units Sold', key: 'unitsSold' },
                      { label: 'Revenue INR', key: 'revenueInr' },
                    ]
                  : tab === 'products'
                    ? [
                        { label: 'Product', key: 'productName' },
                        { label: 'Brand', key: 'brandName' },
                        { label: 'Category', key: 'categoryName' },
                        { label: 'Units Sold', key: 'unitsSold' },
                        { label: 'Revenue INR', key: 'revenueInr' },
                      ]
                    : [
                        { label: 'Status', key: 'status' },
                        { label: 'Order Count', key: 'count' },
                        { label: 'Amount INR', key: 'amountInr' },
                      ]
            }
          />
        }
      />

      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface-primary p-1 text-xs">
        {[
          { id: 'sales', label: 'Sales & Orders' },
          { id: 'categories', label: 'Categories' },
          { id: 'brands', label: 'Brand Performance' },
          { id: 'products', label: 'Product Revenue' },
          { id: 'inventory', label: 'Inventory & Payments' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-1.5 font-bold ${
              tab === t.id ? 'bg-accent-yellow text-ink-primary' : 'text-ink-secondary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'inventory' ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <AdminStatCard label="Total SKUs" value={inv.totalSkus ?? 0} hint={`${inv.totalUnitsInStock ?? 0} units on hand`} />
            <AdminStatCard label="Retail Stock Value" value={formatInr(inv.totalInventoryValueInr)} tone="dark" />
            <AdminStatCard
              label="Stock & Expiry Alerts"
              value={(inv.lowStockSkus || 0) + (inv.nearExpirySkus || 0)}
              hint={`${inv.outOfStockSkus ?? 0} out of stock · ${inv.nearExpirySkus ?? 0} expiring <= 90d`}
              tone="warning"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <AdminStatCard label="Captured Payments" value={pay.capturedCount ?? 0} hint={formatInr(pay.capturedAmountInr)} />
            <AdminStatCard label="Refunded Payments" value={pay.refundedCount ?? 0} hint={formatInr(pay.refundedAmountInr)} />
            <AdminStatCard label="Failed Attempts" value={pay.failedCount ?? 0} />
            <AdminStatCard label="Pending Sessions" value={pay.pendingCount ?? 0} />
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm lg:col-span-6">
            <h2 className="mb-3 font-heading text-base font-bold">
              {tab === 'brands'
                ? 'Products & Revenue by Brand'
                : tab === 'categories'
                  ? 'Products & Revenue by Category'
                  : 'Order Distribution by Status'}
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={
                    tab === 'brands'
                      ? (reports.brandPerformance || []).slice(0, 10)
                      : tab === 'categories'
                        ? reports.categoryPerformance || []
                        : reports.salesByStatus || []
                  }
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis
                    dataKey={tab === 'brands' ? 'brandName' : tab === 'categories' ? 'categoryName' : 'status'}
                    tick={{ fontSize: 10 }}
                  />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar
                    dataKey={tab === 'sales' ? 'count' : 'productCount'}
                    fill="#EAB308"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary p-5 shadow-sm lg:col-span-6">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line text-[11px] uppercase text-ink-secondary">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">{tab === 'sales' ? 'Orders' : 'Products / Sold'}</th>
                  <th className="py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(tab === 'brands'
                  ? reports.brandPerformance || []
                  : tab === 'categories'
                    ? reports.categoryPerformance || []
                    : tab === 'products'
                      ? reports.productPerformance || []
                      : reports.salesByStatus || []
                ).map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 pr-3 font-semibold text-ink-primary">
                      {row.brandName || row.categoryName || row.productName || row.status?.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.count !== undefined
                        ? row.count
                        : `${row.productCount ?? '-'} SKUs · ${row.unitsSold} sold`}
                    </td>
                    <td className="py-2.5 text-right font-bold">
                      {formatInr(row.revenueInr ?? row.amountInr ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
