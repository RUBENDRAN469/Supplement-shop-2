import { useCallback, useEffect, useState } from 'react';
import { Award, Plus, Upload, X } from 'lucide-react';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableSkeleton,
} from '../components/AdminPrimitives';

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Only JPEG, PNG, and WebP images are supported.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('Image size must be 5 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export default function AdminTaxonomyPage() {
  const { pushToast } = useAdminToast();
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('brands');
  const [modalMode, setModalMode] = useState(null); // { type: 'brand'|'category', item }
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadTaxonomy = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getTaxonomy();
      setBrands(res.data?.brands || []);
      setCategories(
        [...(res.data?.categories || [])].sort(
          (a, b) => Number(a.displayOrder ?? 0) - Number(b.displayOrder ?? 0)
        )
      );
    } catch (err) {
      pushToast({ title: 'Failed to load taxonomy', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadTaxonomy();
  }, [loadTaxonomy]);

  const openModal = (type, item = null) => {
    setModalMode({ type, item });
    if (type === 'brand') {
      setForm({
        name: item?.name || '',
        slug: item?.slug || '',
        countryOfOrigin: item?.countryOfOrigin || 'India',
        tagline: item?.tagline || '',
        description: item?.description || '',
        logoUrl: item?.logoUrl || '',
        logoAlt: item?.logoAlt || item?.name || '',
        isHouseBrand: Boolean(item?.isHouseBrand),
        isActive: item ? item.isActive !== false : true,
      });
    } else {
      setForm({
        name: item?.name || '',
        slug: item?.slug || '',
        description: item?.description || '',
        displayOrder: item?.displayOrder ?? categories.length + 1,
        imageUrl: item?.image?.url || '',
        imageAlt: item?.image?.alt || '',
        isActive: item ? item.isActive !== false : true,
      });
    }
  };

  const handleImageFileUpload = async (e, folder, fieldKey) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      const res = await adminApi.uploadMedia({
        dataUrl,
        folder,
        publicIdHint: form.slug || form.name || folder,
      });
      setForm((f) => ({ ...f, [fieldKey]: res.data.url }));
      pushToast({ title: 'Image uploaded', message: 'Saved to persistent Cloudinary storage.' });
    } catch (err) {
      pushToast({ title: 'Upload unavailable', message: err.message, type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode.type === 'brand') {
        const brandPayload = {
          name: form.name,
          slug: form.slug,
          countryOfOrigin: form.countryOfOrigin,
          tagline: form.tagline || '',
          description: form.description,
          logoUrl: form.logoUrl || '',
          logoAlt: form.logoAlt || form.name,
          isHouseBrand: Boolean(form.isHouseBrand),
          isActive: Boolean(form.isActive),
        };
        if (modalMode.item) {
          await adminApi.updateBrand(modalMode.item.slug, brandPayload);
        } else {
          await adminApi.createBrand(brandPayload);
        }
      } else {
        const catPayload = {
          name: form.name,
          slug: form.slug,
          description: form.description,
          displayOrder: Number(form.displayOrder || 0),
          image: {
            url: form.imageUrl,
            alt: form.imageAlt || form.name,
            isPlaceholder: false,
            sourceType: 'official_brand',
          },
          isActive: Boolean(form.isActive),
        };
        if (modalMode.item) {
          await adminApi.updateCategory(modalMode.item.slug, catPayload);
        } else {
          await adminApi.createCategory(catPayload);
        }
      }
      pushToast({ title: 'Saved', message: `${modalMode.type} record updated.` });
      setModalMode(null);
      loadTaxonomy();
    } catch (err) {
      pushToast({ title: 'Save failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalogue Structure"
        title="Categories & Brands"
        subtitle="Manage supplement categories, display order, logos, and verified global/Indian brands."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openModal('brand', null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent-yellow px-3.5 py-2 text-xs font-bold text-ink-primary hover:bg-[#CA9A06]"
            >
              <Plus className="h-4 w-4" />
              New Brand
            </button>
            <button
              type="button"
              onClick={() => openModal('category', null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-surface-dark px-3.5 py-2 text-xs font-bold text-accent-yellow hover:bg-black"
            >
              <Plus className="h-4 w-4" />
              New Category
            </button>
          </div>
        }
      />

      <div className="inline-flex rounded-xl border border-line bg-surface-primary p-1">
        <button
          type="button"
          onClick={() => setTab('brands')}
          className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
            tab === 'brands' ? 'bg-accent-yellow text-ink-primary' : 'text-ink-secondary'
          }`}
        >
          Brands ({brands.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
            tab === 'categories' ? 'bg-accent-yellow text-ink-primary' : 'text-ink-secondary'
          }`}
        >
          Categories ({categories.length})
        </button>
      </div>

      {loading ? (
        <AdminTableSkeleton rows={6} />
      ) : tab === 'brands' ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Origin</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {brands.map((b) => (
                <tr key={b.slug} className="hover:bg-surface-secondary/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {b.logoUrl ? (
                        <img
                          src={b.logoUrl}
                          alt={b.logoAlt || b.name}
                          className="h-9 w-12 shrink-0 rounded-lg border border-line bg-white object-contain p-1"
                        />
                      ) : (
                        <span className="inline-flex h-9 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-secondary font-heading text-[10px] font-bold text-ink-secondary">
                          {b.name?.slice(0, 3).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <p className="font-bold text-ink-primary">{b.name}</p>
                        <p className="font-mono text-[11px] text-ink-secondary">{b.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{b.countryOfOrigin}</td>
                  <td className="px-4 py-3 font-semibold">{b.productCount || 0}</td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={b.isActive !== false ? 'active' : 'archived'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openModal('brand', b)}
                      className="rounded-lg border border-line px-3 py-1 text-xs font-bold hover:bg-surface-secondary"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div
              key={c.slug}
              className="flex flex-col justify-between rounded-2xl border border-line bg-surface-primary p-4 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <img
                  src={c.image?.url}
                  alt={c.image?.alt || c.name}
                  className="h-14 w-14 shrink-0 rounded-xl border border-line bg-white object-contain p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-heading text-sm font-bold text-ink-primary">
                      {c.name}
                    </h3>
                    <AdminStatusBadge status={c.isActive !== false ? 'active' : 'archived'} />
                  </div>
                  <p className="font-mono text-[11px] text-ink-secondary">
                    Order #{c.displayOrder} · {c.productCount || 0} products
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">{c.description}</p>
                </div>
              </div>
              <div className="mt-3 flex justify-end border-t border-line pt-2.5">
                <button
                  type="button"
                  onClick={() => openModal('category', c)}
                  className="rounded-lg border border-line px-3 py-1 text-xs font-bold hover:bg-surface-secondary"
                >
                  Edit Category
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-[#B45309]" />
                <h2 className="font-heading text-lg font-bold">
                  {modalMode.item ? 'Edit' : 'Add'}{' '}
                  {modalMode.type === 'brand' ? 'Brand' : 'Category'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-bold">Name</label>
                  <input
                    required
                    value={form.name || ''}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold">Slug</label>
                  <input
                    required
                    disabled={Boolean(modalMode.item)}
                    value={form.slug || ''}
                    onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 disabled:bg-surface-secondary"
                  />
                </div>
              </div>

              {modalMode.type === 'brand' ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="font-bold">Country of Origin</label>
                      <input
                        required
                        value={form.countryOfOrigin || ''}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, countryOfOrigin: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Tagline</label>
                      <input
                        value={form.tagline || ''}
                        onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="font-bold">Brand Logo URL (optional)</label>
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] font-bold hover:bg-surface-secondary">
                        <Upload className="h-3 w-3" />
                        {uploading ? 'Uploading...' : 'Upload Logo'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploading}
                          onChange={(e) => handleImageFileUpload(e, 'brands', 'logoUrl')}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      type="url"
                      value={form.logoUrl || ''}
                      onChange={(e) => setForm((f) => ({ ...f, logoUrl: e.target.value }))}
                      placeholder="https://..."
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="font-bold">Display Order</label>
                      <input
                        type="number"
                        value={form.displayOrder ?? 0}
                        onChange={(e) => setForm((f) => ({ ...f, displayOrder: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Image Alt Text</label>
                      <input
                        required
                        value={form.imageAlt || ''}
                        onChange={(e) => setForm((f) => ({ ...f, imageAlt: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="font-bold">Category Image URL</label>
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] font-bold hover:bg-surface-secondary">
                        <Upload className="h-3 w-3" />
                        {uploading ? 'Uploading...' : 'Upload Image'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploading}
                          onChange={(e) => handleImageFileUpload(e, 'categories', 'imageUrl')}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      type="url"
                      required
                      value={form.imageUrl || ''}
                      onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="font-bold">Description</label>
                <textarea
                  rows={3}
                  required
                  value={form.description || ''}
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
                Active on Storefront
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-line px-4 py-2 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-accent-yellow px-5 py-2 font-bold text-ink-primary hover:bg-[#CA9A06]"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
