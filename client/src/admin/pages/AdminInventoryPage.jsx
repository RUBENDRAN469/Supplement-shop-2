import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  PackageMinus,
  PackagePlus,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import ProductImage from '@/components/common/ProductImage';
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
  formatInr,
} from '../components/AdminPrimitives';

const ADJUSTMENT_TYPES = [
  { value: 'add', label: 'Add Stock (+)' },
  { value: 'remove', label: 'Remove Stock (-)' },
  { value: 'adjust', label: 'Direct Quantity Adjustment (=)' },
  { value: 'damaged', label: 'Record Damaged (-)' },
  { value: 'returned', label: 'Record Returned (+)' },
];

const MOVEMENT_FILTER_TYPES = [
  'add',
  'remove',
  'adjust',
  'damaged',
  'returned',
  'order_deduction',
  'order_cancellation_restore',
  'order_return_restore',
];

export default function AdminInventoryPage() {
  const { admin } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const canWriteInventory = ['admin', 'inventory_manager'].includes(admin?.role);
  const isFullAdmin = admin?.role === 'admin';

  const [activeTab, setActiveTab] = useState('inventory');
  const [summary, setSummary] = useState(null);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);

  // Inventory table state
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [sort, setSort] = useState('name_asc');
  const [page, setPage] = useState(1);

  // Alert & Reports lists
  const [allAlerts, setAllAlerts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [moveMeta, setMoveMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [moveLoading, setMoveLoading] = useState(false);
  const [moveSearch, setMoveSearch] = useState('');
  const [moveTypeFilter, setMoveTypeFilter] = useState('');
  const [moveFrom, setMoveFrom] = useState('');
  const [moveTo, setMoveTo] = useState('');
  const [movePage, setMovePage] = useState(1);

  // Stock Adjustment Modal
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    adjustmentType: 'add',
    quantity: 1,
    reason: '',
    notes: '',
    lowStockThreshold: 5,
    costPriceInr: '',
  });

  // Authenticity & Cost Editor Modal
  const [editingRow, setEditingRow] = useState(null);
  const [metaForm, setMetaForm] = useState({});
  const [saving, setSaving] = useState(false);

  const loadSummaryAndTaxonomy = useCallback(async () => {
    try {
      const [sumRes, taxRes, alertsRes] = await Promise.all([
        adminApi.getInventorySummary(),
        adminApi.getTaxonomy(),
        adminApi.listInventory({ sort: 'stock_asc', page: 1, limit: 200 }),
      ]);
      setSummary(sumRes.data || null);
      setBrands(taxRes.data?.brands || []);
      setCategories(taxRes.data?.categories || []);
      const urgent = (alertsRes.data || []).filter((r) =>
        ['out_of_stock', 'low_stock'].includes(r.stockStatus)
      );
      setAllAlerts(urgent);
    } catch (err) {
      pushToast({ title: 'Inventory summary error', message: err.message, type: 'error' });
    }
  }, [pushToast]);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listInventory({
        search,
        brand: brandFilter,
        category: categoryFilter,
        stockStatus: stockFilter === 'all' ? '' : stockFilter,
        sort,
        page,
        limit: 20,
      });
      setRows(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: (res.data || []).length });
    } catch (err) {
      pushToast({ title: 'Inventory load failed', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search, brandFilter, categoryFilter, stockFilter, sort, page, pushToast]);

  const loadMovements = useCallback(async () => {
    setMoveLoading(true);
    try {
      const res = await adminApi.listStockMovements({
        search: moveSearch,
        adjustmentType: moveTypeFilter,
        from: moveFrom,
        to: moveTo,
        page: movePage,
        limit: 20,
      });
      setMovements(res.data || []);
      setMoveMeta(res.meta || { page: 1, totalPages: 1, total: (res.data || []).length });
    } catch (err) {
      pushToast({ title: 'Movement history error', message: err.message, type: 'error' });
    } finally {
      setMoveLoading(false);
    }
  }, [moveSearch, moveTypeFilter, moveFrom, moveTo, movePage, pushToast]);

  useEffect(() => {
    loadSummaryAndTaxonomy();
  }, [loadSummaryAndTaxonomy]);

  useEffect(() => {
    const t = window.setTimeout(loadInventory, 180);
    return () => window.clearTimeout(t);
  }, [loadInventory]);

  useEffect(() => {
    if (activeTab === 'history' || activeTab === 'reports') {
      const t = window.setTimeout(loadMovements, 180);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [activeTab, loadMovements]);

  const openAdjustModal = (row, presetType = 'add') => {
    setAdjustTarget(row);
    setAdjustForm({
      adjustmentType: presetType,
      quantity: presetType === 'adjust' ? row.stock : 10,
      reason: '',
      notes: '',
      lowStockThreshold: row.lowStockThreshold ?? 5,
      costPriceInr: row.costPriceInr !== null && row.costPriceInr !== undefined ? String(row.costPriceInr) : '',
    });
  };

  const computePreviewQuantity = () => {
    if (!adjustTarget) return { prev: 0, delta: 0, next: 0 };
    const prev = Number(adjustTarget.stock || 0);
    const qty = Number(adjustForm.quantity || 0);
    if (adjustForm.adjustmentType === 'add' || adjustForm.adjustmentType === 'returned') {
      return { prev, delta: qty, next: prev + qty };
    }
    if (adjustForm.adjustmentType === 'remove' || adjustForm.adjustmentType === 'damaged') {
      return { prev, delta: -qty, next: prev - qty };
    }
    return { prev, delta: qty - prev, next: qty };
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const preview = computePreviewQuantity();
    if (preview.next < 0) {
      pushToast({
        title: 'Negative stock prevented',
        message: `Cannot reduce ${adjustTarget.sku} below 0 units.`,
        type: 'error',
      });
      return;
    }

    const confirmed = window.confirm(
      `Confirm stock adjustment for ${adjustTarget.sku}: ${preview.prev} -> ${preview.next} units (${adjustForm.adjustmentType})?`
    );
    if (!confirmed) return;

    setSaving(true);
    try {
      await adminApi.adjustInventory({
        productSlug: adjustTarget.productSlug,
        sku: adjustTarget.sku,
        adjustmentType: adjustForm.adjustmentType,
        quantity: Number(adjustForm.quantity),
        reason: adjustForm.reason.trim(),
        notes: adjustForm.notes.trim(),
        lowStockThreshold: Number(adjustForm.lowStockThreshold ?? 5),
        costPriceInr: adjustForm.costPriceInr !== '' ? Number(adjustForm.costPriceInr) : null,
      });
      pushToast({
        title: 'Stock adjusted',
        message: `${adjustTarget.sku}: ${preview.prev} -> ${preview.next} units logged.`,
      });
      setAdjustTarget(null);
      loadSummaryAndTaxonomy();
      loadInventory();
      if (activeTab === 'history') loadMovements();
    } catch (err) {
      pushToast({ title: 'Adjustment failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openMetaEditor = (row) => {
    setEditingRow(row);
    setMetaForm({
      productSlug: row.productSlug,
      sku: row.sku,
      lowStockThreshold: row.lowStockThreshold ?? 5,
      priceInr: row.priceInr,
      mrpInr: row.mrpInr,
      costPriceInr: row.costPriceInr !== null && row.costPriceInr !== undefined ? String(row.costPriceInr) : '',
      isDetailsVerified: Boolean(row.isDetailsVerified),
      fssaiLicense: row.fssaiLicense || '',
      allergens: row.allergens || '',
      usageDirections: row.usageDirections || '',
      ingredients: row.ingredients || '',
      supplierName: row.supplierInfo?.name || '',
      distributorName: row.supplierInfo?.distributorName || '',
      supplierContact: row.supplierInfo?.contact || '',
      invoiceRef: row.supplierInfo?.invoiceRef || '',
    });
  };

  const handleMetaSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminApi.updateInventory({
        productSlug: metaForm.productSlug,
        sku: metaForm.sku,
        lowStockThreshold: Number(metaForm.lowStockThreshold),
        priceInr: Number(metaForm.priceInr),
        mrpInr: Number(metaForm.mrpInr),
        costPriceInr: metaForm.costPriceInr !== '' ? Number(metaForm.costPriceInr) : null,
        isDetailsVerified: isFullAdmin ? Boolean(metaForm.isDetailsVerified) : undefined,
        fssaiLicense: metaForm.fssaiLicense,
        allergens: metaForm.allergens,
        usageDirections: metaForm.usageDirections,
        ingredients: metaForm.ingredients,
        supplierInfo: {
          name: metaForm.supplierName,
          distributorName: metaForm.distributorName,
          contact: metaForm.supplierContact,
          invoiceRef: metaForm.invoiceRef,
        },
      });
      pushToast({ title: 'Metadata saved', message: `${metaForm.sku} updated.` });
      setEditingRow(null);
      loadSummaryAndTaxonomy();
      loadInventory();
    } catch (err) {
      pushToast({ title: 'Update failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const invSummary = summary || {};
  const costVal = invSummary.inventoryCostValuation || {};
  const preview = computePreviewQuantity();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Inventory Control"
        title="SKU Stock, Alerts & Movement History"
        subtitle="Monitor real-time SKU quantities, configure thresholds, record audited adjustments, and export stock reports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!canWriteInventory && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Staff Read-Only Access
              </span>
            )}
            <CsvExportButton
              filename="aurea-inventory-skus.csv"
              rows={rows}
              headers={[
                { label: 'SKU', key: 'sku' },
                { label: 'Product', key: 'productName' },
                { label: 'Brand', key: 'brandName' },
                { label: 'Category', key: 'categoryName' },
                { label: 'Flavour', key: 'flavour' },
                { label: 'Size', key: 'sizeLabel' },
                { label: 'Stock', key: 'stock' },
                { label: 'Threshold', key: 'lowStockThreshold' },
                { label: 'Status', key: 'stockStatus' },
                { label: 'Selling INR', key: 'priceInr' },
                { label: 'Cost INR', get: (r) => r.costPriceInr ?? 'Not Recorded' },
              ]}
            />
          </div>
        }
      />

      {/* Inventory Overview Stats (7 cards) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        <AdminStatCard label="Total SKUs" value={invSummary.totalInventoryItems ?? 0} icon={Boxes} tone="dark" />
        <AdminStatCard label="Total Units" value={invSummary.totalStockUnits ?? 0} icon={PackagePlus} />
        <AdminStatCard label="In Stock" value={invSummary.inStockSkus ?? 0} icon={CheckCircle2} />
        <AdminStatCard label="Low Stock" value={invSummary.lowStockSkus ?? 0} icon={AlertTriangle} tone="warning" />
        <AdminStatCard label="Out of Stock" value={invSummary.outOfStockSkus ?? 0} icon={PackageMinus} tone="danger" />
        <AdminStatCard
          label="Cost Valuation"
          value={costVal.available ? formatInr(costVal.totalCostValueInr) : 'Not Recorded'}
          hint={
            costVal.available
              ? `${costVal.valuedSkuCount}/${costVal.totalSkus} SKUs valued`
              : 'Record SKU purchase cost to value stock'
          }
          icon={Wallet}
        />
        <AdminStatCard label="Adjustments (7D)" value={invSummary.recentAdjustmentsCount ?? 0} icon={Activity} />
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {[
          { id: 'inventory', label: `All Inventory (${invSummary.totalInventoryItems ?? rows.length})` },
          { id: 'alerts', label: `Low & Out-of-Stock Alerts (${allAlerts.length})` },
          { id: 'history', label: 'Stock Movement History' },
          { id: 'reports', label: 'Inventory Reports' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'bg-surface-dark text-accent-yellow shadow-sm'
                  : 'border border-line bg-surface-primary text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ALL INVENTORY TABLE */}
      {activeTab === 'inventory' && (
        <>
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface-primary p-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search SKU, product name, brand, batch..."
                aria-label="Search inventory"
                className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-xs outline-none focus:border-ink-primary"
              />
            </div>
            <select
              value={brandFilter}
              onChange={(e) => {
                setBrandFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by brand"
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by stock status"
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
            >
              <option value="all">All Stock Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort inventory"
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
            >
              <option value="name_asc">Name: A to Z</option>
              <option value="name_desc">Name: Z to A</option>
              <option value="stock_asc">Quantity: Low to High</option>
              <option value="stock_desc">Quantity: High to Low</option>
              <option value="updated_desc">Recently Updated</option>
            </select>
          </div>

          {loading ? (
            <AdminTableSkeleton rows={8} />
          ) : rows.length === 0 ? (
            <AdminEmptyState icon={Boxes} title="No SKU records match your filters" />
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3">Product &amp; Variant</th>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Available Qty</th>
                      <th className="px-4 py-3">Threshold</th>
                      <th className="px-4 py-3">Stock Status</th>
                      <th className="px-4 py-3">Cost / Price</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <tr key={row.sku} className="hover:bg-surface-secondary/50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-line bg-white">
                              <ProductImage
                                src={row.imageUrl}
                                alt={row.productName}
                                compact
                                showFrame={false}
                                preset="thumbnail"
                                className="h-full w-full"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-ink-primary">
                                {row.productName}
                              </p>
                              <p className="text-[11px] text-ink-secondary">
                                {row.brandName} · {row.flavour} ({row.sizeLabel})
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-ink-primary">{row.sku}</td>
                        <td className="px-4 py-3 font-heading text-sm font-bold text-ink-primary">
                          {row.stock}
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">{row.lowStockThreshold}</td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={row.stockStatus} />
                        </td>
                        <td className="px-4 py-3 text-[11px]">
                          <p className="font-semibold text-ink-primary">
                            Sell: {formatInr(row.priceInr)}
                          </p>
                          <p className="text-ink-secondary">
                            Cost: {row.costPriceInr !== null ? formatInr(row.costPriceInr) : 'Unset'}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                          {formatDateShort(row.lastUpdated)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canWriteInventory ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openAdjustModal(row, 'add')}
                                className="inline-flex items-center gap-1 rounded-lg bg-accent-yellow px-2.5 py-1.5 font-bold text-ink-primary hover:bg-[#CA9A06]"
                              >
                                <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                                Adjust
                              </button>
                              <button
                                type="button"
                                onClick={() => openMetaEditor(row)}
                                className="rounded-lg border border-line px-2.5 py-1.5 font-bold text-ink-primary hover:bg-surface-secondary"
                              >
                                Cost / Info
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold text-ink-secondary">
                              View only
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-primary px-4 py-3 text-xs">
                <span className="text-ink-secondary">
                  Page <strong className="text-ink-primary">{meta.page}</strong> of{' '}
                  <strong className="text-ink-primary">{meta.totalPages}</strong> ({meta.total}{' '}
                  SKUs)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 2: LOW-STOCK & OUT-OF-STOCK ALERTS */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          {allAlerts.length === 0 ? (
            <AdminEmptyState
              icon={CheckCircle2}
              title="All SKUs are above low-stock thresholds"
              description="No out-of-stock or low-stock shortages require immediate replenishment."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {allAlerts.map((item) => (
                <div
                  key={item.sku}
                  className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm ${
                    item.stockStatus === 'out_of_stock'
                      ? 'border-red-300 bg-red-50/60'
                      : 'border-amber-300 bg-amber-50/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-ink-primary">
                        {item.sku}
                      </span>
                      <AdminStatusBadge status={item.stockStatus} />
                    </div>
                    <h3 className="mt-1.5 font-heading text-sm font-bold text-ink-primary">
                      {item.productName}
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      {item.brandName} · {item.flavour} ({item.sizeLabel})
                    </p>
                    <p className="mt-2 text-xs font-semibold text-ink-primary">
                      Available: <span className="font-bold">{item.stock}</span> / Threshold:{' '}
                      {item.lowStockThreshold}
                    </p>
                  </div>
                  {canWriteInventory && (
                    <div className="mt-3 flex justify-end border-t border-line/60 pt-2.5">
                      <button
                        type="button"
                        onClick={() => openAdjustModal(item, 'add')}
                        className="rounded-lg bg-surface-dark px-3 py-1.5 text-xs font-bold text-accent-yellow hover:bg-black"
                      >
                        Quick Restock
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STOCK MOVEMENT HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-primary p-4">
            <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-4">
              <input
                type="search"
                value={moveSearch}
                onChange={(e) => {
                  setMoveSearch(e.target.value);
                  setMovePage(1);
                }}
                placeholder="Search SKU, product, reason, actor..."
                className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
              />
              <select
                value={moveTypeFilter}
                onChange={(e) => {
                  setMoveTypeFilter(e.target.value);
                  setMovePage(1);
                }}
                className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
              >
                <option value="">All Movement Types</option>
                {MOVEMENT_FILTER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={moveFrom}
                onChange={(e) => {
                  setMoveFrom(e.target.value);
                  setMovePage(1);
                }}
                aria-label="From date"
                className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
              />
              <input
                type="date"
                value={moveTo}
                onChange={(e) => {
                  setMoveTo(e.target.value);
                  setMovePage(1);
                }}
                aria-label="To date"
                className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
              />
            </div>
            <CsvExportButton
              filename="aurea-stock-movements.csv"
              rows={movements}
              headers={[
                { label: 'SKU', key: 'sku' },
                { label: 'Product', key: 'productName' },
                { label: 'Type', key: 'adjustmentType' },
                { label: 'Prev Qty', key: 'previousQuantity' },
                { label: 'Change', key: 'changedQuantity' },
                { label: 'New Qty', key: 'newQuantity' },
                { label: 'Reason', key: 'reason' },
                { label: 'Notes', key: 'notes' },
                { label: 'Actor', get: (m) => m.actor?.name || 'System' },
                { label: 'Date', key: 'createdAt' },
              ]}
            />
          </div>

          {moveLoading ? (
            <AdminTableSkeleton rows={6} />
          ) : movements.length === 0 ? (
            <AdminEmptyState
              icon={Activity}
              title="No stock movements recorded yet"
              description="Manual adjustments, checkout deductions, and order cancellation/return restocks appear here automatically."
            />
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3">Date &amp; Time</th>
                      <th className="px-4 py-3">SKU &amp; Product</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Quantity Change</th>
                      <th className="px-4 py-3">Reason &amp; Notes</th>
                      <th className="px-4 py-3">Updated By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {movements.map((m) => (
                      <tr key={m._id} className="hover:bg-surface-secondary/50">
                        <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                          {new Date(m.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-mono font-bold text-ink-primary">{m.sku}</p>
                          <p className="text-[11px] text-ink-secondary">{m.productName}</p>
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={m.adjustmentType} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono font-bold">
                          {m.previousQuantity} →{' '}
                          <span
                            className={
                              m.changedQuantity >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {m.newQuantity} ({m.changedQuantity >= 0 ? `+${m.changedQuantity}` : m.changedQuantity})
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-primary">{m.reason}</p>
                          {m.notes && <p className="text-[11px] text-ink-secondary">{m.notes}</p>}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-ink-secondary">
                          {m.actor?.name || 'System'} ({m.actor?.role || 'system'})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {moveMeta.totalPages > 1 && (
                <div className="flex items-center justify-between text-xs">
                  <span>
                    Page {moveMeta.page} of {moveMeta.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={movePage <= 1}
                      onClick={() => setMovePage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={movePage >= moveMeta.totalPages}
                      onClick={() => setMovePage((p) => Math.min(moveMeta.totalPages, p + 1))}
                      className="rounded-lg border border-line px-3 py-1.5 font-bold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: INVENTORY REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-surface-primary p-4">
            <CsvExportButton
              label="Low-Stock Report CSV"
              filename="aurea-low-stock-report.csv"
              rows={allAlerts.filter((r) => r.stockStatus === 'low_stock')}
              headers={[
                { label: 'SKU', key: 'sku' },
                { label: 'Product', key: 'productName' },
                { label: 'Brand', key: 'brandName' },
                { label: 'Available Qty', key: 'stock' },
                { label: 'Threshold', key: 'lowStockThreshold' },
              ]}
            />
            <CsvExportButton
              label="Out-of-Stock Report CSV"
              filename="aurea-out-of-stock-report.csv"
              rows={allAlerts.filter((r) => r.stockStatus === 'out_of_stock')}
              headers={[
                { label: 'SKU', key: 'sku' },
                { label: 'Product', key: 'productName' },
                { label: 'Brand', key: 'brandName' },
                { label: 'Available Qty', key: 'stock' },
              ]}
            />
            <CsvExportButton
              label="Stock Adjustments Report CSV"
              filename="aurea-stock-adjustments-report.csv"
              rows={movements}
              headers={[
                { label: 'Date', key: 'createdAt' },
                { label: 'SKU', key: 'sku' },
                { label: 'Type', key: 'adjustmentType' },
                { label: 'Previous', key: 'previousQuantity' },
                { label: 'Delta', key: 'changedQuantity' },
                { label: 'New', key: 'newQuantity' },
                { label: 'Reason', key: 'reason' },
              ]}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-heading text-base font-bold">
                  <BarChart3 className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  Stock by Brand
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="py-2 pr-3">Brand</th>
                      <th className="py-2 pr-3">SKUs</th>
                      <th className="py-2 pr-3">Total Units</th>
                      <th className="py-2">Low / Out</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(invSummary.byBrand || []).map((b) => (
                      <tr key={b.brandSlug}>
                        <td className="py-2 pr-3 font-semibold">{b.brandName}</td>
                        <td className="py-2 pr-3">{b.skuCount}</td>
                        <td className="py-2 pr-3 font-bold">{b.totalUnits}</td>
                        <td className="py-2 text-ink-secondary">
                          {b.lowStockCount} low · {b.outOfStockCount} out
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-heading text-base font-bold">
                  <BarChart3 className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  Stock by Category
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">SKUs</th>
                      <th className="py-2 pr-3">Total Units</th>
                      <th className="py-2">Low / Out</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(invSummary.byCategory || []).map((c) => (
                      <tr key={c.categorySlug}>
                        <td className="py-2 pr-3 font-semibold">{c.categoryName}</td>
                        <td className="py-2 pr-3">{c.skuCount}</td>
                        <td className="py-2 pr-3 font-bold">{c.totalUnits}</td>
                        <td className="py-2 text-ink-secondary">
                          {c.lowStockCount} low · {c.outOfStockCount} out
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STOCK ADJUSTMENT MODAL */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="font-mono text-xs font-bold text-ink-secondary">{adjustTarget.sku}</p>
                <h2 className="font-heading text-lg font-bold text-ink-primary">
                  Stock Adjustment — {adjustTarget.productName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg p-1 hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="mt-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-bold">Adjustment Type *</label>
                  <select
                    value={adjustForm.adjustmentType}
                    onChange={(e) =>
                      setAdjustForm((f) => ({ ...f, adjustmentType: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2"
                  >
                    {ADJUSTMENT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold">
                    {adjustForm.adjustmentType === 'adjust' ? 'New Total Quantity *' : 'Quantity *'}
                  </label>
                  <input
                    required
                    type="number"
                    min={adjustForm.adjustmentType === 'adjust' ? 0 : 1}
                    value={adjustForm.quantity}
                    onChange={(e) => setAdjustForm((f) => ({ ...f, quantity: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>

              {/* Live Previous -> Updated Quantity Preview */}
              <div
                className={`rounded-xl border p-3 font-mono ${
                  preview.next < 0
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'border-accent-yellowSoft bg-accent-yellowLight/50 text-ink-primary'
                }`}
              >
                Previous Qty: <strong>{preview.prev}</strong> → Change:{' '}
                <strong>{preview.delta >= 0 ? `+${preview.delta}` : preview.delta}</strong> → Updated Qty:{' '}
                <strong>{preview.next}</strong>
              </div>

              <div>
                <label className="font-bold">Reason *</label>
                <input
                  required
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm((f) => ({ ...f, reason: e.target.value }))}
                  placeholder="e.g. Monthly supplier replenishment, Cycle count correction, Damaged seal"
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                />
              </div>

              <div>
                <label className="font-bold">Notes / Invoice Reference *</label>
                <textarea
                  required
                  rows={2}
                  value={adjustForm.notes}
                  onChange={(e) => setAdjustForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Detailed warehouse / PO / audit notes..."
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-bold">Low-Stock Alert Threshold</label>
                  <input
                    type="number"
                    min="0"
                    value={adjustForm.lowStockThreshold}
                    onChange={(e) =>
                      setAdjustForm((f) => ({ ...f, lowStockThreshold: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">SKU Purchase Cost INR (optional)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Leave blank if unknown"
                    value={adjustForm.costPriceInr}
                    onChange={(e) => setAdjustForm((f) => ({ ...f, costPriceInr: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || preview.next < 0}
                  className="rounded-xl bg-surface-dark px-5 py-2 font-bold text-accent-yellow disabled:opacity-40"
                >
                  {saving ? 'Applying...' : 'Confirm Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COST & AUTHENTICITY METADATA MODAL */}
      {editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="font-mono text-xs font-bold text-ink-secondary">{editingRow.sku}</p>
                <h2 className="font-heading text-lg font-bold text-ink-primary">
                  {editingRow.productName} ({editingRow.flavour})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="rounded-lg p-1 hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleMetaSave} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="font-bold">Low-Stock Alert</label>
                  <input
                    type="number"
                    min="0"
                    value={metaForm.lowStockThreshold}
                    onChange={(e) =>
                      setMetaForm((f) => ({ ...f, lowStockThreshold: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Selling Price (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={metaForm.priceInr}
                    onChange={(e) => setMetaForm((f) => ({ ...f, priceInr: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">MRP (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={metaForm.mrpInr}
                    onChange={(e) => setMetaForm((f) => ({ ...f, mrpInr: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Purchase Cost (INR)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Unset"
                    value={metaForm.costPriceInr}
                    onChange={(e) => setMetaForm((f) => ({ ...f, costPriceInr: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-line bg-surface-secondary p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-heading text-xs font-bold text-ink-primary">
                    <ShieldCheck className="h-4 w-4 text-[#B45309]" />
                    Supplement Authenticity &amp; Supplier Details
                  </span>
                  <label className={`inline-flex items-center gap-2 font-bold ${!isFullAdmin ? 'opacity-60' : ''}`}>
                    <input
                      type="checkbox"
                      disabled={!isFullAdmin}
                      checked={Boolean(metaForm.isDetailsVerified)}
                      onChange={(e) =>
                        setMetaForm((f) => ({ ...f, isDetailsVerified: e.target.checked }))
                      }
                    />
                    Details Verified from Physical Label
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={metaForm.fssaiLicense}
                    onChange={(e) => setMetaForm((f) => ({ ...f, fssaiLicense: e.target.value }))}
                    placeholder="14-digit FSSAI Lic. No."
                    className="rounded-xl border border-line bg-surface-primary px-3 py-2"
                  />
                  <input
                    value={metaForm.allergens}
                    onChange={(e) => setMetaForm((f) => ({ ...f, allergens: e.target.value }))}
                    placeholder="Allergens (e.g. Milk, Soy)"
                    className="rounded-xl border border-line bg-surface-primary px-3 py-2"
                  />
                  <input
                    value={metaForm.supplierName}
                    onChange={(e) => setMetaForm((f) => ({ ...f, supplierName: e.target.value }))}
                    placeholder="Supplier Name"
                    className="rounded-xl border border-line bg-surface-primary px-3 py-2"
                  />
                  <input
                    value={metaForm.distributorName}
                    onChange={(e) =>
                      setMetaForm((f) => ({ ...f, distributorName: e.target.value }))
                    }
                    placeholder="Authorized Distributor"
                    className="rounded-xl border border-line bg-surface-primary px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-surface-dark px-5 py-2 font-bold text-accent-yellow"
                >
                  {saving ? 'Saving...' : 'Save Metadata'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
