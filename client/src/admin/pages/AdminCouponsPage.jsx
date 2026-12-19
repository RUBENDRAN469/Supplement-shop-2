import { useCallback, useEffect, useState } from 'react';
import { Plus, Tag, Trash2, X } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableSkeleton,
  formatDateShort,
  formatInr,
} from '../components/AdminPrimitives';

export default function AdminCouponsPage() {
  const { pushToast } = useAdminToast();
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listCoupons();
      setCoupons(res.data || []);
    } catch (err) {
      pushToast({ title: 'Failed to load coupons', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const openModal = (c = null) => {
    setEditing(c);
    setForm({
      code: c?.code || '',
      description: c?.description || '',
      discountType: c?.discountType || 'percent',
      discountValue: c?.discountValue ?? 10,
      minOrderInr: c?.minOrderInr ?? 1499,
      maxDiscountInr: c?.maxDiscountInr ?? 500,
      usageLimit: c?.usageLimit ?? 250,
      expiresAt: c?.expiresAt ? String(c.expiresAt).slice(0, 10) : '',
      isActive: c ? c.isActive !== false : true,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        discountValue: Number(form.discountValue),
        minOrderInr: Number(form.minOrderInr || 0),
        maxDiscountInr: Number(form.maxDiscountInr || 0),
        usageLimit: Number(form.usageLimit || 0),
        expiresAt: form.expiresAt || null,
      };
      if (editing) {
        await adminApi.updateCoupon(editing._id, payload);
        pushToast({ title: 'Coupon updated', message: payload.code });
      } else {
        await adminApi.createCoupon(payload);
        pushToast({ title: 'Coupon created', message: payload.code });
      }
      setModalOpen(false);
      loadCoupons();
    } catch (err) {
      pushToast({ title: 'Save failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c) => {
    try {
      await adminApi.deleteCoupon(c._id);
      pushToast({ title: 'Coupon deleted', message: c.code, type: 'info' });
      loadCoupons();
    } catch (err) {
      pushToast({ title: 'Delete failed', message: err.message, type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Promotions"
        title="Discount Coupons"
        subtitle="Create promo codes enforced on the backend during customer checkout."
        actions={
          <button
            type="button"
            onClick={() => openModal(null)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary hover:bg-[#CA9A06]"
          >
            <Plus className="h-4 w-4" />
            Create Coupon
          </button>
        }
      />

      {loading ? (
        <AdminTableSkeleton rows={5} />
      ) : coupons.length === 0 ? (
        <AdminEmptyState icon={Tag} title="No coupons configured" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((c) => (
            <div key={c._id} className="flex flex-col justify-between rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-surface-dark px-3 py-1 font-mono text-xs font-extrabold text-accent-yellow">
                    {c.code}
                  </span>
                  <AdminStatusBadge status={c.isActive ? 'active' : 'archived'} />
                </div>
                <p className="mt-3 font-heading text-lg font-bold text-ink-primary">
                  {c.discountType === 'percent' ? `${c.discountValue}% OFF` : `${formatInr(c.discountValue)} OFF`}
                </p>
                {c.description && <p className="mt-1 text-xs text-ink-secondary">{c.description}</p>}
                <div className="mt-3 space-y-1 text-[11px] text-ink-secondary">
                  <p>Min order: {formatInr(c.minOrderInr)}</p>
                  <p>Max discount: {c.maxDiscountInr > 0 ? formatInr(c.maxDiscountInr) : 'No cap'}</p>
                  <p>Usage: {c.usedCount || 0} / {c.usageLimit > 0 ? c.usageLimit : 'Unlimited'}</p>
                  <p>Expires: {c.expiresAt ? formatDateShort(c.expiresAt) : 'Never'}</p>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-line pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => openModal(c)}
                  className="rounded-lg border border-line px-3 py-1 font-bold hover:bg-surface-secondary"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1 font-bold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-heading text-lg font-bold">
                {editing ? `Edit ${editing.code}` : 'New Coupon'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 hover:bg-surface-secondary">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-bold">Coupon Code</label>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-mono uppercase"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-bold">Discount Type</label>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="flat">Flat Amount (INR)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold">Value</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.discountValue}
                    onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Min Order (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.minOrderInr}
                    onChange={(e) => setForm((f) => ({ ...f, minOrderInr: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Max Cap (INR, 0=none)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.maxDiscountInr}
                    onChange={(e) => setForm((f) => ({ ...f, maxDiscountInr: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Usage Limit (0=unlimited)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.usageLimit}
                    onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Expiry Date</label>
                  <input
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold">Description</label>
                <input
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                />
              </div>
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={Boolean(form.isActive)}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
                Active
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-accent-yellow px-5 py-2 font-bold text-ink-primary hover:bg-[#CA9A06]"
                >
                  {saving ? 'Saving...' : 'Save Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
