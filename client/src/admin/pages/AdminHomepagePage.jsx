import { useCallback, useEffect, useState } from 'react';
import { LayoutTemplate, Plus, Save, Trash2 } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import { AdminPageHeader, AdminTableSkeleton } from '../components/AdminPrimitives';

export default function AdminHomepagePage() {
  const { pushToast } = useAdminToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState([]);
  const [announcements, setAnnouncements] = useState('');
  const [banners, setBanners] = useState([]);
  const [bestSellers, setBestSellers] = useState(new Set());
  const [featured, setFeatured] = useState(new Set());
  const [newArrivals, setNewArrivals] = useState(new Set());

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hpRes, prodRes] = await Promise.all([
        adminApi.getHomepage(),
        adminApi.listProducts({ status: 'active' }),
      ]);
      const hp = hpRes.data || {};
      setAnnouncements((hp.announcementMessages || []).join('\n'));
      setBanners(hp.homepageBanners || []);
      setBestSellers(new Set(hp.bestSellerSlugs || []));
      setFeatured(new Set(hp.featuredSlugs || []));
      setNewArrivals(new Set(hp.newArrivalSlugs || []));
      setProducts(prodRes.data || []);
    } catch (err) {
      pushToast({ title: 'Failed to load homepage config', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleInSet = (setter, slug) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminApi.updateHomepage({
        announcementMessages: announcements
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        homepageBanners: banners,
        bestSellerSlugs: Array.from(bestSellers),
        featuredSlugs: Array.from(featured),
        newArrivalSlugs: Array.from(newArrivals),
      });
      pushToast({ title: 'Homepage updated', message: 'Banners, ticker, and product placements saved.' });
      loadData();
    } catch (err) {
      pushToast({ title: 'Save failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div>
        <AdminPageHeader title="Homepage Manager" />
        <AdminTableSkeleton rows={6} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <AdminPageHeader
        eyebrow="Merchandising"
        title="Homepage Manager"
        subtitle="Configure announcement ticker messages, promotional cards, and product showcase flags."
        actions={
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary hover:bg-[#CA9A06]"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Homepage Config'}
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
          <h2 className="font-heading text-base font-bold text-ink-primary">
            Announcement Ticker Messages
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">One uppercase message per line</p>
          <textarea
            rows={6}
            value={announcements}
            onChange={(e) => setAnnouncements(e.target.value)}
            className="mt-3 w-full rounded-xl border border-line bg-surface-secondary p-3 font-mono text-xs"
          />
        </div>

        <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-ink-primary">Promotional Banners</h2>
              <p className="text-xs text-ink-secondary">Configure cards displayed on the storefront homepage</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setBanners((b) => [
                  ...b,
                  {
                    id: `banner-${Date.now()}`,
                    eyebrow: 'Featured',
                    title: 'New Supplement Collection',
                    subtitle: 'Authentic sports nutrition formulas.',
                    ctaLabel: 'Shop Now',
                    ctaLink: '/shop',
                    theme: 'yellow',
                    isActive: true,
                  },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg bg-surface-dark px-2.5 py-1 text-xs font-bold text-accent-yellow"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Banner
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {banners.map((b, idx) => (
              <div key={b.id} className="space-y-2 rounded-xl border border-line bg-surface-secondary p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={b.title}
                    onChange={(e) => {
                      const next = [...banners];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setBanners(next);
                    }}
                    placeholder="Banner title"
                    className="flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 font-bold"
                  />
                  <select
                    value={b.theme}
                    onChange={(e) => {
                      const next = [...banners];
                      next[idx] = { ...next[idx], theme: e.target.value };
                      setBanners(next);
                    }}
                    className="rounded-lg border border-line bg-white px-2 py-1.5"
                  >
                    <option value="yellow">Yellow</option>
                    <option value="dark">Black</option>
                    <option value="light">White</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setBanners((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={b.subtitle}
                    onChange={(e) => {
                      const next = [...banners];
                      next[idx] = { ...next[idx], subtitle: e.target.value };
                      setBanners(next);
                    }}
                    placeholder="Subtitle"
                    className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                  />
                  <input
                    value={b.ctaLink}
                    onChange={(e) => {
                      const next = [...banners];
                      next[idx] = { ...next[idx], ctaLink: e.target.value };
                      setBanners(next);
                    }}
                    placeholder="/categories/whey-isolate"
                    className="rounded-lg border border-line bg-white px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Product Showcase Placement Matrix */}
      <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <LayoutTemplate className="h-4 w-4 text-[#B45309]" />
          <h2 className="font-heading text-base font-bold">Product Merchandising Placements</h2>
        </div>
        <div className="max-h-96 overflow-y-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5 text-center">Featured</th>
                <th className="px-4 py-2.5 text-center">Best Seller</th>
                <th className="px-4 py-2.5 text-center">New Arrival</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((p) => (
                <tr key={p.slug} className="hover:bg-surface-secondary/40">
                  <td className="px-4 py-2">
                    <span className="font-semibold text-ink-primary">{p.name}</span>
                    <span className="ml-2 text-[11px] text-ink-secondary">{p.brand?.name}</span>
                  </td>
                  <td className="px-4 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={featured.has(p.slug)}
                      onChange={() => toggleInSet(setFeatured, p.slug)}
                    />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={bestSellers.has(p.slug)}
                      onChange={() => toggleInSet(setBestSellers, p.slug)}
                    />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={newArrivals.has(p.slug)}
                      onChange={() => toggleInSet(setNewArrivals, p.slug)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </form>
  );
}
