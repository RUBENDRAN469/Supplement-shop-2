import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Lock,
  Package,
  Plus,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatCard,
  AdminStatusBadge,
  AdminTableSkeleton,
  CsvExportButton,
  formatDateShort,
} from '../components/AdminPrimitives';

const EXPIRY_WINDOWS = [
  { id: 'all', label: 'All Windows' },
  { id: 'alerts', label: 'All Alerts' },
  { id: '30d', label: '<= 30 Days' },
  { id: '60d', label: '<= 60 Days' },
  { id: '90d', label: '<= 90 Days' },
  { id: 'expired', label: 'Expired' },
  { id: 'missing_expiry', label: 'Missing Expiry' },
];

export default function AdminBatchExpiryPage() {
  const { admin } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const canWrite = ['admin', 'inventory_manager'].includes(admin?.role);

  const [activeTab, setActiveTab] = useState('batches');
  const [summaryData, setSummaryData] = useState(null);
  const [skusCatalog, setSkusCatalog] = useState([]);

  // Batches list state
  const [batches, setBatches] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [bucketFilter, setBucketFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('expiry_asc');
  const [page, setPage] = useState(1);

  // Batch movements history
  const [movements, setMovements] = useState([]);
  const [moveMeta, setMoveMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [moveSearch, setMoveSearch] = useState('');
  const [movePage, setMovePage] = useState(1);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const [detailModal, setDetailModal] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [statusReason, setStatusReason] = useState('');
  const [nextBatchStatus, setNextBatchStatus] = useState('blocked');

  const loadSummaryAndSkus = useCallback(async () => {
    try {
      const [sumRes, invRes] = await Promise.all([
        adminApi.getBatchesSummary(),
        adminApi.listInventory({ page: 1, limit: 200 }),
      ]);
      setSummaryData(sumRes.data || null);
      setSkusCatalog(invRes.data || []);
    } catch (err) {
      pushToast({ title: 'Batch summary error', message: err.message, type: 'error' });
    }
  }, [pushToast]);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listBatches({
        search,
        expiryBucket: bucketFilter,
        status: statusFilter,
        sort,
        page,
        limit: 20,
      });
      setBatches(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: (res.data || []).length });
    } catch (err) {
      pushToast({ title: 'Failed to load batches', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search, bucketFilter, statusFilter, sort, page, pushToast]);

  const loadMovements = useCallback(async () => {
    try {
      const res = await adminApi.listBatchMovements({
        search: moveSearch,
        page: movePage,
        limit: 20,
      });
      setMovements(res.data || []);
      setMoveMeta(res.meta || { page: 1, totalPages: 1, total: (res.data || []).length });
    } catch (err) {
      pushToast({ title: 'Failed to load batch movements', message: err.message, type: 'error' });
    }
  }, [moveSearch, movePage, pushToast]);

  useEffect(() => {
    loadSummaryAndSkus();
  }, [loadSummaryAndSkus]);

  useEffect(() => {
    const t = window.setTimeout(loadBatches, 180);
    return () => window.clearTimeout(t);
  }, [loadBatches]);

  useEffect(() => {
    if (activeTab === 'movements') {
      const t = window.setTimeout(loadMovements, 180);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [activeTab, loadMovements]);

  const openBatchForm = (batch = null) => {
    setEditingBatch(batch);
    const defaultSkuRow = skusCatalog[0] || {};
    setForm({
      skuComposite: batch ? `${batch.productSlug}::${batch.sku}` : `${defaultSkuRow.productSlug || ''}::${defaultSkuRow.sku || ''}`,
      productSlug: batch?.productSlug || defaultSkuRow.productSlug || '',
      sku: batch?.sku || defaultSkuRow.sku || '',
      batchNumber: batch?.batchNumber || '',
      mfgDate: batch?.mfgDate ? String(batch.mfgDate).slice(0, 10) : '',
      expiryDate: batch?.expiryDate ? String(batch.expiryDate).slice(0, 10) : '',
      supplierName: batch?.supplierName || '',
      distributorName: batch?.distributorName || '',
      supplierContact: batch?.supplierContact || '',
      invoiceRef: batch?.invoiceRef || '',
      quantityReceived: batch?.quantityReceived ?? 20,
      quantityAvailable: batch?.quantityAvailable ?? 20,
      clearanceDiscountPercent: batch?.clearanceDiscountPercent ?? 0,
      reason: '',
    });
    setFormOpen(true);
  };

  const handleSaveBatch = async (e) => {
    e.preventDefault();
    if (form.mfgDate && form.expiryDate && new Date(form.expiryDate) <= new Date(form.mfgDate)) {
      pushToast({
        title: 'Invalid dates',
        message: 'Expiry date must be strictly after manufacturing date.',
        type: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      if (editingBatch) {
        await adminApi.updateBatch(editingBatch._id, {
          batchNumber: form.batchNumber,
          mfgDate: form.mfgDate || null,
          expiryDate: form.expiryDate || null,
          supplierName: form.supplierName,
          distributorName: form.distributorName,
          supplierContact: form.supplierContact,
          invoiceRef: form.invoiceRef,
          quantityReceived: Number(form.quantityReceived),
          quantityAvailable: Number(form.quantityAvailable),
          clearanceDiscountPercent: Number(form.clearanceDiscountPercent || 0),
          reason: form.reason || 'Batch details edited',
        });
        pushToast({ title: 'Batch updated', message: `${form.batchNumber} saved and synced.` });
      } else {
        const [productSlug, sku] = String(form.skuComposite || '').split('::');
        await adminApi.createBatch({
          productSlug: productSlug || form.productSlug,
          sku: sku || form.sku,
          batchNumber: form.batchNumber,
          mfgDate: form.mfgDate || null,
          expiryDate: form.expiryDate || null,
          supplierName: form.supplierName,
          distributorName: form.distributorName,
          supplierContact: form.supplierContact,
          invoiceRef: form.invoiceRef,
          quantityReceived: Number(form.quantityReceived),
          clearanceDiscountPercent: Number(form.clearanceDiscountPercent || 0),
        });
        pushToast({
          title: 'Batch recorded',
          message: `Batch ${form.batchNumber} added to FEFO pool.`,
        });
      }
      setFormOpen(false);
      loadSummaryAndSkus();
      loadBatches();
    } catch (err) {
      pushToast({ title: 'Batch save failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openDetailModal = async (batch) => {
    try {
      const res = await adminApi.getBatchDetail(batch._id);
      setDetailModal(res.data);
    } catch (err) {
      pushToast({ title: 'Failed to load batch detail', message: err.message, type: 'error' });
    }
  };

  const openStatusModal = (batch, targetStatus) => {
    setStatusModal(batch);
    setNextBatchStatus(targetStatus);
    setStatusReason('');
  };

  const handleStatusConfirm = async (e) => {
    e.preventDefault();
    if (!statusModal) return;
    setSaving(true);
    try {
      await adminApi.setBatchStatus(statusModal._id, {
        status: nextBatchStatus,
        reason: statusReason.trim(),
      });
      pushToast({
        title: `Batch marked ${nextBatchStatus}`,
        message: `${statusModal.batchNumber} inventory updated cleanly.`,
      });
      setStatusModal(null);
      loadSummaryAndSkus();
      loadBatches();
    } catch (err) {
      pushToast({ title: 'Status change blocked', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const bm = summaryData?.metrics || {};

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="FEFO & Shelf-Life Protection"
        title="Batch Number & Expiry Tracking"
        subtitle="Manage supplier lot deliveries, FEFO order allocation, expiry alerts, and recalled/blocked stock isolation."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!canWrite && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Staff Read-Only Access
              </span>
            )}
            <CsvExportButton
              filename="aurea-batches-export.csv"
              rows={batches}
              headers={[
                { label: 'Batch Number', key: 'batchNumber' },
                { label: 'SKU', key: 'sku' },
                { label: 'Product', key: 'productName' },
                { label: 'Brand', key: 'brandName' },
                { label: 'Variant', get: (b) => `${b.flavour} - ${b.sizeLabel}` },
                { label: 'Mfg Date', key: 'mfgDate' },
                { label: 'Expiry Date', key: 'expiryDate' },
                { label: 'Supplier', key: 'supplierName' },
                { label: 'Invoice Ref', key: 'invoiceRef' },
                { label: 'Received Qty', key: 'quantityReceived' },
                { label: 'Available Qty', key: 'quantityAvailable' },
                { label: 'Sellable Qty', key: 'sellableQuantity' },
                { label: 'Status', key: 'effectiveStatus' },
                { label: 'Expiry Bucket', key: 'expiryBucket' },
              ]}
            />
            {canWrite && (
              <button
                type="button"
                onClick={() => openBatchForm(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary shadow-sm hover:bg-[#CA9A06]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Batch
              </button>
            )}
          </div>
        }
      />

      {/* Batch Overview Cards (7 KPI cards) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        <AdminStatCard label="Active Batches" value={bm.totalActiveBatches ?? 0} icon={CheckCircle2} tone="dark" />
        <AdminStatCard label="Expiring <= 90d" value={bm.expiring90d ?? 0} icon={CalendarClock} tone="warning" />
        <AdminStatCard label="Expiring <= 60d" value={bm.expiring60d ?? 0} icon={CalendarClock} tone="warning" />
        <AdminStatCard label="Expiring <= 30d" value={bm.expiring30d ?? 0} icon={AlertTriangle} tone="danger" />
        <AdminStatCard label="Expired" value={bm.expiredBatches ?? 0} icon={ShieldAlert} tone="danger" />
        <AdminStatCard label="Missing Expiry" value={bm.missingExpiryBatches ?? 0} icon={Package} />
        <AdminStatCard
          label="Blocked / Recalled"
          value={bm.blockedBatches ?? 0}
          hint={`${bm.totalBlockedUnits ?? 0} units isolated`}
          icon={Ban}
          tone="danger"
        />
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {[
          { id: 'batches', label: `All Batches (${bm.totalBatches ?? batches.length})` },
          { id: 'alerts', label: `Expiry Alert Queue (${(bm.expiredBatches || 0) + (bm.expiring90d || 0) + (bm.missingExpiryBatches || 0)})` },
          { id: 'reports', label: 'Batch Reports (Product / SKU / Supplier)' },
          { id: 'movements', label: 'Batch Movement History' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              if (tab.id === 'alerts') {
                setBucketFilter('alerts');
                setStatusFilter('all');
                setPage(1);
              }
            }}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === tab.id
                ? 'bg-surface-dark text-accent-yellow shadow-sm'
                : 'border border-line bg-surface-primary text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1 & 2: BATCH TABLE & ALERTS */}
      {(activeTab === 'batches' || activeTab === 'alerts') && (
        <>
          <div className="space-y-3 rounded-2xl border border-line bg-surface-primary p-4">
            <div className="flex flex-wrap gap-1.5 text-xs">
              {EXPIRY_WINDOWS.map((win) => (
                <button
                  key={win.id}
                  type="button"
                  onClick={() => {
                    setBucketFilter(win.id);
                    setPage(1);
                  }}
                  className={`rounded-xl px-3 py-1.5 font-bold ${
                    bucketFilter === win.id
                      ? 'bg-accent-yellow text-ink-primary'
                      : 'bg-surface-secondary text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {win.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="relative sm:col-span-2">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search batch #, SKU, product, supplier, invoice..."
                  aria-label="Search batches"
                  className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-xs outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by batch status"
                className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
              >
                <option value="all">All Batch Statuses</option>
                <option value="active">Active</option>
                <option value="blocked_or_recalled">Blocked / Recalled</option>
                <option value="expired">Expired</option>
                <option value="depleted">Depleted</option>
              </select>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                aria-label="Sort batches"
                className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
              >
                <option value="expiry_asc">FEFO: Earliest Expiry First</option>
                <option value="expiry_desc">Latest Expiry First</option>
                <option value="qty_asc">Available Qty: Low to High</option>
                <option value="qty_desc">Available Qty: High to Low</option>
                <option value="newest">Recently Added</option>
              </select>
            </div>
          </div>

          {loading ? (
            <AdminTableSkeleton rows={6} />
          ) : batches.length === 0 ? (
            <AdminEmptyState
              icon={CalendarClock}
              title="No batches recorded in this view"
              description="Add real supplier lot deliveries to enable FEFO allocation and expiry alerts. SKUs without batch lots continue using standard SKU stock."
            />
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3">Batch # &amp; SKU</th>
                      <th className="px-4 py-3">Product &amp; Variant</th>
                      <th className="px-4 py-3">Mfg / Expiry</th>
                      <th className="px-4 py-3">Supplier &amp; Invoice</th>
                      <th className="px-4 py-3">Qty (Rec / Avail)</th>
                      <th className="px-4 py-3">Expiry Alert</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {batches.map((b) => (
                      <tr key={b._id} className="hover:bg-surface-secondary/50">
                        <td className="px-4 py-3">
                          <p className="font-mono font-bold text-ink-primary">{b.batchNumber}</p>
                          <p className="font-mono text-[11px] text-ink-secondary">{b.sku}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-primary">{b.productName}</p>
                          <p className="text-[11px] text-ink-secondary">
                            {b.brandName} · {b.flavour} ({b.sizeLabel})
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[11px]">
                          <p>Mfg: {formatDateShort(b.mfgDate)}</p>
                          <p className="font-semibold text-ink-primary">
                            Exp: {formatDateShort(b.expiryDate)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[11px]">
                          <p className="font-semibold text-ink-primary">{b.supplierName || '—'}</p>
                          <p className="text-ink-secondary">{b.invoiceRef || '—'}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="font-bold text-ink-primary">{b.quantityAvailable}</span>
                          <span className="text-ink-secondary"> / {b.quantityReceived}</span>
                          {b.blockedUnits > 0 && (
                            <p className="text-[10px] font-bold text-red-700">
                              {b.blockedUnits} blocked from sale
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge
                            status={b.expiryBucket === 'missing_expiry' ? 'untracked' : b.expiryBucket}
                            label={
                              b.daysUntilExpiry !== null
                                ? b.isExpired
                                  ? 'Expired'
                                  : `${b.daysUntilExpiry}d left`
                                : 'No Expiry'
                            }
                          />
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={b.effectiveStatus} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openDetailModal(b)}
                              title="View Batch Details & History"
                              className="rounded-lg border border-line p-1.5 hover:bg-surface-secondary"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            {canWrite && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openBatchForm(b)}
                                  title="Edit Batch"
                                  className="rounded-lg border border-line p-1.5 hover:bg-surface-secondary"
                                >
                                  <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                {b.status === 'active' ? (
                                  <button
                                    type="button"
                                    onClick={() => openStatusModal(b, 'recalled')}
                                    className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                                  >
                                    Block / Recall
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => openStatusModal(b, 'active')}
                                    className="rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                                  >
                                    Unblock
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {meta.totalPages > 1 && (
                <div className="flex items-center justify-between text-xs">
                  <span>
                    Page {meta.page} of {meta.totalPages} ({meta.total} batches)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={page >= meta.totalPages}
                      onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* TAB 3: BATCH REPORTS */}
      {activeTab === 'reports' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 font-heading text-sm font-bold">
                <BarChart3 className="h-4 w-4 text-[#B45309]" />
                Product-Wise Batches
              </h2>
              <CsvExportButton
                label="CSV"
                filename="aurea-product-batches.csv"
                rows={summaryData?.productSummary || []}
                headers={[
                  { label: 'Product', key: 'productName' },
                  { label: 'Batches', key: 'batchCount' },
                  { label: 'Sellable Units', key: 'sellableUnits' },
                  { label: 'Blocked Units', key: 'blockedUnits' },
                ]}
              />
            </div>
            {(summaryData?.productSummary || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-secondary">No batch data recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {summaryData.productSummary.map((p) => (
                  <div key={p.productSlug} className="flex justify-between border-b border-line pb-1.5">
                    <span className="truncate font-semibold">{p.productName}</span>
                    <span className="shrink-0 font-mono">
                      {p.sellableUnits} avail ({p.batchCount} lots)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 font-heading text-sm font-bold">
                <BarChart3 className="h-4 w-4 text-[#B45309]" />
                SKU-Wise Batch Totals
              </h2>
              <CsvExportButton
                label="CSV"
                filename="aurea-sku-batches.csv"
                rows={summaryData?.skuSummary || []}
                headers={[
                  { label: 'SKU', key: 'sku' },
                  { label: 'Product', key: 'productName' },
                  { label: 'Batches', key: 'batchCount' },
                  { label: 'Sellable Units', key: 'sellableUnits' },
                  { label: 'Blocked Units', key: 'blockedUnits' },
                ]}
              />
            </div>
            {(summaryData?.skuSummary || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-secondary">No batch data recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {summaryData.skuSummary.map((s) => (
                  <div key={s.sku} className="flex justify-between border-b border-line pb-1.5">
                    <span className="font-mono font-bold">{s.sku}</span>
                    <span className="font-mono">
                      {s.sellableUnits} avail · {s.blockedUnits} blk
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 font-heading text-sm font-bold">
                <BarChart3 className="h-4 w-4 text-[#B45309]" />
                Supplier-Wise Lots
              </h2>
              <CsvExportButton
                label="CSV"
                filename="aurea-supplier-batches.csv"
                rows={summaryData?.supplierSummary || []}
                headers={[
                  { label: 'Supplier', key: 'supplierName' },
                  { label: 'Batches', key: 'batchCount' },
                  { label: 'Received', key: 'totalReceived' },
                  { label: 'Sellable', key: 'sellableUnits' },
                ]}
              />
            </div>
            {(summaryData?.supplierSummary || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-secondary">No supplier lots recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {summaryData.supplierSummary.map((sp) => (
                  <div key={sp.supplierName} className="flex justify-between border-b border-line pb-1.5">
                    <span className="font-semibold">{sp.supplierName}</span>
                    <span className="font-mono">
                      {sp.batchCount} lots ({sp.sellableUnits} avail)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: BATCH MOVEMENT HISTORY */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-primary p-4">
            <input
              type="search"
              value={moveSearch}
              onChange={(e) => {
                setMoveSearch(e.target.value);
                setMovePage(1);
              }}
              placeholder="Search batch #, SKU, order #, reason..."
              className="w-full max-w-md rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
            />
            <CsvExportButton
              filename="aurea-batch-movements.csv"
              rows={movements}
              headers={[
                { label: 'Date', key: 'createdAt' },
                { label: 'Batch #', key: 'batchNumber' },
                { label: 'SKU', key: 'sku' },
                { label: 'Type', key: 'adjustmentType' },
                { label: 'Prev', key: 'previousQuantity' },
                { label: 'Change', key: 'changedQuantity' },
                { label: 'New', key: 'newQuantity' },
                { label: 'Reason', key: 'reason' },
              ]}
            />
          </div>

          {movements.length === 0 ? (
            <AdminEmptyState icon={Activity} title="No batch stock movements yet" />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Batch # / SKU</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Qty Change</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {movements.map((m) => (
                    <tr key={m._id}>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                        {new Date(m.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {m.batchNumber} <span className="font-normal text-ink-secondary">({m.sku})</span>
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={m.adjustmentType} />
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {m.previousQuantity} → {m.newQuantity} ({m.changedQuantity >= 0 ? `+${m.changedQuantity}` : m.changedQuantity})
                      </td>
                      <td className="px-4 py-3">{m.reason}</td>
                      <td className="px-4 py-3 text-[11px] text-ink-secondary">{m.actor?.name || 'System'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {moveMeta.totalPages > 1 && (
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                disabled={movePage <= 1}
                onClick={() => setMovePage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-line px-3 py-1 font-bold disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={movePage >= moveMeta.totalPages}
                onClick={() => setMovePage((p) => Math.min(moveMeta.totalPages, p + 1))}
                className="rounded-lg border border-line px-3 py-1 font-bold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT BATCH MODAL */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-heading text-lg font-bold">
                {editingBatch ? `Edit Batch ${editingBatch.batchNumber}` : 'Record New Supplier Batch'}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg p-1 hover:bg-surface-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBatch} className="mt-4 space-y-3 text-xs">
              {!editingBatch && (
                <div>
                  <label className="font-bold">Product &amp; SKU *</label>
                  <select
                    required
                    value={form.skuComposite}
                    onChange={(e) => setForm((f) => ({ ...f, skuComposite: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2"
                  >
                    {skusCatalog.map((row) => (
                      <option key={row.sku} value={`${row.productSlug}::${row.sku}`}>
                        {row.sku} — {row.productName} ({row.flavour}, {row.sizeLabel})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-bold">Batch / Lot Number *</label>
                  <input
                    required
                    value={form.batchNumber}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, batchNumber: e.target.value.toUpperCase() }))
                    }
                    placeholder="e.g. LOT-2026-09A"
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold">Quantity Received *</label>
                  <input
                    required
                    type="number"
                    min={editingBatch ? 0 : 1}
                    value={form.quantityReceived}
                    onChange={(e) => setForm((f) => ({ ...f, quantityReceived: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Manufacturing Date</label>
                  <input
                    type="date"
                    value={form.mfgDate}
                    onChange={(e) => setForm((f) => ({ ...f, mfgDate: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Expiry Date</label>
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>

              {editingBatch && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="font-bold">Available Quantity</label>
                    <input
                      type="number"
                      min="0"
                      value={form.quantityAvailable}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, quantityAvailable: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold">Edit Reason</label>
                    <input
                      value={form.reason}
                      onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                      placeholder="Audit reason if quantity changed"
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={form.supplierName}
                  onChange={(e) => setForm((f) => ({ ...f, supplierName: e.target.value }))}
                  placeholder="Supplier Name"
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  value={form.distributorName}
                  onChange={(e) => setForm((f) => ({ ...f, distributorName: e.target.value }))}
                  placeholder="Authorized Distributor"
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  value={form.invoiceRef}
                  onChange={(e) => setForm((f) => ({ ...f, invoiceRef: e.target.value }))}
                  placeholder="Purchase Invoice / Reference #"
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={form.clearanceDiscountPercent}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, clearanceDiscountPercent: e.target.value }))
                  }
                  placeholder="Near-Expiry Clearance %"
                  className="rounded-xl border border-line px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-surface-dark px-5 py-2 font-bold text-accent-yellow"
                >
                  {saving ? 'Saving...' : editingBatch ? 'Save Batch' : 'Add Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BATCH DETAIL + MOVEMENT MODAL */}
      {detailModal?.batch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <p className="font-mono text-xs font-bold text-ink-secondary">
                  {detailModal.batch.batchNumber} · {detailModal.batch.sku}
                </p>
                <h2 className="font-heading text-lg font-bold">{detailModal.batch.productName}</h2>
              </div>
              <button type="button" onClick={() => setDetailModal(null)} className="rounded-lg p-1 hover:bg-surface-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-surface-secondary p-3">
                <p><strong>Status:</strong> {detailModal.batch.effectiveStatus}</p>
                <p><strong>Available:</strong> {detailModal.batch.quantityAvailable} / {detailModal.batch.quantityReceived}</p>
                <p><strong>Sellable:</strong> {detailModal.batch.sellableQuantity}</p>
                {detailModal.batch.statusReason && (
                  <p className="text-red-700"><strong>Reason:</strong> {detailModal.batch.statusReason}</p>
                )}
              </div>
              <div className="rounded-xl border border-line bg-surface-secondary p-3">
                <p><strong>Mfg:</strong> {formatDateShort(detailModal.batch.mfgDate)}</p>
                <p><strong>Expiry:</strong> {formatDateShort(detailModal.batch.expiryDate)}</p>
                <p><strong>Supplier:</strong> {detailModal.batch.supplierName || '—'}</p>
                <p><strong>Invoice:</strong> {detailModal.batch.invoiceRef || '—'}</p>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <p className="font-bold uppercase text-ink-secondary">Batch Audit History</p>
              {(detailModal.movements || []).length === 0 ? (
                <p className="text-ink-secondary">No movements logged yet.</p>
              ) : (
                detailModal.movements.map((mv) => (
                  <div key={mv._id} className="flex justify-between rounded-xl bg-surface-secondary px-3 py-2">
                    <span>
                      <strong>{mv.adjustmentType.replace(/_/g, ' ')}</strong>: {mv.previousQuantity} → {mv.newQuantity} ({mv.reason})
                    </span>
                    <span className="text-ink-secondary">{formatDateShort(mv.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* BLOCK / RECALL STATUS MODAL */}
      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-heading text-base font-bold">
                Update Batch Status — {statusModal.batchNumber}
              </h2>
              <button type="button" onClick={() => setStatusModal(null)} className="rounded-lg p-1 hover:bg-surface-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleStatusConfirm} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-bold">Target Status</label>
                <select
                  value={nextBatchStatus}
                  onChange={(e) => setNextBatchStatus(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2"
                >
                  <option value="recalled">Recalled (Quarantine &amp; Exclude from Sale)</option>
                  <option value="blocked">Manually Blocked (Exclude from Sale)</option>
                  <option value="active">Active (Restore to FEFO Pool)</option>
                </select>
              </div>
              <div>
                <label className="font-bold">Audit Reason *</label>
                <input
                  required
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="Mandatory reason recorded in batch audit log"
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-red-600 px-4 py-2 font-bold text-white"
                >
                  Confirm Status Change
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
