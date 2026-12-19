import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Edit2,
  Eye,
  Lock,
  PackageCheck,
  Plus,
  Search,
  Send,
  Trash2,
  Truck,
  Wallet,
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
  formatInr,
} from '../components/AdminPrimitives';

const SUPPLIER_TYPES = [
  { value: 'authorized_distributor', label: 'Authorized Distributor' },
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'importer', label: 'Official Importer' },
  { value: 'wholesaler', label: 'Wholesaler' },
];

const PAYMENT_TERMS = ['Advance', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'COD'];

const PO_STATUS_OPTIONS = [
  'all',
  'draft',
  'pending_approval',
  'approved',
  'sent_to_supplier',
  'partially_received',
  'received',
  'cancelled',
];

export default function AdminSuppliersPage() {
  const { admin } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const canWrite = ['admin', 'inventory_manager'].includes(admin?.role);
  const isFullAdmin = admin?.role === 'admin';

  const [activeTab, setActiveTab] = useState('suppliers');
  const [reports, setReports] = useState(null);
  const [skusCatalog, setSkusCatalog] = useState([]);

  // Suppliers state
  const [suppliers, setSuppliers] = useState([]);
  const [supLoading, setSupLoading] = useState(true);
  const [supSearch, setSupSearch] = useState('');
  const [supStatusFilter, setSupStatusFilter] = useState('all');
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [supForm, setSupForm] = useState({});
  const [supDetailModal, setSupDetailModal] = useState(null);

  // POs state
  const [pos, setPos] = useState([]);
  const [poMeta, setPoMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [poLoading, setPoLoading] = useState(true);
  const [poSearch, setPoSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState('all');
  const [poSort, setPoSort] = useState('newest');
  const [poPage, setPoPage] = useState(1);

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poForm, setPoForm] = useState({});
  const [poDetailModal, setPoDetailModal] = useState(null);
  const [grnForm, setGrnForm] = useState({ receiptKey: '', invoiceRef: '', notes: '', items: [] });
  const [saving, setSaving] = useState(false);

  const loadReportsAndCatalog = useCallback(async () => {
    try {
      const [repRes, invRes] = await Promise.all([
        adminApi.getProcurementReports(),
        adminApi.listInventory({ page: 1, limit: 200 }),
      ]);
      setReports(repRes.data || null);
      setSkusCatalog(invRes.data || []);
    } catch (err) {
      pushToast({ title: 'Procurement load error', message: err.message, type: 'error' });
    }
  }, [pushToast]);

  const loadSuppliers = useCallback(async () => {
    setSupLoading(true);
    try {
      const res = await adminApi.listSuppliers({
        search: supSearch,
        status: supStatusFilter,
        limit: 50,
      });
      setSuppliers(res.data || []);
    } catch (err) {
      pushToast({ title: 'Failed to load suppliers', message: err.message, type: 'error' });
    } finally {
      setSupLoading(false);
    }
  }, [supSearch, supStatusFilter, pushToast]);

  const loadPurchaseOrders = useCallback(async () => {
    setPoLoading(true);
    try {
      const res = await adminApi.listPurchaseOrders({
        search: poSearch,
        status: poStatusFilter,
        sort: poSort,
        page: poPage,
        limit: 15,
      });
      setPos(res.data || []);
      setPoMeta(res.meta || { page: 1, totalPages: 1, total: (res.data || []).length });
    } catch (err) {
      pushToast({ title: 'Failed to load purchase orders', message: err.message, type: 'error' });
    } finally {
      setPoLoading(false);
    }
  }, [poSearch, poStatusFilter, poSort, poPage, pushToast]);

  useEffect(() => {
    loadReportsAndCatalog();
  }, [loadReportsAndCatalog]);

  useEffect(() => {
    const t = window.setTimeout(loadSuppliers, 180);
    return () => window.clearTimeout(t);
  }, [loadSuppliers]);

  useEffect(() => {
    const t = window.setTimeout(loadPurchaseOrders, 180);
    return () => window.clearTimeout(t);
  }, [loadPurchaseOrders]);

  const openSupplierModal = (sup = null) => {
    setEditingSupplier(sup);
    setSupForm({
      name: sup?.name || '',
      companyName: sup?.companyName || '',
      contactPerson: sup?.contactPerson || '',
      email: sup?.email || '',
      phone: sup?.phone || '',
      street: sup?.address?.street || '',
      city: sup?.address?.city || '',
      state: sup?.address?.state || '',
      pincode: sup?.address?.pincode || '',
      gstin: sup?.gstin || '',
      supplierType: sup?.supplierType || 'authorized_distributor',
      suppliedBrandsText: Array.isArray(sup?.suppliedBrands) ? sup.suppliedBrands.join(', ') : '',
      paymentTerms: sup?.paymentTerms || 'Net 30',
      status: sup?.status || 'active',
      notes: sup?.notes || '',
    });
    setSupModalOpen(true);
  };

  const handleSaveSupplier = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: supForm.name,
        companyName: supForm.companyName,
        contactPerson: supForm.contactPerson,
        email: supForm.email,
        phone: supForm.phone,
        address: {
          street: supForm.street,
          city: supForm.city,
          state: supForm.state,
          pincode: supForm.pincode,
        },
        gstin: supForm.gstin || '',
        supplierType: supForm.supplierType,
        suppliedBrands: String(supForm.suppliedBrandsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        paymentTerms: supForm.paymentTerms,
        status: supForm.status,
        notes: supForm.notes || '',
      };

      if (editingSupplier) {
        await adminApi.updateSupplier(editingSupplier._id, payload);
        pushToast({ title: 'Supplier updated', message: payload.companyName });
      } else {
        await adminApi.createSupplier(payload);
        pushToast({ title: 'Supplier added', message: payload.companyName });
      }
      setSupModalOpen(false);
      loadSuppliers();
      loadReportsAndCatalog();
    } catch (err) {
      pushToast({ title: 'Supplier save failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSupplierStatus = async (sup) => {
    const nextStatus = sup.status === 'active' ? 'inactive' : 'active';
    try {
      await adminApi.setSupplierStatus(sup._id, nextStatus);
      pushToast({ title: `Supplier ${nextStatus}`, message: sup.companyName });
      loadSuppliers();
      loadReportsAndCatalog();
    } catch (err) {
      pushToast({ title: 'Action failed', message: err.message, type: 'error' });
    }
  };

  const openSupplierPerformance = async (sup) => {
    try {
      const res = await adminApi.getSupplierDetail(sup._id);
      setSupDetailModal(res.data);
    } catch (err) {
      pushToast({ title: 'Failed to load supplier profile', message: err.message, type: 'error' });
    }
  };

  const openCreatePoModal = () => {
    const activeSuppliers = suppliers.filter((s) => s.status === 'active');
    const firstSku = skusCatalog[0];
    setPoForm({
      supplierId: activeSuppliers[0]?._id || '',
      expectedDeliveryDate: '',
      taxAmountInr: 0,
      additionalChargesInr: 0,
      notes: '',
      initialStatus: 'draft',
      items: firstSku
        ? [
            {
              skuComposite: `${firstSku.productSlug}::${firstSku.sku}`,
              productSlug: firstSku.productSlug,
              sku: firstSku.sku,
              orderedQuantity: 10,
              unitCostInr: firstSku.costPriceInr ?? Math.round(firstSku.priceInr * 0.65),
            },
          ]
        : [],
    });
    setPoModalOpen(true);
  };

  const handleSavePo = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        supplierId: poForm.supplierId,
        expectedDeliveryDate: poForm.expectedDeliveryDate || null,
        taxAmountInr: Number(poForm.taxAmountInr || 0),
        additionalChargesInr: Number(poForm.additionalChargesInr || 0),
        notes: poForm.notes || '',
        initialStatus: poForm.initialStatus || 'draft',
        items: (poForm.items || []).map((i) => {
          const [productSlug, sku] = String(i.skuComposite || '').split('::');
          return {
            productSlug: productSlug || i.productSlug,
            sku: sku || i.sku,
            orderedQuantity: Number(i.orderedQuantity),
            unitCostInr: Number(i.unitCostInr),
          };
        }),
      };
      await adminApi.createPurchaseOrder(payload);
      pushToast({ title: 'Purchase Order created', message: 'PO saved with server-verified totals.' });
      setPoModalOpen(false);
      loadPurchaseOrders();
      loadReportsAndCatalog();
    } catch (err) {
      pushToast({ title: 'PO creation failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const openPoDetail = async (poNumber) => {
    try {
      const res = await adminApi.getPurchaseOrderDetail(poNumber);
      const po = res.data;
      setPoDetailModal(po);
      setGrnForm({
        receiptKey: `GRN-${Date.now()}`,
        invoiceRef: '',
        notes: '',
        items: (po.items || [])
          .filter((i) => Number(i.orderedQuantity) > Number(i.receivedQuantity || 0))
          .map((i) => ({
            sku: i.sku,
            productName: i.productName,
            remaining: Number(i.orderedQuantity) - Number(i.receivedQuantity || 0),
            quantityReceived: Number(i.orderedQuantity) - Number(i.receivedQuantity || 0),
            batchNumber: '',
            mfgDate: '',
            expiryDate: '',
          })),
      });
    } catch (err) {
      pushToast({ title: 'Failed to load PO details', message: err.message, type: 'error' });
    }
  };

  const handlePoTransition = async (action) => {
    if (!poDetailModal) return;
    setSaving(true);
    try {
      const res = await adminApi.transitionPurchaseOrder(poDetailModal.poNumber, {
        action,
        note: `PO ${action} by ${admin?.name || 'Admin'}`,
      });
      pushToast({ title: 'PO status updated', message: `${poDetailModal.poNumber} -> ${res.data.status}` });
      await openPoDetail(poDetailModal.poNumber);
      loadPurchaseOrders();
      loadReportsAndCatalog();
    } catch (err) {
      pushToast({ title: 'Transition blocked', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleReceiveGoods = async (e) => {
    e.preventDefault();
    if (!poDetailModal) return;
    const validLines = (grnForm.items || []).filter((i) => Number(i.quantityReceived) > 0);
    if (validLines.length === 0) {
      pushToast({ title: 'No quantities entered', message: 'Enter >= 1 received unit.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      await adminApi.receivePurchaseOrderGoods(poDetailModal.poNumber, {
        receiptKey: grnForm.receiptKey.trim(),
        invoiceRef: grnForm.invoiceRef.trim(),
        notes: grnForm.notes.trim(),
        items: validLines.map((i) => ({
          sku: i.sku,
          quantityReceived: Number(i.quantityReceived),
          batchNumber: i.batchNumber.trim(),
          mfgDate: i.mfgDate || null,
          expiryDate: i.expiryDate || null,
        })),
      });
      pushToast({
        title: 'Goods Received (GRN)',
        message: 'Inventory & batch records updated cleanly.',
      });
      await openPoDetail(poDetailModal.poNumber);
      loadPurchaseOrders();
      loadReportsAndCatalog();
    } catch (err) {
      pushToast({ title: 'Goods receipt failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const pm = reports?.metrics || {};

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Procurement & Supply Chain"
        title="Suppliers & Purchase Orders"
        subtitle="Manage verified distributors, PO approval workflows, partial deliveries, and batch-linked goods receipts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!canWrite && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Staff Read-Only Access
              </span>
            )}
            {canWrite && (
              <>
                <button
                  type="button"
                  onClick={() => openSupplierModal(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-primary px-3.5 py-2 text-xs font-bold text-ink-primary hover:bg-surface-secondary"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Supplier
                </button>
                <button
                  type="button"
                  onClick={openCreatePoModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary shadow-sm hover:bg-[#CA9A06]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New Purchase Order
                </button>
              </>
            )}
          </div>
        }
      />

      {/* Procurement Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <AdminStatCard label="Active Suppliers" value={pm.activeSuppliers ?? 0} icon={Building2} tone="dark" />
        <AdminStatCard label="Total POs" value={pm.totalPurchaseOrders ?? 0} icon={ClipboardList} />
        <AdminStatCard label="Pending Approval" value={pm.pendingApprovalCount ?? 0} icon={Clock} tone="warning" />
        <AdminStatCard label="Open Deliveries" value={pm.openDeliveriesCount ?? 0} icon={Truck} />
        <AdminStatCard label="Completed POs" value={pm.completedPurchaseOrdersCount ?? 0} icon={CheckCircle2} />
        <AdminStatCard label="Total PO Value" value={formatInr(pm.totalProcurementValueInr)} icon={Wallet} />
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {[
          { id: 'suppliers', label: `Suppliers (${suppliers.length})` },
          { id: 'purchase-orders', label: `Purchase Orders (${poMeta.total ?? pos.length})` },
          { id: 'performance', label: 'Supplier Performance' },
          { id: 'reports', label: 'Purchase & GRN Reports' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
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

      {/* TAB 1: SUPPLIERS */}
      {activeTab === 'suppliers' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-primary p-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                type="search"
                value={supSearch}
                onChange={(e) => setSupSearch(e.target.value)}
                placeholder="Search supplier name, company, GSTIN, brand..."
                className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-xs outline-none"
              />
            </div>
            <div className="inline-flex rounded-xl border border-line bg-surface-secondary p-1 text-xs">
              {['all', 'active', 'inactive'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSupStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 font-bold capitalize ${
                    supStatusFilter === st ? 'bg-accent-yellow text-ink-primary' : 'text-ink-secondary'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {supLoading ? (
            <AdminTableSkeleton rows={5} />
          ) : suppliers.length === 0 ? (
            <AdminEmptyState
              icon={Building2}
              title="No suppliers recorded yet"
              description="Add authorized supplement distributors and manufacturers to create purchase orders."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Supplier / Company</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Type &amp; Terms</th>
                    <th className="px-4 py-3">POs &amp; Value</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {suppliers.map((sup) => (
                    <tr key={sup._id} className="hover:bg-surface-secondary/50">
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink-primary">{sup.companyName}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {sup.name} {sup.gstin ? `· GSTIN ${sup.gstin}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{sup.contactPerson}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {sup.email} · {sup.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="capitalize">{sup.supplierType?.replace(/_/g, ' ')}</p>
                        <p className="text-[11px] text-ink-secondary">{sup.paymentTerms}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold">{formatInr(sup.performance?.totalPurchaseValueInr)}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {sup.performance?.totalPurchaseOrders || 0} PO(s)
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={sup.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openSupplierPerformance(sup)}
                            className="rounded-lg border border-line p-1.5 hover:bg-surface-secondary"
                            title="View Supplier Performance"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => openSupplierModal(sup)}
                                className="rounded-lg border border-line p-1.5 hover:bg-surface-secondary"
                                title="Edit Supplier"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleSupplierStatus(sup)}
                                className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-bold hover:bg-surface-secondary"
                              >
                                {sup.status === 'active' ? 'Deactivate' : 'Activate'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* TAB 2: PURCHASE ORDERS */}
      {activeTab === 'purchase-orders' && (
        <>
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface-primary p-4 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                type="search"
                value={poSearch}
                onChange={(e) => {
                  setPoSearch(e.target.value);
                  setPoPage(1);
                }}
                placeholder="Search PO #, supplier, SKU..."
                className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-xs outline-none"
              />
            </div>
            <select
              value={poStatusFilter}
              onChange={(e) => {
                setPoStatusFilter(e.target.value);
                setPoPage(1);
              }}
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
            >
              {PO_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st === 'all' ? 'All PO Statuses' : st.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
            <select
              value={poSort}
              onChange={(e) => setPoSort(e.target.value)}
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest PO Value</option>
              <option value="lowest">Lowest PO Value</option>
            </select>
          </div>

          {poLoading ? (
            <AdminTableSkeleton rows={6} />
          ) : pos.length === 0 ? (
            <AdminEmptyState
              icon={ClipboardList}
              title="No purchase orders found"
              description="Create a purchase order against an active supplier to manage procurement and goods receipt."
            />
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3">PO #</th>
                      <th className="px-4 py-3">Supplier</th>
                      <th className="px-4 py-3">Order / Expected</th>
                      <th className="px-4 py-3">Items (Rec / Ord)</th>
                      <th className="px-4 py-3">Total Value</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {pos.map((po) => {
                      const totalOrd = (po.items || []).reduce((s, i) => s + Number(i.orderedQuantity || 0), 0);
                      const totalRec = (po.items || []).reduce((s, i) => s + Number(i.receivedQuantity || 0), 0);
                      return (
                        <tr key={po.poNumber} className="hover:bg-surface-secondary/50">
                          <td className="px-4 py-3 font-mono font-bold">{po.poNumber}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold">{po.supplierSnapshot?.companyName}</p>
                            <p className="text-[11px] text-ink-secondary">{po.supplierSnapshot?.name}</p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-[11px]">
                            <p>{formatDateShort(po.orderDate)}</p>
                            <p className="text-ink-secondary">
                              Due: {formatDateShort(po.expectedDeliveryDate)}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-semibold">
                            {totalRec} / {totalOrd} units
                          </td>
                          <td className="px-4 py-3 font-bold">{formatInr(po.totalValueInr)}</td>
                          <td className="px-4 py-3">
                            <AdminStatusBadge status={po.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openPoDetail(po.poNumber)}
                              className="inline-flex items-center gap-1 rounded-lg bg-accent-yellow px-3 py-1.5 font-bold text-ink-primary hover:bg-[#CA9A06]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Manage
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {poMeta.totalPages > 1 && (
                <div className="flex justify-end gap-2 text-xs">
                  <button
                    type="button"
                    disabled={poPage <= 1}
                    onClick={() => setPoPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1 font-bold disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={poPage >= poMeta.totalPages}
                    onClick={() => setPoPage((p) => Math.min(poMeta.totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1 font-bold disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* TAB 3: SUPPLIER PERFORMANCE */}
      {activeTab === 'performance' && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Total POs</th>
                <th className="px-4 py-3">Total Purchase Value</th>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Pending</th>
                <th className="px-4 py-3">Delayed</th>
                <th className="px-4 py-3">Avg Delivery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(reports?.supplierPerformance || []).map((sp) => (
                <tr key={sp.supplierId}>
                  <td className="px-4 py-3 font-bold">{sp.companyName}</td>
                  <td className="px-4 py-3">{sp.totalPurchaseOrders}</td>
                  <td className="px-4 py-3 font-bold">{formatInr(sp.totalPurchaseValueInr)}</td>
                  <td className="px-4 py-3 text-emerald-700 font-semibold">{sp.ordersReceived}</td>
                  <td className="px-4 py-3">{sp.pendingDeliveries}</td>
                  <td className="px-4 py-3 text-red-700 font-semibold">{sp.delayedDeliveries}</td>
                  <td className="px-4 py-3">
                    {sp.averageDeliveryDays !== null ? `${sp.averageDeliveryDays} days` : 'Insufficient data'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: PURCHASE & GRN REPORTS */}
      {activeTab === 'reports' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-heading text-sm font-bold">
                <BarChart3 className="h-4 w-4 text-[#B45309]" />
                Product-Wise Purchase Quantities
              </h2>
              <CsvExportButton
                label="Export CSV"
                filename="aurea-po-product-report.csv"
                rows={reports?.productPurchaseQuantities || []}
                headers={[
                  { label: 'SKU', key: 'sku' },
                  { label: 'Product', key: 'productName' },
                  { label: 'Ordered Qty', key: 'orderedQuantity' },
                  { label: 'Received Qty', key: 'receivedQuantity' },
                  { label: 'Total Cost INR', key: 'totalCostInr' },
                ]}
              />
            </div>
            <div className="space-y-2 text-xs">
              {(reports?.productPurchaseQuantities || []).map((row) => (
                <div key={row.sku} className="flex justify-between border-b border-line pb-2">
                  <div>
                    <p className="font-semibold">{row.productName}</p>
                    <p className="font-mono text-[11px] text-ink-secondary">{row.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatInr(row.totalCostInr)}</p>
                    <p className="text-[11px] text-ink-secondary">
                      Rec {row.receivedQuantity} / Ord {row.orderedQuantity}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-heading text-sm font-bold">
                <PackageCheck className="h-4 w-4 text-[#B45309]" />
                Goods Received (GRN) Reports
              </h2>
              <CsvExportButton
                label="Export CSV"
                filename="aurea-grn-report.csv"
                rows={reports?.goodsReceivedReports || []}
                headers={[
                  { label: 'PO Number', key: 'poNumber' },
                  { label: 'Supplier', key: 'supplierName' },
                  { label: 'Invoice Ref', key: 'invoiceRef' },
                  { label: 'Units Received', key: 'totalUnitsReceived' },
                  { label: 'Flagged Missing Batch', key: 'missingBatchFlag' },
                  { label: 'Received At', key: 'receivedAt' },
                ]}
              />
            </div>
            <div className="space-y-2 text-xs">
              {(reports?.goodsReceivedReports || []).map((grn) => (
                <div key={grn.receiptKey} className="flex justify-between border-b border-line pb-2">
                  <div>
                    <p className="font-mono font-bold">
                      {grn.poNumber} · Inv {grn.invoiceRef}
                    </p>
                    <p className="text-[11px] text-ink-secondary">{grn.supplierName}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{grn.totalUnitsReceived} units</p>
                    {grn.missingBatchFlag && (
                      <span className="text-[10px] font-bold text-amber-700">
                        Flagged: Missing Batch/Expiry
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT SUPPLIER MODAL */}
      {supModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-heading text-lg font-bold">
                {editingSupplier ? `Edit Supplier (${editingSupplier.companyName})` : 'Add New Supplier'}
              </h2>
              <button type="button" onClick={() => setSupModalOpen(false)} className="rounded-lg p-1 hover:bg-surface-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSupplier} className="mt-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Supplier Name *"
                  value={supForm.name}
                  onChange={(e) => setSupForm((f) => ({ ...f, name: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  required
                  placeholder="Company / Legal Name *"
                  value={supForm.companyName}
                  onChange={(e) => setSupForm((f) => ({ ...f, companyName: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  required
                  placeholder="Contact Person *"
                  value={supForm.contactPerson}
                  onChange={(e) => setSupForm((f) => ({ ...f, contactPerson: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  required
                  type="email"
                  placeholder="Email *"
                  value={supForm.email}
                  onChange={(e) => setSupForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  required
                  placeholder="Phone *"
                  value={supForm.phone}
                  onChange={(e) => setSupForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  placeholder="GSTIN (15-char optional)"
                  value={supForm.gstin}
                  onChange={(e) => setSupForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))}
                  className="rounded-xl border border-line px-3 py-2 font-mono"
                />
                <select
                  value={supForm.supplierType}
                  onChange={(e) => setSupForm((f) => ({ ...f, supplierType: e.target.value }))}
                  className="rounded-xl border border-line bg-white px-3 py-2"
                >
                  {SUPPLIER_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select
                  value={supForm.paymentTerms}
                  onChange={(e) => setSupForm((f) => ({ ...f, paymentTerms: e.target.value }))}
                  className="rounded-xl border border-line bg-white px-3 py-2"
                >
                  {PAYMENT_TERMS.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
              <input
                placeholder="Supplied Brands (comma-separated, e.g. Optimum Nutrition, Dymatize)"
                value={supForm.suppliedBrandsText}
                onChange={(e) => setSupForm((f) => ({ ...f, suppliedBrandsText: e.target.value }))}
                className="w-full rounded-xl border border-line px-3 py-2"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  placeholder="City"
                  value={supForm.city}
                  onChange={(e) => setSupForm((f) => ({ ...f, city: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  placeholder="State"
                  value={supForm.state}
                  onChange={(e) => setSupForm((f) => ({ ...f, state: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
                <input
                  placeholder="Pincode"
                  value={supForm.pincode}
                  onChange={(e) => setSupForm((f) => ({ ...f, pincode: e.target.value }))}
                  className="rounded-xl border border-line px-3 py-2"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Supplier notes..."
                value={supForm.notes}
                onChange={(e) => setSupForm((f) => ({ ...f, notes: e.target.value }))}
                className="w-full rounded-xl border border-line px-3 py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSupModalOpen(false)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-surface-dark px-5 py-2 font-bold text-accent-yellow"
                >
                  {saving ? 'Saving...' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUPPLIER PERFORMANCE DETAIL MODAL */}
      {supDetailModal?.supplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold">{supDetailModal.supplier.companyName}</h2>
                <p className="text-xs text-ink-secondary">
                  {supDetailModal.supplier.contactPerson} · {supDetailModal.supplier.email}
                </p>
              </div>
              <button type="button" onClick={() => setSupDetailModal(null)} className="rounded-lg p-1 hover:bg-surface-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-surface-secondary p-3">
                <p className="text-ink-secondary">Total POs</p>
                <p className="font-heading text-lg font-bold">{supDetailModal.performance.totalPurchaseOrders}</p>
              </div>
              <div className="rounded-xl bg-surface-secondary p-3">
                <p className="text-ink-secondary">Purchase Value</p>
                <p className="font-heading text-lg font-bold">
                  {formatInr(supDetailModal.performance.totalPurchaseValueInr)}
                </p>
              </div>
              <div className="rounded-xl bg-surface-secondary p-3">
                <p className="text-ink-secondary">Avg Delivery</p>
                <p className="font-heading text-lg font-bold">
                  {supDetailModal.performance.averageDeliveryDays !== null
                    ? `${supDetailModal.performance.averageDeliveryDays}d`
                    : 'N/A'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE PO MODAL */}
      {poModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-heading text-lg font-bold">Create Purchase Order</h2>
              <button type="button" onClick={() => setPoModalOpen(false)} className="rounded-lg p-1 hover:bg-surface-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSavePo} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-bold">Active Supplier *</label>
                  <select
                    required
                    value={poForm.supplierId}
                    onChange={(e) => setPoForm((f) => ({ ...f, supplierId: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2"
                  >
                    <option value="">Select supplier...</option>
                    {suppliers
                      .filter((s) => s.status === 'active')
                      .map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.companyName}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold">Expected Delivery Date</label>
                  <input
                    type="date"
                    value={poForm.expectedDeliveryDate}
                    onChange={(e) =>
                      setPoForm((f) => ({ ...f, expectedDeliveryDate: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Initial Status</label>
                  <select
                    value={poForm.initialStatus}
                    onChange={(e) => setPoForm((f) => ({ ...f, initialStatus: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2"
                  >
                    <option value="draft">Save as Draft</option>
                    <option value="pending_approval">Submit for Approval</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-line p-4">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-bold">PO Line Items</span>
                  <button
                    type="button"
                    onClick={() => {
                      const first = skusCatalog[0];
                      setPoForm((f) => ({
                        ...f,
                        items: [
                          ...f.items,
                          {
                            skuComposite: first ? `${first.productSlug}::${first.sku}` : '',
                            productSlug: first?.productSlug || '',
                            sku: first?.sku || '',
                            orderedQuantity: 10,
                            unitCostInr: 1500,
                          },
                        ],
                      }));
                    }}
                    className="rounded-lg bg-accent-yellow px-3 py-1 font-bold"
                  >
                    + Add Line
                  </button>
                </div>
                {(poForm.items || []).map((line, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-12">
                    <select
                      value={line.skuComposite}
                      onChange={(e) => {
                        const next = [...poForm.items];
                        next[idx] = { ...next[idx], skuComposite: e.target.value };
                        setPoForm((f) => ({ ...f, items: next }));
                      }}
                      className="rounded-xl border border-line bg-white px-2.5 py-2 sm:col-span-6"
                    >
                      {skusCatalog.map((s) => (
                        <option key={s.sku} value={`${s.productSlug}::${s.sku}`}>
                          {s.sku} — {s.productName} ({s.flavour})
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Qty"
                      value={line.orderedQuantity}
                      onChange={(e) => {
                        const next = [...poForm.items];
                        next[idx] = { ...next[idx], orderedQuantity: e.target.value };
                        setPoForm((f) => ({ ...f, items: next }));
                      }}
                      className="rounded-xl border border-line px-2.5 py-2 sm:col-span-2"
                    />
                    <input
                      required
                      type="number"
                      min="0"
                      placeholder="Unit Cost INR"
                      value={line.unitCostInr}
                      onChange={(e) => {
                        const next = [...poForm.items];
                        next[idx] = { ...next[idx], unitCostInr: e.target.value };
                        setPoForm((f) => ({ ...f, items: next }));
                      }}
                      className="rounded-xl border border-line px-2.5 py-2 sm:col-span-3"
                    />
                    {poForm.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPoForm((f) => ({
                            ...f,
                            items: f.items.filter((_, i) => i !== idx),
                          }))
                        }
                        className="flex items-center justify-center text-red-600 sm:col-span-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-bold">Tax (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={poForm.taxAmountInr}
                    onChange={(e) => setPoForm((f) => ({ ...f, taxAmountInr: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Freight / Extra Charges (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={poForm.additionalChargesInr}
                    onChange={(e) =>
                      setPoForm((f) => ({ ...f, additionalChargesInr: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Notes</label>
                  <input
                    value={poForm.notes}
                    onChange={(e) => setPoForm((f) => ({ ...f, notes: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPoModalOpen(false)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-surface-dark px-5 py-2 font-bold text-accent-yellow"
                >
                  {saving ? 'Creating...' : 'Create Purchase Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PO DETAIL, WORKFLOW & GOODS RECEIPT (GRN) MODAL */}
      {poDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-ink-secondary">
                    {poDetailModal.poNumber}
                  </span>
                  <AdminStatusBadge status={poDetailModal.status} />
                </div>
                <h2 className="mt-1 font-heading text-xl font-bold">
                  {poDetailModal.supplierSnapshot?.companyName}
                </h2>
                <p className="text-xs text-ink-secondary">
                  Total: <strong>{formatInr(poDetailModal.totalValueInr)}</strong> · Ordered{' '}
                  {formatDateShort(poDetailModal.orderDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPoDetailModal(null)}
                className="rounded-lg p-1.5 hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Workflow Action Bar */}
            {canWrite && (
              <div className="mt-4 flex flex-wrap gap-2">
                {poDetailModal.status === 'draft' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handlePoTransition('submit')}
                    className="rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary"
                  >
                    Submit for Approval
                  </button>
                )}
                {poDetailModal.status === 'pending_approval' && isFullAdmin && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handlePoTransition('approve')}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      Approve PO
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handlePoTransition('reject')}
                      className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      Reject PO
                    </button>
                  </>
                )}
                {poDetailModal.status === 'approved' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handlePoTransition('send')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-surface-dark px-4 py-2 text-xs font-bold text-accent-yellow"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Mark Sent to Supplier
                  </button>
                )}
                {['draft', 'pending_approval', 'approved', 'sent_to_supplier'].includes(
                  poDetailModal.status
                ) && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handlePoTransition('cancel')}
                    className="rounded-xl border border-red-300 px-3 py-2 text-xs font-bold text-red-700"
                  >
                    Cancel PO
                  </button>
                )}
              </div>
            )}

            {/* PO Items Table */}
            <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">Ordered</th>
                    <th className="px-3 py-2">Received</th>
                    <th className="px-3 py-2">Unit Cost</th>
                    <th className="px-3 py-2 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(poDetailModal.items || []).map((item) => (
                    <tr key={item.sku}>
                      <td className="px-3 py-2 font-mono font-bold">{item.sku}</td>
                      <td className="px-3 py-2">{item.productName}</td>
                      <td className="px-3 py-2">{item.orderedQuantity}</td>
                      <td className="px-3 py-2 font-bold">{item.receivedQuantity || 0}</td>
                      <td className="px-3 py-2">{formatInr(item.unitCostInr)}</td>
                      <td className="px-3 py-2 text-right font-bold">{formatInr(item.lineTotalInr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Goods Received & Batch Integration Form */}
            {canWrite &&
              ['approved', 'sent_to_supplier', 'partially_received'].includes(poDetailModal.status) &&
              grnForm.items.length > 0 && (
                <form
                  onSubmit={handleReceiveGoods}
                  className="mt-5 space-y-3 rounded-2xl border border-accent-yellowSoft bg-accent-yellowLight/40 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading text-sm font-bold text-ink-primary">
                      Receive Goods &amp; Link Batches (GRN)
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] text-amber-900">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Lines missing batch # or expiry date will be flagged for review
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      required
                      value={grnForm.receiptKey}
                      onChange={(e) => setGrnForm((f) => ({ ...f, receiptKey: e.target.value }))}
                      placeholder="Unique Receipt Key *"
                      className="rounded-xl border border-line bg-white px-3 py-2 font-mono"
                    />
                    <input
                      required
                      value={grnForm.invoiceRef}
                      onChange={(e) => setGrnForm((f) => ({ ...f, invoiceRef: e.target.value }))}
                      placeholder="Supplier Invoice Ref # *"
                      className="rounded-xl border border-line bg-white px-3 py-2"
                    />
                    <input
                      value={grnForm.notes}
                      onChange={(e) => setGrnForm((f) => ({ ...f, notes: e.target.value }))}
                      placeholder="Delivery notes"
                      className="rounded-xl border border-line bg-white px-3 py-2"
                    />
                  </div>
                  {grnForm.items.map((item, idx) => (
                    <div
                      key={item.sku}
                      className="grid gap-2 rounded-xl border border-line bg-white p-3 sm:grid-cols-5"
                    >
                      <div className="sm:col-span-1">
                        <p className="font-mono font-bold">{item.sku}</p>
                        <p className="text-[11px] text-ink-secondary">Rem: {item.remaining}</p>
                      </div>
                      <input
                        type="number"
                        min="0"
                        max={item.remaining}
                        value={item.quantityReceived}
                        onChange={(e) => {
                          const next = [...grnForm.items];
                          next[idx] = { ...next[idx], quantityReceived: e.target.value };
                          setGrnForm((f) => ({ ...f, items: next }));
                        }}
                        placeholder="Qty Received"
                        className="rounded-lg border border-line px-2 py-1.5"
                      />
                      <input
                        value={item.batchNumber}
                        onChange={(e) => {
                          const next = [...grnForm.items];
                          next[idx] = { ...next[idx], batchNumber: e.target.value.toUpperCase() };
                          setGrnForm((f) => ({ ...f, items: next }));
                        }}
                        placeholder="Batch / Lot #"
                        className="rounded-lg border border-line px-2 py-1.5 font-mono"
                      />
                      <input
                        type="date"
                        value={item.mfgDate}
                        onChange={(e) => {
                          const next = [...grnForm.items];
                          next[idx] = { ...next[idx], mfgDate: e.target.value };
                          setGrnForm((f) => ({ ...f, items: next }));
                        }}
                        aria-label="Mfg date"
                        className="rounded-lg border border-line px-2 py-1.5"
                      />
                      <input
                        type="date"
                        value={item.expiryDate}
                        onChange={(e) => {
                          const next = [...grnForm.items];
                          next[idx] = { ...next[idx], expiryDate: e.target.value };
                          setGrnForm((f) => ({ ...f, items: next }));
                        }}
                        aria-label="Expiry date"
                        className="rounded-lg border border-line px-2 py-1.5"
                      />
                    </div>
                  ))}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-surface-dark px-5 py-2 font-bold text-accent-yellow"
                    >
                      {saving ? 'Recording...' : 'Record Goods Received'}
                    </button>
                  </div>
                </form>
              )}

            {/* Status History */}
            <div className="mt-4 space-y-2 text-xs">
              <p className="font-bold uppercase text-ink-secondary">PO Audit History</p>
              {(poDetailModal.statusHistory || []).map((h, i) => (
                <div key={i} className="flex justify-between rounded-xl bg-surface-secondary px-3 py-2">
                  <span>
                    <strong className="uppercase">{h.status?.replace(/_/g, ' ')}</strong> — {h.note} (
                    {h.actor?.name || 'Admin'})
                  </span>
                  <span className="text-ink-secondary">{formatDateShort(h.timestamp)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
