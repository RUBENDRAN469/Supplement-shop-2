import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Layers,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import ProductImage from '@/components/common/ProductImage';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import { parseCsvText } from '../components/AdminCsvUtils';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableSkeleton,
  CsvExportButton,
  formatDateShort,
  formatInr,
} from '../components/AdminPrimitives';

const FORM_FACTORS = ['tub', 'pouch', 'jar', 'bottle', 'canister', 'sachet-box'];

const FORM_TABS = [
  { id: 'basic', label: '1. Basic & Images' },
  { id: 'variants', label: '2. Variants & SKUs' },
  { id: 'supplement', label: '3. Supplement & Labels' },
  { id: 'authenticity', label: '4. Authenticity & Bundle' },
];

const EMPTY_VARIANT = () => ({
  sku: '',
  variantName: 'Double Rich Chocolate – 1 kg',
  flavour: 'Double Rich Chocolate',
  sizeLabel: '1 kg',
  weightGrams: 1000,
  priceInr: 2499,
  mrpInr: 2999,
  stock: 10,
  lowStockThreshold: 5,
  imageUrl: '',
});

const EMPTY_IMAGE = () => ({
  url: '',
  alt: '',
  angle: 'front',
  isPrimary: false,
  isPlaceholder: false,
  sourceType: 'official_brand',
  width: 1000,
  height: 1000,
});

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

function getStockAvailabilityStatus(product) {
  const vars = product.variants || [];
  if (vars.length === 0) return 'out_of_stock';
  const total = vars.reduce((s, v) => s + Number(v.stock || 0), 0);
  if (total <= 0) return 'out_of_stock';
  if (vars.some((v) => Number(v.stock || 0) > 0 && Number(v.stock || 0) <= Number(v.lowStockThreshold ?? 5))) {
    return 'low_stock';
  }
  return 'in_stock';
}

export default function AdminProductsPage() {
  const { admin } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const isFullAdmin = admin?.role === 'admin';

  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0, totalSkus: 0 });
  const [allActiveSkus, setAllActiveSkus] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters, sorting, pagination
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [bundleFilter, setBundleFilter] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  // Modals
  const [viewingProduct, setViewingProduct] = useState(null);
  const [editingSlug, setEditingSlug] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [formTab, setFormTab] = useState('basic');
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // CSV Preview state
  const [csvImportState, setCsvImportState] = useState(null);
  const [csvConfirmOverwrite, setCsvConfirmOverwrite] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, taxRes, skuRes] = await Promise.all([
        adminApi.listProducts({
          search,
          category: categoryFilter,
          brand: brandFilter,
          availability: availabilityFilter,
          status: statusFilter,
          isBundle: bundleFilter,
          sort,
          page,
          limit: 15,
        }),
        adminApi.getTaxonomy(),
        adminApi.listProducts({ status: 'active' }),
      ]);
      setProducts(prodRes.data || []);
      setMeta(prodRes.meta || { page: 1, totalPages: 1, total: (prodRes.data || []).length, totalSkus: 0 });
      setBrands(taxRes.data?.brands || []);
      setCategories(taxRes.data?.categories || []);
      const flatSkus = [];
      for (const p of skuRes.data || []) {
        for (const v of p.variants || []) {
          flatSkus.push({
            sku: v.sku,
            productName: p.name,
            productSlug: p.slug,
            flavour: v.flavour,
            sizeLabel: v.sizeLabel,
            priceInr: Number(v.priceInr || 0),
            stock: Number(v.stock || 0),
          });
        }
      }
      setAllActiveSkus(flatSkus);
    } catch (err) {
      pushToast({ title: 'Failed to load products', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, brandFilter, availabilityFilter, statusFilter, bundleFilter, sort, page, pushToast]);

  useEffect(() => {
    const t = window.setTimeout(loadAll, 180);
    return () => window.clearTimeout(t);
  }, [loadAll]);

  const openModal = (prod = null) => {
    setEditingSlug(prod ? prod.slug : null);
    setFormTab('basic');
    const existingImages =
      prod?.images?.length > 0
        ? prod.images.map((img, i) => ({ ...EMPTY_IMAGE(), ...img, isPrimary: i === 0 || Boolean(img.isPrimary) }))
        : [{ ...EMPTY_IMAGE(), isPrimary: true }];

    setForm({
      name: prod?.name || '',
      slug: prod?.slug || '',
      brandSlug: prod?.brand?.slug || brands[0]?.slug || '',
      categorySlug: prod?.category?.slug || categories[0]?.slug || '',
      formFactor: prod?.formFactor || 'tub',
      shortDescription: prod?.shortDescription || '',
      description: prod?.description || '',
      images: existingImages,
      isActive: prod ? prod.isActive !== false : true,
      isFeatured: Boolean(prod?.isFeatured),
      isBestSeller: Boolean(prod?.isBestSeller),
      isNewArrival: Boolean(prod?.isNewArrival),
      isDetailsVerified: Boolean(prod?.isDetailsVerified),
      verificationNotes: prod?.verificationNotes || '',
      verifiedAt: prod?.verifiedAt || null,
      verifiedBy: prod?.verifiedBy || '',
      manufacturerName: prod?.manufacturerInfo?.name || '',
      manufacturerCountry: prod?.manufacturerInfo?.countryOfOrigin || '',
      manufacturerWebsite: prod?.manufacturerInfo?.website || '',
      keyFeaturesText: Array.isArray(prod?.keyFeatures) ? prod.keyFeatures.join('\n') : '',
      fssaiLicense: prod?.fssaiLicense || '',
      ingredients: prod?.ingredients || '',
      allergens: prod?.allergens || '',
      usageDirections: prod?.usageDirections || '',
      storageInstructions: prod?.storageInstructions || '',
      warnings: prod?.warnings || '',
      complianceNotice:
        prod?.complianceNotice ||
        'Refer to the physical product packaging for official manufacturer ingredients, allergen declarations, FSSAI details, and usage directions.',
      servingSize: prod?.servingInfo?.servingSize || '',
      servingsPerContainer: prod?.servingInfo?.servingsPerContainer ?? '',
      nutritionFacts: Array.isArray(prod?.nutritionFacts) ? prod.nutritionFacts : [],
      supplierName: prod?.supplierInfo?.name || '',
      distributorName: prod?.supplierInfo?.distributorName || '',
      supplierContact: prod?.supplierInfo?.contact || '',
      supplierInvoiceRef: prod?.supplierInfo?.invoiceRef || '',
      isBundle: Boolean(prod?.isBundle),
      bundleItems: Array.isArray(prod?.bundleItems) ? prod.bundleItems : [],
      selectedBundleSku: '',
      variants:
        prod?.variants?.length > 0
          ? prod.variants.map((v) => ({
              sku: v.sku,
              variantName: v.variantName || `${v.flavour} – ${v.sizeLabel}`,
              flavour: v.flavour,
              sizeLabel: v.sizeLabel,
              weightGrams: v.weightGrams ?? '',
              priceInr: v.priceInr,
              mrpInr: v.mrpInr,
              stock: v.stock,
              lowStockThreshold: v.lowStockThreshold ?? 5,
              imageUrl: v.images?.[0]?.url || existingImages[0]?.url || '',
            }))
          : [EMPTY_VARIANT()],
    });
    setModalOpen(true);
  };

  const handleUploadGalleryFile = async (e, targetType, targetIndex = 0) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImage(true);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      const res = await adminApi.uploadMedia({
        dataUrl,
        folder: form.isBundle ? 'bundles' : 'products',
        publicIdHint: form.slug || form.name || 'supplement',
      });
      if (targetType === 'gallery') {
        setForm((f) => {
          const next = [...f.images];
          next[targetIndex] = {
            ...next[targetIndex],
            url: res.data.url,
            alt: next[targetIndex].alt || `${f.name || 'Product'} image ${targetIndex + 1}`,
          };
          return { ...f, images: next };
        });
      } else {
        setForm((f) => {
          const next = [...f.variants];
          next[targetIndex] = { ...next[targetIndex], imageUrl: res.data.url };
          return { ...f, variants: next };
        });
      }
      pushToast({ title: 'Image uploaded', message: 'Cloudinary URL attached cleanly.' });
    } catch (err) {
      pushToast({ title: 'Upload unavailable', message: err.message, type: 'error' });
    } finally {
      setUploadingImage(false);
    }
  };

  const moveImage = (idx, dir) => {
    setForm((f) => {
      const target = idx + dir;
      if (target < 0 || target >= f.images.length) return f;
      const next = [...f.images];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return {
        ...f,
        images: next.map((img, i) => ({ ...img, isPrimary: i === 0 })),
      };
    });
  };

  const addBundleSkuItem = () => {
    if (!form.selectedBundleSku) return;
    const match = allActiveSkus.find((s) => s.sku === form.selectedBundleSku);
    if (!match) return;
    setForm((f) => {
      const existing = f.bundleItems.find((b) => b.sku === match.sku);
      if (existing) {
        return {
          ...f,
          bundleItems: f.bundleItems.map((b) =>
            b.sku === match.sku ? { ...b, quantity: Number(b.quantity || 1) + 1 } : b
          ),
        };
      }
      return {
        ...f,
        bundleItems: [
          ...f.bundleItems,
          { sku: match.sku, productName: `${match.productName} (${match.flavour})`, quantity: 1 },
        ],
        selectedBundleSku: '',
      };
    });
  };

  const combinedBundleOriginalPrice = (form.bundleItems || []).reduce((sum, bi) => {
    const match = allActiveSkus.find((s) => s.sku === bi.sku);
    return sum + Number(match?.priceInr || 0) * Number(bi.quantity || 1);
  }, 0);

  const handleSave = async (e) => {
    e.preventDefault();
    const seenSkus = new Set();
    for (const v of form.variants || []) {
      const sku = String(v.sku || '').trim().toUpperCase();
      if (!sku) {
        pushToast({ title: 'SKU required', message: 'Every variant must have a SKU.', type: 'error' });
        setFormTab('variants');
        return;
      }
      if (seenSkus.has(sku)) {
        pushToast({
          title: 'Duplicate SKU',
          message: `SKU ${sku} is duplicated across variants.`,
          type: 'error',
        });
        setFormTab('variants');
        return;
      }
      seenSkus.add(sku);
      if (Number(v.priceInr) > Number(v.mrpInr)) {
        pushToast({
          title: 'Invalid Price',
          message: `Variant ${sku}: Selling price cannot exceed MRP.`,
          type: 'error',
        });
        setFormTab('variants');
        return;
      }
    }

    const cleanImages = (form.images || [])
      .filter((img) => String(img.url || '').trim())
      .map((img, i) => ({
        url: String(img.url).trim(),
        alt: String(img.alt || `${form.name} image ${i + 1}`).trim(),
        angle: img.angle || (i === 0 ? 'front' : 'side'),
        isPrimary: i === 0,
        isPlaceholder: false,
        sourceType: img.sourceType || 'official_brand',
        width: 1000,
        height: 1000,
      }));

    if (cleanImages.length === 0) {
      pushToast({
        title: 'Product image required',
        message: 'Provide at least one valid product image URL or upload.',
        type: 'error',
      });
      setFormTab('basic');
      return;
    }

    setSaving(true);
    try {
      const keyFeatures = String(form.keyFeaturesText || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const payload = {
        name: form.name,
        slug: form.slug,
        brandSlug: form.brandSlug,
        categorySlug: form.categorySlug,
        formFactor: form.formFactor,
        shortDescription: form.shortDescription,
        description: form.description,
        isActive: Boolean(form.isActive),
        isFeatured: Boolean(form.isFeatured),
        isBestSeller: Boolean(form.isBestSeller),
        isNewArrival: Boolean(form.isNewArrival),
        isDetailsVerified: Boolean(form.isDetailsVerified),
        verificationNotes: form.verificationNotes || '',
        keyFeatures: keyFeatures.length > 0 ? keyFeatures : undefined,
        fssaiLicense: form.fssaiLicense,
        ingredients: form.ingredients,
        allergens: form.allergens,
        usageDirections: form.usageDirections,
        storageInstructions: form.storageInstructions,
        warnings: form.warnings,
        complianceNotice: form.complianceNotice,
        manufacturerInfo: {
          name: form.manufacturerName || '',
          countryOfOrigin: form.manufacturerCountry || '',
          website: form.manufacturerWebsite || '',
        },
        servingInfo: {
          servingSize: form.servingSize || '',
          servingsPerContainer:
            form.servingsPerContainer !== '' ? Number(form.servingsPerContainer) : undefined,
        },
        nutritionFacts: (form.nutritionFacts || []).filter(
          (n) => n.nutrient?.trim() && n.amountPerServing?.trim()
        ),
        supplierInfo: {
          name: form.supplierName || '',
          distributorName: form.distributorName || '',
          contact: form.supplierContact || '',
          invoiceRef: form.supplierInvoiceRef || '',
        },
        isBundle: Boolean(form.isBundle),
        bundleOriginalPriceInr: combinedBundleOriginalPrice,
        bundleItems: form.isBundle ? form.bundleItems : [],
        images: cleanImages,
        variants: form.variants.map((v) => ({
          sku: String(v.sku).trim().toUpperCase(),
          variantName: String(v.variantName || `${v.flavour} – ${v.sizeLabel}`).trim(),
          flavour: v.flavour,
          sizeLabel: v.sizeLabel,
          weightGrams: v.weightGrams !== '' ? Number(v.weightGrams) : undefined,
          priceInr: Number(v.priceInr),
          mrpInr: Number(v.mrpInr),
          stock: Number(v.stock),
          lowStockThreshold: Number(v.lowStockThreshold || 5),
          images: [
            {
              url: v.imageUrl || cleanImages[0].url,
              alt: `${form.name} ${v.flavour} ${v.sizeLabel}`,
              angle: 'variant',
              isPrimary: true,
              isPlaceholder: false,
              sourceType: 'official_brand',
              width: 1000,
              height: 1000,
            },
          ],
        })),
      };

      if (editingSlug) {
        await adminApi.updateProduct(editingSlug, payload);
        pushToast({ title: 'Product updated', message: `${form.name} saved cleanly.` });
      } else {
        await adminApi.createProduct(payload);
        pushToast({ title: 'Product created', message: `${form.name} added to catalog.` });
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      pushToast({ title: 'Save failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (prod) => {
    const nextActive = prod.isActive === false;
    const confirmed = window.confirm(
      `${nextActive ? 'Restore' : 'Archive'} "${prod.name}"? ${
        nextActive ? 'It will become visible on the storefront.' : 'It will be hidden from customers while preserving order history.'
      }`
    );
    if (!confirmed) return;

    try {
      await adminApi.toggleArchiveProduct(prod.slug, nextActive);
      pushToast({
        title: nextActive ? 'Product restored' : 'Product archived',
        message: prod.name,
      });
      loadAll();
    } catch (err) {
      pushToast({ title: 'Action failed', message: err.message, type: 'error' });
    }
  };

  const handleCsvFileSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCsvText(text);
      if (rows.length === 0) {
        pushToast({ title: 'Empty CSV', message: 'No data rows found in file.', type: 'error' });
        return;
      }
      const res = await adminApi.importProductsCsv(rows, { dryRun: true });
      setCsvConfirmOverwrite(false);
      setCsvImportState({ rows, ...res.data });
    } catch (err) {
      pushToast({ title: 'CSV preview failed', message: err.message, type: 'error' });
    }
  };

  const handleConfirmCsvImport = async () => {
    if (!csvImportState) return;
    setImportingCsv(true);
    try {
      const res = await adminApi.importProductsCsv(csvImportState.rows, {
        dryRun: false,
        confirmOverwrite: csvConfirmOverwrite,
      });
      pushToast({
        title: 'CSV import applied',
        message: `Created: ${res.data.createdCount}, Updated: ${res.data.updatedCount}, Errors: ${res.data.errors?.length || 0}`,
      });
      setCsvImportState(null);
      loadAll();
    } catch (err) {
      pushToast({ title: 'CSV import blocked', message: err.message, type: 'error' });
    } finally {
      setImportingCsv(false);
    }
  };

  const flatExportRows = products.flatMap((p) =>
    (p.variants || []).map((v) => ({
      slug: p.slug,
      name: p.name,
      brand: p.brand?.name || '',
      brandSlug: p.brand?.slug || '',
      category: p.category?.name || '',
      categorySlug: p.category?.slug || '',
      formFactor: p.formFactor,
      sku: v.sku,
      variantName: v.variantName || `${v.flavour} – ${v.sizeLabel}`,
      flavour: v.flavour,
      sizeLabel: v.sizeLabel,
      priceInr: v.priceInr,
      mrpInr: v.mrpInr,
      stock: v.stock,
      isActive: p.isActive !== false ? 'true' : 'false',
      imageUrl: v.images?.[0]?.url || p.images?.[0]?.url || '',
    }))
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Catalogue & SKUs"
        title="Products, Variants & Bundles"
        subtitle={`${meta.total ?? products.length} products · ${meta.totalSkus ?? 0} total SKUs across genuine brands and verified supplement labels.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CsvExportButton
              filename="aurea-products-export.csv"
              rows={flatExportRows}
              headers={[
                { label: 'slug', key: 'slug' },
                { label: 'name', key: 'name' },
                { label: 'brand', key: 'brand' },
                { label: 'brandSlug', key: 'brandSlug' },
                { label: 'category', key: 'category' },
                { label: 'categorySlug', key: 'categorySlug' },
                { label: 'sku', key: 'sku' },
                { label: 'variantName', key: 'variantName' },
                { label: 'flavour', key: 'flavour' },
                { label: 'sizeLabel', key: 'sizeLabel' },
                { label: 'priceInr', key: 'priceInr' },
                { label: 'mrpInr', key: 'mrpInr' },
                { label: 'stock', key: 'stock' },
                { label: 'formFactor', key: 'formFactor' },
                { label: 'isActive', key: 'isActive' },
                { label: 'imageUrl', key: 'imageUrl' },
              ]}
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface-primary px-3.5 py-2 text-xs font-bold hover:bg-surface-secondary">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import CSV
              <input type="file" accept=".csv" onChange={handleCsvFileSelect} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => openModal(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary shadow-sm hover:bg-[#CA9A06]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Product
            </button>
          </div>
        }
      />

      {/* Search, Category, Brand, Availability, Sort Filters */}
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
            placeholder="Search product name, brand, or SKU..."
            aria-label="Search products"
            className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-xs outline-none focus:border-ink-primary"
          />
        </div>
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
          value={availabilityFilter}
          onChange={(e) => {
            setAvailabilityFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by availability"
          className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
        >
          <option value="">All Stock States</option>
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
          aria-label="Sort products"
          className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none"
        >
          <option value="newest">Newest Updated</option>
          <option value="name_asc">Name: A to Z</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {/* Status & Bundle Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line bg-surface-primary p-1 text-xs">
          {[
            { id: 'all', label: 'All Status' },
            { id: 'active', label: 'Active' },
            { id: 'archived', label: 'Archived' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setStatusFilter(st.id);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 font-bold ${
                statusFilter === st.id ? 'bg-accent-yellow text-ink-primary' : 'text-ink-secondary'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl border border-line bg-surface-primary p-1 text-xs">
          {[
            { id: '', label: 'All Types' },
            { id: 'false', label: 'Single Products' },
            { id: 'true', label: 'Bundles / Stacks' },
          ].map((bt) => (
            <button
              key={bt.id || 'all-types'}
              type="button"
              onClick={() => {
                setBundleFilter(bt.id);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold ${
                bundleFilter === bt.id ? 'bg-surface-dark text-accent-yellow' : 'text-ink-secondary'
              }`}
            >
              {bt.id === 'true' && <Layers className="h-3 w-3" aria-hidden="true" />}
              {bt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <AdminTableSkeleton rows={8} />
      ) : products.length === 0 ? (
        <AdminEmptyState
          icon={Package}
          title="No products match the current filters"
          description="Try clearing search/category/brand filters or create a new genuine product."
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Brand / Category</th>
                  <th className="px-4 py-3">Primary SKU &amp; Variants</th>
                  <th className="px-4 py-3">Price / MRP</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Featured / Flags</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((p) => {
                  const firstVar = p.variants?.[0] || { priceInr: 0, mrpInr: 0, sku: '—' };
                  const totalStock = (p.variants || []).reduce((s, v) => s + Number(v.stock || 0), 0);
                  const avail = getStockAvailabilityStatus(p);
                  return (
                    <tr key={p.slug} className="hover:bg-surface-secondary/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-line bg-white">
                            <ProductImage
                              src={p.images?.[0]?.url}
                              alt={p.name}
                              compact
                              showFrame={false}
                              preset="thumbnail"
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="line-clamp-1 font-bold text-ink-primary">{p.name}</p>
                            <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                              {p.isDetailsVerified && (
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-label="Verified" />
                              )}
                              {p.isBundle && (
                                <span className="rounded bg-surface-dark px-1.5 py-0.5 text-[9px] font-bold text-accent-yellow">
                                  BUNDLE
                                </span>
                              )}
                              <span className="truncate font-mono">{p.slug}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-primary">{p.brand?.name}</p>
                        <p className="text-[11px] text-ink-secondary">{p.category?.name}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-ink-primary">{firstVar.sku}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {p.variants?.length || 0} variant(s)
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-bold text-ink-primary">{formatInr(firstVar.priceInr)}</p>
                        <p className="text-[11px] text-ink-secondary line-through">
                          MRP {formatInr(firstVar.mrpInr)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={avail} />
                        <p className="mt-1 text-[11px] text-ink-secondary">{totalStock} units</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {p.isFeatured && <AdminStatusBadge status="confirmed" label="Featured" />}
                          {p.isBestSeller && <AdminStatusBadge status="delivered" label="Best" />}
                          {p.isNewArrival && <AdminStatusBadge status="shipped" label="New" />}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={p.isActive !== false ? 'active' : 'archived'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingProduct(p)}
                            title="View Product Details"
                            className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-bold text-ink-primary hover:bg-surface-secondary"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openModal(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-accent-yellow px-2.5 py-1.5 font-bold text-ink-primary hover:bg-[#CA9A06]"
                          >
                            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleArchive(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-bold text-ink-secondary hover:bg-surface-secondary"
                          >
                            {p.isActive !== false ? (
                              <>
                                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                Archive
                              </>
                            ) : (
                              <>
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                Restore
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-primary px-4 py-3 text-xs">
            <span className="text-ink-secondary">
              Page <strong className="text-ink-primary">{meta.page}</strong> of{' '}
              <strong className="text-ink-primary">{meta.totalPages}</strong> ({meta.total} products)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold text-ink-primary disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold text-ink-primary disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* View Product Details Modal */}
      {viewingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
              <div>
                <p className="text-xs font-bold uppercase text-ink-secondary">
                  {viewingProduct.brand?.name} · {viewingProduct.category?.name}
                </p>
                <h2 className="font-heading text-xl font-bold text-ink-primary">
                  {viewingProduct.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingProduct(null)}
                className="rounded-lg p-1.5 hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              {(viewingProduct.images || []).map((img, i) => (
                <div
                  key={i}
                  className="h-20 w-20 overflow-hidden rounded-xl border border-line bg-white p-1"
                >
                  <img src={img.url} alt={img.alt} className="h-full w-full object-contain" />
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs leading-relaxed text-ink-secondary">
              {viewingProduct.description}
            </p>

            <div className="mt-4 rounded-2xl border border-line p-4">
              <p className="mb-2 text-xs font-bold uppercase text-ink-secondary">
                Variants ({viewingProduct.variants?.length || 0} SKUs)
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line text-[11px] uppercase text-ink-secondary">
                    <tr>
                      <th className="py-2 pr-3">SKU</th>
                      <th className="py-2 pr-3">Variant</th>
                      <th className="py-2 pr-3">Price</th>
                      <th className="py-2 pr-3">MRP</th>
                      <th className="py-2">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(viewingProduct.variants || []).map((v) => (
                      <tr key={v.sku}>
                        <td className="py-2 pr-3 font-mono font-bold">{v.sku}</td>
                        <td className="py-2 pr-3">
                          {v.variantName || `${v.flavour} – ${v.sizeLabel}`}
                        </td>
                        <td className="py-2 pr-3 font-bold">{formatInr(v.priceInr)}</td>
                        <td className="py-2 pr-3">{formatInr(v.mrpInr)}</td>
                        <td className="py-2">{v.stock} units</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-surface-secondary p-3">
                <p className="font-bold">Authenticity &amp; Compliance</p>
                <p className="mt-1">
                  Label Verified: {viewingProduct.isDetailsVerified ? 'Yes' : 'Unverified'}
                </p>
                {viewingProduct.verifiedAt && (
                  <p>Verified Date: {formatDateShort(viewingProduct.verifiedAt)}</p>
                )}
                {viewingProduct.fssaiLicense && <p>FSSAI: {viewingProduct.fssaiLicense}</p>}
              </div>
              <div className="rounded-xl border border-line bg-surface-secondary p-3">
                <p className="font-bold">Supplier &amp; Bundle</p>
                <p className="mt-1">
                  Supplier: {viewingProduct.supplierInfo?.name || 'Catalog reference'}
                </p>
                {viewingProduct.isBundle && (
                  <p>
                    Bundle Components: {(viewingProduct.bundleItems || []).map((b) => `${b.sku}×${b.quantity}`).join(', ')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Preview & Confirmation Modal */}
      {csvImportState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold">CSV Import Preview &amp; Validation</h2>
                <p className="text-xs text-ink-secondary">
                  Review parsed SKUs, duplicate checks, and stock/price diffs before saving.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCsvImportState(null)}
                className="rounded-lg p-1 hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
              <div className="rounded-xl border border-line p-3">
                <p className="text-ink-secondary">Total Rows</p>
                <p className="font-heading text-lg font-bold">{csvImportState.summary.totalRows}</p>
              </div>
              <div className="rounded-xl border border-line bg-emerald-50 p-3">
                <p className="text-emerald-700">New Products</p>
                <p className="font-heading text-lg font-bold text-emerald-900">
                  {csvImportState.summary.createCount}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-blue-50 p-3">
                <p className="text-blue-700">New Variants</p>
                <p className="font-heading text-lg font-bold text-blue-900">
                  {csvImportState.summary.addVariantCount}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-amber-50 p-3">
                <p className="text-amber-800">Overwrites</p>
                <p className="font-heading text-lg font-bold text-amber-900">
                  {csvImportState.summary.updateExistingCount}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-red-50 p-3">
                <p className="text-red-700">Errors</p>
                <p className="font-heading text-lg font-bold text-red-900">
                  {csvImportState.summary.errorCount}
                </p>
              </div>
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto rounded-2xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Details / Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(csvImportState.previewRows || []).map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="px-3 py-2">{r.rowNumber}</td>
                      <td className="px-3 py-2 font-mono font-bold">{r.sku}</td>
                      <td className="px-3 py-2">{r.name || r.slug}</td>
                      <td className="px-3 py-2">
                        <AdminStatusBadge
                          status={
                            r.action === 'error'
                              ? 'failed'
                              : r.action === 'create'
                                ? 'active'
                                : 'confirmed'
                          }
                          label={r.action.replace(/_/g, ' ')}
                        />
                      </td>
                      <td className="px-3 py-2">
                        {r.error ? (
                          <span className="font-semibold text-red-600">{r.error}</span>
                        ) : (
                          <span className="text-ink-secondary">{(r.changes || []).join(', ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {csvImportState.summary.requiresOverwriteConfirm && csvImportState.summary.errorCount === 0 && (
              <label className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                <input
                  type="checkbox"
                  checked={csvConfirmOverwrite}
                  onChange={(e) => setCsvConfirmOverwrite(e.target.checked)}
                />
                I confirm overwriting price/stock values for{' '}
                {csvImportState.summary.updateExistingCount} existing SKU row(s).
              </label>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCsvImportState(null)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  importingCsv ||
                  csvImportState.summary.errorCount > 0 ||
                  (csvImportState.summary.requiresOverwriteConfirm && !csvConfirmOverwrite)
                }
                onClick={handleConfirmCsvImport}
                className="rounded-xl bg-surface-dark px-5 py-2 text-xs font-bold text-accent-yellow disabled:opacity-40"
              >
                {importingCsv ? 'Applying...' : 'Confirm & Apply Import'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-heading text-lg font-bold">
                {editingSlug ? `Edit Product (${editingSlug})` : 'Create Supplement Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Step Tabs */}
            <div className="mt-4 flex flex-wrap gap-2 border-b border-line pb-3">
              {FORM_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFormTab(t.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    formTab === t.id
                      ? 'bg-accent-yellow text-ink-primary'
                      : 'bg-surface-secondary text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-5 text-xs">
              {/* TAB 1: Basic Info + Multi-Image Gallery */}
              {formTab === 'basic' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="font-bold">Product Name *</label>
                      <input
                        required
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">URL Slug *</label>
                      <input
                        required
                        disabled={Boolean(editingSlug)}
                        value={form.slug}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))
                        }
                        placeholder="e.g. optimum-nutrition-gold-whey"
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2 disabled:bg-surface-secondary"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Brand *</label>
                      <select
                        value={form.brandSlug}
                        onChange={(e) => setForm((f) => ({ ...f, brandSlug: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      >
                        {brands.map((b) => (
                          <option key={b.slug} value={b.slug}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold">Category *</label>
                      <select
                        value={form.categorySlug}
                        onChange={(e) => setForm((f) => ({ ...f, categorySlug: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      >
                        {categories.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold">Product Type / Form Factor *</label>
                      <select
                        value={form.formFactor}
                        onChange={(e) => setForm((f) => ({ ...f, formFactor: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      >
                        {FORM_FACTORS.map((ff) => (
                          <option key={ff} value={ff}>
                            {ff}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-end gap-4 pb-1 font-semibold">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isActive)}
                          onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                        />
                        Active on Storefront
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isFeatured)}
                          onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))}
                        />
                        Featured
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isBestSeller)}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, isBestSeller: e.target.checked }))
                          }
                        />
                        Best Seller
                      </label>
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isNewArrival)}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, isNewArrival: e.target.checked }))
                          }
                        />
                        New Arrival
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="font-bold">Short Description *</label>
                    <input
                      required
                      value={form.shortDescription}
                      onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="font-bold">Full Product Description *</label>
                    <textarea
                      rows={3}
                      required
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                    />
                  </div>

                  {/* Multi-Image Gallery Builder */}
                  <div className="space-y-3 rounded-2xl border border-line p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-heading text-sm font-bold">
                          Product Gallery Images ({form.images.length})
                        </h3>
                        <p className="text-[11px] text-ink-secondary">
                          First image is the primary card photo. Upload to Cloudinary or paste official HTTPS URLs.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({ ...f, images: [...f.images, EMPTY_IMAGE()] }))
                        }
                        className="rounded-lg bg-accent-yellow px-3 py-1 font-bold text-ink-primary"
                      >
                        + Add Image Slot
                      </button>
                    </div>

                    {form.images.map((img, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col gap-2 rounded-xl border border-line bg-surface-secondary p-3 sm:flex-row sm:items-center"
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-white p-1">
                          {img.url ? (
                            <img
                              src={img.url}
                              alt={img.alt || 'Preview'}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[10px] text-ink-secondary">
                              No photo
                            </div>
                          )}
                        </div>
                        <div className="grid flex-1 gap-2 sm:grid-cols-2">
                          <input
                            type="url"
                            required={idx === 0}
                            placeholder="https://..."
                            value={img.url}
                            onChange={(e) => {
                              const next = [...form.images];
                              next[idx] = { ...next[idx], url: e.target.value };
                              setForm((f) => ({ ...f, images: next }));
                            }}
                            className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                          />
                          <input
                            placeholder="Alt description"
                            value={img.alt}
                            onChange={(e) => {
                              const next = [...form.images];
                              next[idx] = { ...next[idx], alt: e.target.value };
                              setForm((f) => ({ ...f, images: next }));
                            }}
                            className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <label className="cursor-pointer rounded-lg border border-line bg-white px-2 py-1.5 text-[11px] font-bold hover:bg-surface-secondary">
                            {uploadingImage ? '...' : 'Upload'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={uploadingImage}
                              onChange={(e) => handleUploadGalleryFile(e, 'gallery', idx)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                            title="Move Up"
                            className="rounded-lg border border-line bg-white p-1.5 disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.images.length - 1}
                            onClick={() => moveImage(idx, 1)}
                            title="Move Down"
                            className="rounded-lg border border-line bg-white p-1.5 disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {idx === 0 && (
                            <span className="rounded bg-surface-dark px-1.5 py-1 text-[10px] font-bold text-accent-yellow">
                              <Star className="inline h-3 w-3" /> Main
                            </span>
                          )}
                          {form.images.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  images: f.images
                                    .filter((_, i) => i !== idx)
                                    .map((im, i) => ({ ...im, isPrimary: i === 0 })),
                                }))
                              }
                              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TAB 2: Variants & SKUs */}
              {formTab === 'variants' && (
                <div className="space-y-3 rounded-2xl border border-line p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-heading text-sm font-bold">
                        Variant &amp; SKU Manager ({form.variants.length})
                      </h3>
                      <p className="text-[11px] text-ink-secondary">
                        Every flavour/weight combination must carry a unique SKU and Price &le; MRP.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, variants: [...f.variants, EMPTY_VARIANT()] }))
                      }
                      className="rounded-lg bg-accent-yellow px-3 py-1.5 font-bold text-ink-primary"
                    >
                      + Add Variant
                    </button>
                  </div>

                  {form.variants.map((v, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-xl border border-line bg-surface-secondary p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-bold text-ink-secondary">
                          Variant #{idx + 1} · {v.stock > 0 ? (v.stock <= v.lowStockThreshold ? 'Low Stock' : 'In Stock') : 'Out of Stock'}
                        </span>
                        {form.variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                variants: f.variants.filter((_, i) => i !== idx),
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-4">
                        <input
                          required
                          placeholder="SKU *"
                          value={v.sku}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], sku: e.target.value.toUpperCase() };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5 font-mono"
                        />
                        <input
                          placeholder="Variant Name (e.g. Chocolate – 1 kg)"
                          value={v.variantName || ''}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], variantName: e.target.value };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                        />
                        <input
                          required
                          placeholder="Flavour *"
                          value={v.flavour}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], flavour: e.target.value };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                        />
                        <input
                          required
                          placeholder="Size Label (e.g. 2 lbs / 1 kg) *"
                          value={v.sizeLabel}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], sizeLabel: e.target.value };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-5">
                        <input
                          required
                          type="number"
                          min="1"
                          placeholder="Selling Price INR *"
                          value={v.priceInr}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], priceInr: e.target.value };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                        />
                        <input
                          required
                          type="number"
                          min="1"
                          placeholder="MRP INR *"
                          value={v.mrpInr}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], mrpInr: e.target.value };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                        />
                        <input
                          required
                          type="number"
                          min="0"
                          placeholder="Stock *"
                          value={v.stock}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], stock: e.target.value };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                        />
                        <input
                          type="number"
                          min="0"
                          placeholder="Low Stock Threshold"
                          value={v.lowStockThreshold ?? 5}
                          onChange={(e) => {
                            const next = [...form.variants];
                            next[idx] = { ...next[idx], lowStockThreshold: e.target.value };
                            setForm((f) => ({ ...f, variants: next }));
                          }}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="url"
                            placeholder="Variant Image URL"
                            value={v.imageUrl || ''}
                            onChange={(e) => {
                              const next = [...form.variants];
                              next[idx] = { ...next[idx], imageUrl: e.target.value };
                              setForm((f) => ({ ...f, variants: next }));
                            }}
                            className="w-full rounded-lg border border-line bg-white px-2 py-1.5"
                          />
                          <label className="cursor-pointer rounded-lg border border-line bg-white px-2 py-1.5 text-[11px] font-bold">
                            Up
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(e) => handleUploadGalleryFile(e, 'variant', idx)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: Supplement Facts & Manufacturer */}
              {formTab === 'supplement' && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="font-bold">Manufacturer Name</label>
                      <input
                        value={form.manufacturerName}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, manufacturerName: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Country of Origin</label>
                      <input
                        value={form.manufacturerCountry}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, manufacturerCountry: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">FSSAI Licence</label>
                      <input
                        value={form.fssaiLicense}
                        onChange={(e) => setForm((f) => ({ ...f, fssaiLicense: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Serving Size</label>
                      <input
                        value={form.servingSize}
                        onChange={(e) => setForm((f) => ({ ...f, servingSize: e.target.value }))}
                        placeholder="e.g. 1 Scoop (30.4 g)"
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Servings Per Container</label>
                      <input
                        type="number"
                        min="0"
                        value={form.servingsPerContainer}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, servingsPerContainer: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Allergens</label>
                      <input
                        value={form.allergens}
                        onChange={(e) => setForm((f) => ({ ...f, allergens: e.target.value }))}
                        placeholder="e.g. Contains Milk & Soy"
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="font-bold">Product Highlights (one per line)</label>
                      <textarea
                        rows={3}
                        value={form.keyFeaturesText}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, keyFeaturesText: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Ingredients</label>
                      <textarea
                        rows={3}
                        value={form.ingredients}
                        onChange={(e) => setForm((f) => ({ ...f, ingredients: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Directions for Use</label>
                      <textarea
                        rows={2}
                        value={form.usageDirections}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, usageDirections: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Storage Instructions</label>
                      <textarea
                        rows={2}
                        value={form.storageInstructions}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, storageInstructions: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="font-bold">Warnings</label>
                      <textarea
                        rows={2}
                        value={form.warnings}
                        onChange={(e) => setForm((f) => ({ ...f, warnings: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-bold">Mandatory Compliance Disclaimer</label>
                      <textarea
                        rows={2}
                        value={form.complianceNotice}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, complianceNotice: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line px-3 py-2"
                      />
                    </div>
                  </div>

                  {/* Supplement Facts Table */}
                  <div className="space-y-2 rounded-2xl border border-line p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Supplement Facts Rows (only verified values)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            nutritionFacts: [
                              ...(f.nutritionFacts || []),
                              { nutrient: '', amountPerServing: '', dailyValuePercent: '' },
                            ],
                          }))
                        }
                        className="rounded-lg bg-accent-yellow px-2.5 py-1 font-bold"
                      >
                        + Add Row
                      </button>
                    </div>
                    {(form.nutritionFacts || []).map((row, rIdx) => (
                      <div key={rIdx} className="grid gap-2 sm:grid-cols-4">
                        <input
                          placeholder="Nutrient (e.g. Protein)"
                          value={row.nutrient}
                          onChange={(e) => {
                            const next = [...form.nutritionFacts];
                            next[rIdx] = { ...next[rIdx], nutrient: e.target.value };
                            setForm((f) => ({ ...f, nutritionFacts: next }));
                          }}
                          className="rounded-lg border border-line px-2.5 py-1.5"
                        />
                        <input
                          placeholder="Amount (e.g. 24 g)"
                          value={row.amountPerServing}
                          onChange={(e) => {
                            const next = [...form.nutritionFacts];
                            next[rIdx] = { ...next[rIdx], amountPerServing: e.target.value };
                            setForm((f) => ({ ...f, nutritionFacts: next }));
                          }}
                          className="rounded-lg border border-line px-2.5 py-1.5"
                        />
                        <input
                          placeholder="% DV (optional)"
                          value={row.dailyValuePercent || ''}
                          onChange={(e) => {
                            const next = [...form.nutritionFacts];
                            next[rIdx] = { ...next[rIdx], dailyValuePercent: e.target.value };
                            setForm((f) => ({ ...f, nutritionFacts: next }));
                          }}
                          className="rounded-lg border border-line px-2.5 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              nutritionFacts: f.nutritionFacts.filter((_, i) => i !== rIdx),
                            }))
                          }
                          className="rounded-lg border border-red-200 px-2.5 py-1.5 font-bold text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: Product Authenticity & Product Bundles */}
              {formTab === 'authenticity' && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-line bg-surface-secondary/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                        Authenticity &amp; Supplier Verification
                      </h3>
                      <label
                        className={`inline-flex items-center gap-2 font-bold ${
                          !isFullAdmin ? 'cursor-not-allowed opacity-60' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!isFullAdmin}
                          checked={Boolean(form.isDetailsVerified)}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, isDetailsVerified: e.target.checked }))
                          }
                        />
                        Label &amp; Batch Verified (isDetailsVerified)
                      </label>
                    </div>
                    {!isFullAdmin && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-800">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Only authorized Admin accounts can modify product verification status.
                      </p>
                    )}

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <input
                        placeholder="Supplier Name"
                        value={form.supplierName}
                        onChange={(e) => setForm((f) => ({ ...f, supplierName: e.target.value }))}
                        className="rounded-xl border border-line bg-white px-3 py-2"
                      />
                      <input
                        placeholder="Authorized Distributor Name"
                        value={form.distributorName}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, distributorName: e.target.value }))
                        }
                        className="rounded-xl border border-line bg-white px-3 py-2"
                      />
                      <input
                        placeholder="Supplier Contact"
                        value={form.supplierContact}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, supplierContact: e.target.value }))
                        }
                        className="rounded-xl border border-line bg-white px-3 py-2"
                      />
                      <input
                        placeholder="Supplier Invoice / Lot Reference #"
                        value={form.supplierInvoiceRef}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, supplierInvoiceRef: e.target.value }))
                        }
                        className="rounded-xl border border-line bg-white px-3 py-2"
                      />
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <input
                        placeholder="Verification Notes"
                        disabled={!isFullAdmin}
                        value={form.verificationNotes}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, verificationNotes: e.target.value }))
                        }
                        className="rounded-xl border border-line bg-white px-3 py-2 disabled:bg-surface-secondary"
                      />
                      <div className="rounded-xl border border-line bg-white px-3 py-2 text-ink-secondary">
                        Verified Date:{' '}
                        {form.verifiedAt ? formatDateShort(form.verifiedAt) : 'Not verified yet'}
                      </div>
                    </div>
                  </div>

                  {/* Product Bundle Configuration */}
                  <div className="rounded-2xl border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-heading text-sm font-bold">
                        <input
                          type="checkbox"
                          checked={Boolean(form.isBundle)}
                          onChange={(e) => setForm((f) => ({ ...f, isBundle: e.target.checked }))}
                        />
                        Configure as Product Bundle / Stack
                      </label>
                      {form.isBundle && (
                        <span className="text-xs font-bold text-ink-primary">
                          Combined Original Value: {formatInr(combinedBundleOriginalPrice)}
                        </span>
                      )}
                    </div>

                    {form.isBundle && (
                      <div className="mt-3 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={form.selectedBundleSku}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, selectedBundleSku: e.target.value }))
                            }
                            className="flex-1 rounded-xl border border-line bg-surface-secondary px-3 py-2"
                          >
                            <option value="">Select active catalog SKU to include...</option>
                            {allActiveSkus
                              .filter((s) => s.productSlug !== form.slug)
                              .map((s) => (
                                <option key={s.sku} value={s.sku}>
                                  {s.sku} — {s.productName} ({s.flavour}, {s.sizeLabel}) ·{' '}
                                  {formatInr(s.priceInr)} · Stock {s.stock}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            onClick={addBundleSkuItem}
                            className="rounded-xl bg-accent-yellow px-4 py-2 font-bold text-ink-primary"
                          >
                            Add SKU
                          </button>
                        </div>

                        {(form.bundleItems || []).map((bi, bIdx) => (
                          <div
                            key={bi.sku}
                            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-secondary px-3 py-2"
                          >
                            <span className="font-mono font-bold">{bi.sku}</span>
                            <span className="flex-1 truncate text-ink-secondary">
                              {bi.productName}
                            </span>
                            <input
                              type="number"
                              min="1"
                              value={bi.quantity}
                              onChange={(e) => {
                                const next = [...form.bundleItems];
                                next[bIdx] = { ...next[bIdx], quantity: Number(e.target.value || 1) };
                                setForm((f) => ({ ...f, bundleItems: next }));
                              }}
                              className="w-16 rounded-lg border border-line bg-white px-2 py-1 text-center"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  bundleItems: f.bundleItems.filter((_, i) => i !== bIdx),
                                }))
                              }
                              className="text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-line pt-4">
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
                  className="rounded-xl bg-surface-dark px-5 py-2 font-bold text-accent-yellow hover:bg-black disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingSlug ? 'Save Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
