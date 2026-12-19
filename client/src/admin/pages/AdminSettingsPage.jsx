import { useCallback, useEffect, useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import { AdminPageHeader, AdminTableSkeleton } from '../components/AdminPrimitives';

export default function AdminSettingsPage() {
  const { pushToast } = useAdminToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    storeName: 'Aurea Nutrition',
    supportEmail: '',
    supportPhone: '',
    shippingChargeInr: 99,
    freeShippingThresholdInr: 1999,
    shippingConfigured: true,
    gstRatePercent: 18,
    gstIncludedInPrice: true,
    fssaiLicenseNumber: '',
    mandatoryDisclaimer: '',
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getSettings();
      if (res.data) {
        setForm({
          storeName: res.data.storeName || 'Aurea Nutrition',
          supportEmail: res.data.supportEmail || '',
          supportPhone: res.data.supportPhone || '',
          shippingChargeInr: res.data.shippingChargeInr ?? 99,
          freeShippingThresholdInr: res.data.freeShippingThresholdInr ?? 1999,
          shippingConfigured: res.data.shippingConfigured !== false,
          gstRatePercent: res.data.gstRatePercent ?? 18,
          gstIncludedInPrice: res.data.gstIncludedInPrice !== false,
          fssaiLicenseNumber: res.data.fssaiLicenseNumber || '',
          mandatoryDisclaimer: res.data.mandatoryDisclaimer || '',
        });
      }
    } catch (err) {
      pushToast({ title: 'Failed to load settings', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminApi.updateSettings({
        ...form,
        shippingChargeInr: Number(form.shippingChargeInr),
        freeShippingThresholdInr: Number(form.freeShippingThresholdInr),
        gstRatePercent: Number(form.gstRatePercent),
      });
      pushToast({
        title: 'Store settings saved',
        message: 'Shipping, GST, and FSSAI rules are now live on checkout.',
      });
    } catch (err) {
      pushToast({ title: 'Save failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div>
        <AdminPageHeader title="Store Settings" />
        <AdminTableSkeleton rows={5} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <AdminPageHeader
        eyebrow="Configuration"
        title="Store, Shipping, GST & FSSAI Settings"
        subtitle="Configure checkout shipping thresholds, GST rate calculation, support contacts, and statutory disclosures."
        actions={
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary hover:bg-[#CA9A06]"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-line bg-surface-primary p-5 text-xs shadow-sm">
          <div className="flex items-center gap-2 font-heading text-base font-bold">
            <Settings className="h-4 w-4 text-[#B45309]" />
            Shipping & GST Rules
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="font-bold">Standard Shipping Fee (INR)</label>
              <input
                type="number"
                min="0"
                value={form.shippingChargeInr}
                onChange={(e) => setForm((f) => ({ ...f, shippingChargeInr: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
            <div>
              <label className="font-bold">Free Shipping Threshold (INR)</label>
              <input
                type="number"
                min="0"
                value={form.freeShippingThresholdInr}
                onChange={(e) =>
                  setForm((f) => ({ ...f, freeShippingThresholdInr: e.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={Boolean(form.shippingConfigured)}
              onChange={(e) => setForm((f) => ({ ...f, shippingConfigured: e.target.checked }))}
            />
            Apply shipping rules at customer checkout
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="font-bold">Applicable GST Rate (%)</label>
              <input
                type="number"
                min="0"
                max="28"
                value={form.gstRatePercent}
                onChange={(e) => setForm((f) => ({ ...f, gstRatePercent: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={Boolean(form.gstIncludedInPrice)}
                  onChange={(e) => setForm((f) => ({ ...f, gstIncludedInPrice: e.target.checked }))}
                />
                Product prices are GST-inclusive
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-line bg-surface-primary p-5 text-xs shadow-sm">
          <h2 className="font-heading text-base font-bold">Store Identity & FSSAI Compliance</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="font-bold">Store Name</label>
              <input
                value={form.storeName}
                onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
            <div>
              <label className="font-bold">FSSAI Central / State Licence</label>
              <input
                value={form.fssaiLicenseNumber}
                onChange={(e) => setForm((f) => ({ ...f, fssaiLicenseNumber: e.target.value }))}
                placeholder="14-digit FSSAI Lic. No."
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
            <div>
              <label className="font-bold">Support Email</label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm((f) => ({ ...f, supportEmail: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
            <div>
              <label className="font-bold">Support Phone</label>
              <input
                value={form.supportPhone}
                onChange={(e) => setForm((f) => ({ ...f, supportPhone: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-line px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="font-bold">Mandatory Supplement Disclaimer</label>
            <textarea
              rows={3}
              value={form.mandatoryDisclaimer}
              onChange={(e) => setForm((f) => ({ ...f, mandatoryDisclaimer: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2"
            />
          </div>
        </div>
      </div>
    </form>
  );
}
