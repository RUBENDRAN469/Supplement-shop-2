import { Buffer } from 'node:buffer';
import mongoose from 'mongoose';
import { getCloudinaryClient, isCloudinaryConfigured } from '../../config/cloudinary.js';
import { Brand } from '../../models/Brand.model.js';
import { Category } from '../../models/Category.model.js';
import { Order } from '../../models/Order.model.js';
import { Product } from '../../models/Product.model.js';
import { StockMovement } from '../models/StockMovement.model.js';
import { devStore, newDevId } from '../../services/devMemoryStore.js';
import { ApiError } from '../../utils/ApiError.js';
import { adminMemoryStore } from './adminMemoryStore.js';

const isDbReady = () => mongoose.connection.readyState === 1;

const normalizeProductImages = (images = []) => {
  const arr = (images || []).map((img, idx) => ({
    ...img,
    isPrimary: idx === 0 ? true : Boolean(img.isPrimary),
  }));
  if (arr.length > 0 && !arr.some((i) => i.isPrimary)) {
    arr[0].isPrimary = true;
  }
  return arr;
};

const normalizeVariants = (variants = []) =>
  (variants || []).map((v) => ({
    ...v,
    sku: String(v.sku).trim().toUpperCase(),
    variantName: String(v.variantName || `${v.flavour} – ${v.sizeLabel}`).trim(),
    mfgDate: v.mfgDate ? new Date(v.mfgDate) : null,
    expiryDate: v.expiryDate ? new Date(v.expiryDate) : null,
    images: normalizeProductImages(v.images),
  }));

const hydrateMemoryProduct = (p) => {
  const brand = adminMemoryStore.brands.get(p.brandSlug) || {
    _id: p.brandSlug,
    name: p.brandSlug,
    slug: p.brandSlug,
  };
  const category = adminMemoryStore.categories.get(p.categorySlug) || {
    _id: p.categorySlug,
    name: p.categorySlug,
    slug: p.categorySlug,
  };
  const adjustedVariants = (p.variants || []).map((v) => {
    const sold = devStore.stockSold.get(`${p.slug}::${String(v.sku).toUpperCase()}`) || 0;
    return {
      ...v,
      stock: Math.max(0, Number(v.stock ?? 0) - sold),
    };
  });
  return { ...p, brand, category, variants: adjustedVariants };
};

const getProductAvailability = (p) => {
  const variants = p.variants || [];
  if (variants.length === 0) return 'out_of_stock';
  const totalStock = variants.reduce((s, v) => s + Number(v.stock ?? 0), 0);
  if (totalStock <= 0) return 'out_of_stock';
  const hasLowStock = variants.some((v) => {
    const s = Number(v.stock ?? 0);
    const t = Number(v.lowStockThreshold ?? 5);
    return s > 0 && s <= t;
  });
  return hasLowStock ? 'low_stock' : 'in_stock';
};

export const listAdminProducts = async ({
  search = '',
  category = '',
  brand = '',
  status = 'all',
  availability = '',
  isBundle = '',
  sort = 'newest',
} = {}) => {
  const q = String(search || '').trim().toLowerCase();

  let items = [];
  if (!isDbReady()) {
    items = Array.from(adminMemoryStore.products.values()).map(hydrateMemoryProduct);
  } else {
    items = await Product.find({})
      .populate('brand', 'name slug countryOfOrigin logoUrl')
      .populate('category', 'name slug')
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();
  }

  const filtered = items.filter((p) => {
    if (status === 'active' && p.isActive === false) return false;
    if (status === 'archived' && p.isActive !== false) return false;
    if (category && p.category?.slug !== category) return false;
    if (brand && p.brand?.slug !== brand) return false;
    if (isBundle === 'true' && !p.isBundle) return false;
    if (isBundle === 'false' && p.isBundle) return false;
    if (availability && getProductAvailability(p) !== availability) return false;
    if (q) {
      const hay = [
        p.name,
        p.slug,
        p.brand?.name,
        p.category?.name,
        ...(p.variants || []).map(
          (v) => `${v.sku} ${v.variantName || ''} ${v.flavour} ${v.batchNumber || ''}`
        ),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const minPrice = (p) =>
    Math.min(...(p.variants || [{ priceInr: 0 }]).map((v) => Number(v.priceInr || 0)));

  return filtered.sort((a, b) => {
    if (sort === 'name_asc') return String(a.name).localeCompare(String(b.name));
    if (sort === 'price_asc') return minPrice(a) - minPrice(b);
    if (sort === 'price_desc') return minPrice(b) - minPrice(a);
    return (
      new Date(b.updatedAt || b.createdAt || 0).getTime() -
      new Date(a.updatedAt || a.createdAt || 0).getTime()
    );
  });
};

export const listAdminProductsPaginated = async (query = {}) => {
  const all = await listAdminProducts(query);
  const total = all.length;
  const totalSkus = all.reduce((sum, p) => sum + (p.variants?.length || 0), 0);
  const hasPaging = query.page !== undefined || query.limit !== undefined;
  const safeLimit = hasPaging ? Math.min(100, Math.max(1, Number(query.limit) || 15)) : Math.max(1, total || 15);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(query.page) || 1), totalPages);
  const start = (safePage - 1) * safeLimit;
  const items = hasPaging ? all.slice(start, start + safeLimit) : all;

  return {
    items,
    meta: { page: safePage, limit: safeLimit, total, totalPages, totalSkus },
  };
};

const validateUniqueSkusAndPrices = async (variants = [], normalizedSlug) => {
  const seenSkus = new Set();
  for (const v of variants) {
    const sku = String(v.sku || '').trim().toUpperCase();
    if (!sku) throw new ApiError(400, 'Every variant requires a unique SKU.');
    if (seenSkus.has(sku)) {
      throw new ApiError(409, `Duplicate SKU '${sku}' within this product's variants.`);
    }
    seenSkus.add(sku);
    if (Number(v.priceInr) > Number(v.mrpInr)) {
      throw new ApiError(400, `SKU '${sku}' selling price cannot exceed its MRP.`);
    }
  }

  const skuList = Array.from(seenSkus);
  if (!isDbReady()) {
    for (const p of adminMemoryStore.products.values()) {
      if (p.slug === normalizedSlug) continue;
      for (const pv of p.variants || []) {
        const pvSku = String(pv.sku || '').toUpperCase();
        if (seenSkus.has(pvSku)) {
          throw new ApiError(
            409,
            `SKU '${pvSku}' is already assigned to another product ('${p.name}').`
          );
        }
      }
    }
    return;
  }

  const conflict = await Product.findOne({
    slug: { $ne: normalizedSlug },
    'variants.sku': { $in: skuList },
  })
    .select('name slug variants.sku')
    .lean();

  if (conflict) {
    const dupSku = (conflict.variants || []).find((v) =>
      seenSkus.has(String(v.sku).toUpperCase())
    )?.sku;
    throw new ApiError(
      409,
      `SKU '${dupSku || skuList[0]}' is already assigned to another product ('${conflict.name}').`
    );
  }
};

const checkOrderReferencedSkus = async (normalizedSlug, skus = []) => {
  if (skus.length === 0) return [];
  const upperSet = new Set(skus.map((s) => String(s).toUpperCase()));

  if (!isDbReady()) {
    const referenced = new Set();
    for (const ord of devStore.orders.values()) {
      for (const item of ord.items || []) {
        if (
          item.productSlug === normalizedSlug &&
          upperSet.has(String(item.sku || '').toUpperCase())
        ) {
          referenced.add(String(item.sku).toUpperCase());
        }
      }
    }
    return Array.from(referenced);
  }

  const orders = await Order.find({
    'items.productSlug': normalizedSlug,
    'items.sku': { $in: Array.from(upperSet) },
  })
    .select('items.sku items.productSlug')
    .lean();

  const referenced = new Set();
  for (const ord of orders) {
    for (const item of ord.items || []) {
      if (item.productSlug === normalizedSlug && upperSet.has(String(item.sku || '').toUpperCase())) {
        referenced.add(String(item.sku).toUpperCase());
      }
    }
  }
  return Array.from(referenced);
};

const computeAndValidateBundleItems = async (payload, normalizedSlug) => {
  if (!payload.isBundle) {
    return {
      bundleItems: payload.bundleItems || [],
      bundleOriginalPriceInr: Number(payload.bundleOriginalPriceInr || 0),
    };
  }

  const rawItems = Array.isArray(payload.bundleItems) ? payload.bundleItems : [];
  if (rawItems.length === 0) {
    throw new ApiError(400, 'Product bundles must include at least one catalog SKU.');
  }

  const allProducts = await listAdminProducts({ status: 'active' });
  const skuMap = new Map();
  for (const prod of allProducts) {
    if (prod.slug === normalizedSlug) continue;
    for (const v of prod.variants || []) {
      skuMap.set(String(v.sku).toUpperCase(), {
        sku: String(v.sku).toUpperCase(),
        productName: prod.name,
        priceInr: Number(v.priceInr || 0),
      });
    }
  }

  let combinedOriginalPrice = 0;
  const resolvedItems = rawItems.map((bi) => {
    const skuKey = String(bi.sku || '').trim().toUpperCase();
    const match = skuMap.get(skuKey);
    if (!match) {
      throw new ApiError(
        400,
        `Bundle item SKU '${skuKey}' does not belong to an active catalog product.`
      );
    }
    const qty = Math.max(1, Number(bi.quantity || 1));
    combinedOriginalPrice += match.priceInr * qty;
    return {
      sku: match.sku,
      productName: bi.productName || match.productName,
      quantity: qty,
    };
  });

  return {
    bundleItems: resolvedItems,
    bundleOriginalPriceInr: combinedOriginalPrice,
  };
};

export const saveAdminProduct = async (payload, existingSlug = null, adminUser = null) => {
  const normalizedSlug = String(existingSlug || payload.slug).trim().toLowerCase();
  const images = normalizeProductImages(payload.images);
  const variants = normalizeVariants(payload.variants);

  await validateUniqueSkusAndPrices(variants, normalizedSlug);
  const { bundleItems, bundleOriginalPriceInr } = await computeAndValidateBundleItems(
    payload,
    normalizedSlug
  );

  if (!isDbReady()) {
    if (!adminMemoryStore.brands.has(payload.brandSlug)) {
      throw new ApiError(400, `Brand '${payload.brandSlug}' does not exist.`);
    }
    if (!adminMemoryStore.categories.has(payload.categorySlug)) {
      throw new ApiError(400, `Category '${payload.categorySlug}' does not exist.`);
    }
    const isCreate = !existingSlug;
    if (isCreate && adminMemoryStore.products.has(normalizedSlug)) {
      throw new ApiError(409, `Product slug '${normalizedSlug}' already exists.`);
    }
    const prev = adminMemoryStore.products.get(normalizedSlug);

    if (adminUser && adminUser.role !== 'admin') {
      const requestedVerified = Boolean(payload.isDetailsVerified);
      const prevVerified = Boolean(prev?.isDetailsVerified);
      if (isCreate ? requestedVerified : requestedVerified !== prevVerified) {
        throw new ApiError(
          403,
          'Only authorized administrators can modify product authenticity verification status.'
        );
      }
    }

    if (prev) {
      const nextSkuSet = new Set(variants.map((v) => v.sku));
      const removedSkus = (prev.variants || [])
        .map((v) => String(v.sku).toUpperCase())
        .filter((s) => !nextSkuSet.has(s));
      const referenced = await checkOrderReferencedSkus(normalizedSlug, removedSkus);
      if (referenced.length > 0) {
        throw new ApiError(
          409,
          `Cannot remove SKU '${referenced[0]}' because it is referenced by existing customer orders.`
        );
      }
    }

    const verificationMeta =
      payload.isDetailsVerified
        ? {
            isDetailsVerified: true,
            verificationNotes: payload.verificationNotes || prev?.verificationNotes || '',
            verifiedAt: payload.verifiedAt || prev?.verifiedAt || new Date(),
            verifiedBy: prev?.verifiedBy || adminUser?.email || '',
          }
        : {
            isDetailsVerified: false,
            verificationNotes: payload.verificationNotes || '',
            verifiedAt: null,
            verifiedBy: '',
          };

    const saved = {
      ...(prev || {}),
      _id: prev?._id || normalizedSlug,
      ...payload,
      ...verificationMeta,
      bundleItems,
      bundleOriginalPriceInr,
      slug: normalizedSlug,
      images,
      variants: variants.map((v) => ({ _id: newDevId(), ...v })),
      createdAt: prev?.createdAt || new Date(),
      updatedAt: new Date(),
    };
    adminMemoryStore.products.set(normalizedSlug, saved);
    return hydrateMemoryProduct(saved);
  }

  const [brandDoc, catDoc] = await Promise.all([
    Brand.findOne({ slug: payload.brandSlug }),
    Category.findOne({ slug: payload.categorySlug }),
  ]);
  if (!brandDoc) throw new ApiError(400, `Brand '${payload.brandSlug}' does not exist.`);
  if (!catDoc) throw new ApiError(400, `Category '${payload.categorySlug}' does not exist.`);

  const existingDoc = existingSlug ? await Product.findOne({ slug: normalizedSlug }).lean() : null;
  if (existingSlug && !existingDoc) {
    throw new ApiError(404, `Product '${normalizedSlug}' not found.`);
  }

  if (adminUser && adminUser.role !== 'admin') {
    const requestedVerified = Boolean(payload.isDetailsVerified);
    const prevVerified = Boolean(existingDoc?.isDetailsVerified);
    if (existingSlug ? requestedVerified !== prevVerified : requestedVerified) {
      throw new ApiError(
        403,
        'Only authorized administrators can modify product authenticity verification status.'
      );
    }
  }

  if (existingDoc) {
    const nextSkuSet = new Set(variants.map((v) => v.sku));
    const removedSkus = (existingDoc.variants || [])
      .map((v) => String(v.sku).toUpperCase())
      .filter((s) => !nextSkuSet.has(s));
    const referenced = await checkOrderReferencedSkus(normalizedSlug, removedSkus);
    if (referenced.length > 0) {
      throw new ApiError(
        409,
        `Cannot remove SKU '${referenced[0]}' because it is referenced by existing customer orders.`
      );
    }
  }

  const dbPayload = {
    ...payload,
    slug: normalizedSlug,
    brand: brandDoc._id,
    category: catDoc._id,
    bundleItems,
    bundleOriginalPriceInr,
    images,
    variants,
    verifiedAt: payload.isDetailsVerified
      ? payload.verifiedAt || existingDoc?.verifiedAt || new Date()
      : null,
    verifiedBy: payload.isDetailsVerified
      ? existingDoc?.verifiedBy || adminUser?.email || ''
      : '',
  };
  delete dbPayload.brandSlug;
  delete dbPayload.categorySlug;

  if (!existingSlug) {
    const duplicate = await Product.findOne({ slug: normalizedSlug }).lean();
    if (duplicate) {
      throw new ApiError(409, `Product slug '${normalizedSlug}' already exists.`);
    }
    const created = await Product.create(dbPayload);
    return Product.findById(created._id)
      .populate('brand', 'name slug countryOfOrigin logoUrl')
      .populate('category', 'name slug')
      .lean();
  }

  const updated = await Product.findOneAndUpdate(
    { slug: normalizedSlug },
    { $set: dbPayload },
    { new: true, runValidators: true }
  )
    .populate('brand', 'name slug countryOfOrigin logoUrl')
    .populate('category', 'name slug')
    .lean();

  if (!updated) throw new ApiError(404, `Product '${normalizedSlug}' not found.`);
  return updated;
};

export const toggleArchiveProduct = async (slug, isActive) => {
  const normalizedSlug = String(slug).trim().toLowerCase();
  if (!isDbReady()) {
    const prod = adminMemoryStore.products.get(normalizedSlug);
    if (!prod) throw new ApiError(404, `Product '${normalizedSlug}' not found.`);
    prod.isActive = Boolean(isActive);
    prod.updatedAt = new Date();
    return hydrateMemoryProduct(prod);
  }

  const updated = await Product.findOneAndUpdate(
    { slug: normalizedSlug },
    { $set: { isActive: Boolean(isActive) } },
    { new: true }
  )
    .populate('brand', 'name slug countryOfOrigin logoUrl')
    .populate('category', 'name slug')
    .lean();
  if (!updated) throw new ApiError(404, `Product '${normalizedSlug}' not found.`);
  return updated;
};

export const deleteAdminProduct = async (slug) => {
  const normalizedSlug = String(slug).trim().toLowerCase();
  const products = await listAdminProducts({ status: 'all' });
  const target = products.find((p) => p.slug === normalizedSlug);
  if (!target) {
    throw new ApiError(404, `Product '${normalizedSlug}' not found.`);
  }

  const allSkus = (target.variants || []).map((v) => v.sku);
  const referenced = await checkOrderReferencedSkus(normalizedSlug, allSkus);
  if (referenced.length > 0) {
    throw new ApiError(
      409,
      `Product '${target.name}' cannot be permanently deleted because it is referenced by existing customer orders. Archive it instead.`
    );
  }

  if (!isDbReady()) {
    adminMemoryStore.products.delete(normalizedSlug);
    return { deleted: true, slug: normalizedSlug };
  }

  await Product.deleteOne({ slug: normalizedSlug });
  return { deleted: true, slug: normalizedSlug };
};

export const uploadAdminMedia = async ({ dataUrl, folder = 'products', publicIdHint = '' }) => {
  const match = String(dataUrl || '').match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/);
  if (!match) {
    throw new ApiError(400, 'Invalid image format. Only JPEG, PNG, and WebP images are supported.');
  }

  const base64Body = match[2];
  const approxBytes = Buffer.byteLength(base64Body, 'base64');
  const MAX_BYTES = 5 * 1024 * 1024;
  if (approxBytes > MAX_BYTES) {
    throw new ApiError(413, 'Image file size exceeds the 5 MB upload limit.');
  }

  if (!isCloudinaryConfigured()) {
    throw new ApiError(
      503,
      'Persistent Cloudinary image storage is not configured on the server. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET or use a verified HTTPS image URL.'
    );
  }

  const cloudinary = getCloudinaryClient();
  const cleanHint = String(publicIdHint || '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);

  const uploaded = await cloudinary.uploader.upload(dataUrl, {
    folder: `aurea-nutrition/${folder}`,
    public_id: cleanHint ? `${cleanHint}-${Date.now()}` : undefined,
    resource_type: 'image',
    overwrite: false,
  });

  return {
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
    width: uploaded.width || 1000,
    height: uploaded.height || 1000,
    format: uploaded.format || match[1],
  };
};

export const listAdminInventoryRows = async () => {
  const products = await listAdminProducts({ status: 'all' });
  const now = Date.now();
  const rows = [];

  for (const product of products) {
    for (const variant of product.variants || []) {
      const stock = Number(variant.stock ?? 0);
      const threshold = Number(variant.lowStockThreshold ?? 5);
      const expTime = variant.expiryDate ? new Date(variant.expiryDate).getTime() : null;
      const daysUntilExpiry = expTime ? Math.ceil((expTime - now) / (1000 * 60 * 60 * 24)) : null;

      let expiryBucket = 'untracked';
      if (daysUntilExpiry !== null) {
        if (daysUntilExpiry <= 0) expiryBucket = 'expired';
        else if (daysUntilExpiry <= 30) expiryBucket = '30d';
        else if (daysUntilExpiry <= 60) expiryBucket = '60d';
        else if (daysUntilExpiry <= 90) expiryBucket = '90d';
        else expiryBucket = 'healthy';
      }

      const stockStatus =
        stock <= 0 ? 'out_of_stock' : stock <= threshold ? 'low_stock' : 'in_stock';

      rows.push({
        productId: product._id,
        productSlug: product.slug,
        productName: product.name,
        brandName: product.brand?.name || '',
        brandSlug: product.brand?.slug || '',
        categoryName: product.category?.name || '',
        categorySlug: product.category?.slug || '',
        isActive: product.isActive !== false,
        isDetailsVerified: Boolean(product.isDetailsVerified),
        fssaiLicense: product.fssaiLicense || '',
        allergens: product.allergens || '',
        usageDirections: product.usageDirections || '',
        ingredients: product.ingredients || '',
        supplierInfo: product.supplierInfo || {},
        sku: variant.sku,
        variantName: variant.variantName || `${variant.flavour} – ${variant.sizeLabel}`,
        flavour: variant.flavour,
        sizeLabel: variant.sizeLabel,
        priceInr: variant.priceInr,
        mrpInr: variant.mrpInr,
        costPriceInr:
          variant.costPriceInr !== undefined && variant.costPriceInr !== null
            ? Number(variant.costPriceInr)
            : null,
        stock,
        lowStockThreshold: threshold,
        stockStatus,
        batchNumber: variant.batchNumber || '',
        mfgDate: variant.mfgDate || null,
        expiryDate: variant.expiryDate || null,
        daysUntilExpiry,
        expiryBucket,
        clearanceDiscountPercent: Number(variant.clearanceDiscountPercent ?? 0),
        imageUrl: variant.images?.[0]?.url || product.images?.[0]?.url || '',
        lastUpdated: product.updatedAt || product.createdAt || null,
      });
    }
  }
  return rows;
};

export const recordStockMovement = async ({
  productSlug,
  productName,
  brandName = '',
  sku,
  batchId = '',
  batchNumber = '',
  adjustmentType,
  previousQuantity,
  changedQuantity,
  newQuantity,
  reason,
  notes = '',
  referenceId = '',
  actor = null,
}) => {
  const entry = {
    _id: newDevId(),
    productSlug: String(productSlug || '').toLowerCase(),
    productName: String(productName || productSlug || 'Product'),
    brandName: String(brandName || ''),
    sku: String(sku || '').trim().toUpperCase(),
    batchId: String(batchId || ''),
    batchNumber: String(batchNumber || '').trim().toUpperCase(),
    adjustmentType,
    previousQuantity: Math.max(0, Number(previousQuantity || 0)),
    changedQuantity: Number(changedQuantity || 0),
    newQuantity: Math.max(0, Number(newQuantity || 0)),
    reason: String(reason || 'Inventory update'),
    notes: String(notes || ''),
    referenceId: String(referenceId || ''),
    actor: actor
      ? {
          id: String(actor.id || actor._id || ''),
          name: String(actor.name || 'System'),
          email: String(actor.email || ''),
          role: String(actor.role || 'system'),
        }
      : { id: '', name: 'System', email: '', role: 'system' },
    createdAt: new Date(),
  };

  if (!isDbReady()) {
    adminMemoryStore.stockMovements.unshift(entry);
    return entry;
  }

  const created = await StockMovement.create({
    productSlug: entry.productSlug,
    productName: entry.productName,
    brandName: entry.brandName,
    sku: entry.sku,
    batchId: entry.batchId,
    batchNumber: entry.batchNumber,
    adjustmentType: entry.adjustmentType,
    previousQuantity: entry.previousQuantity,
    changedQuantity: entry.changedQuantity,
    newQuantity: entry.newQuantity,
    reason: entry.reason,
    notes: entry.notes,
    referenceId: entry.referenceId,
    actor: entry.actor,
  });
  return created.toObject();
};

export const listAdminInventoryPaginated = async ({
  search = '',
  brand = '',
  category = '',
  stockStatus = '',
  sort = 'name_asc',
  page,
  limit,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const rows = await listAdminInventoryRows();

  const filtered = rows
    .filter((r) => {
      if (brand && r.brandSlug !== brand) return false;
      if (category && r.categorySlug !== category) return false;
      if (stockStatus && stockStatus !== 'all' && r.stockStatus !== stockStatus) return false;
      if (q) {
        const hay = `${r.sku} ${r.productName} ${r.brandName} ${r.categoryName} ${r.flavour} ${r.batchNumber}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === 'stock_asc') return a.stock - b.stock || a.productName.localeCompare(b.productName);
      if (sort === 'stock_desc') return b.stock - a.stock || a.productName.localeCompare(b.productName);
      if (sort === 'name_desc') return b.productName.localeCompare(a.productName);
      if (sort === 'updated_desc') {
        return new Date(b.lastUpdated || 0).getTime() - new Date(a.lastUpdated || 0).getTime();
      }
      return a.productName.localeCompare(b.productName) || a.sku.localeCompare(b.sku);
    });

  const total = filtered.length;
  const hasPaging = page !== undefined || limit !== undefined;
  const safeLimit = hasPaging ? Math.min(200, Math.max(1, Number(limit) || 20)) : Math.max(1, total || 20);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * safeLimit;
  const items = hasPaging ? filtered.slice(start, start + safeLimit) : filtered;

  return {
    items,
    meta: { page: safePage, limit: safeLimit, total, totalPages },
  };
};

export const getAdminInventorySummary = async () => {
  const rows = await listAdminInventoryRows();
  const sevenDaysAgo = Date.now() - 7 * 86400000;

  let recentMovementsCount = 0;
  if (!isDbReady()) {
    recentMovementsCount = adminMemoryStore.stockMovements.filter(
      (m) => new Date(m.createdAt).getTime() >= sevenDaysAgo
    ).length;
  } else {
    recentMovementsCount = await StockMovement.countDocuments({
      createdAt: { $gte: new Date(sevenDaysAgo) },
    });
  }

  let totalStockUnits = 0;
  let inStockSkus = 0;
  let lowStockSkus = 0;
  let outOfStockSkus = 0;
  let valuedSkuCount = 0;
  let totalCostValueInr = 0;

  const brandMap = new Map();
  const categoryMap = new Map();

  for (const r of rows) {
    const qty = Number(r.stock || 0);
    totalStockUnits += qty;
    if (r.stockStatus === 'out_of_stock') outOfStockSkus += 1;
    else if (r.stockStatus === 'low_stock') lowStockSkus += 1;
    else inStockSkus += 1;

    if (r.costPriceInr !== null && r.costPriceInr !== undefined && Number.isFinite(Number(r.costPriceInr))) {
      valuedSkuCount += 1;
      totalCostValueInr += Number(r.costPriceInr) * qty;
    }

    const bKey = r.brandSlug || 'unknown';
    const bEntry = brandMap.get(bKey) || {
      brandSlug: bKey,
      brandName: r.brandName || 'Unknown',
      skuCount: 0,
      totalUnits: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    };
    bEntry.skuCount += 1;
    bEntry.totalUnits += qty;
    if (r.stockStatus === 'low_stock') bEntry.lowStockCount += 1;
    if (r.stockStatus === 'out_of_stock') bEntry.outOfStockCount += 1;
    brandMap.set(bKey, bEntry);

    const cKey = r.categorySlug || 'uncategorized';
    const cEntry = categoryMap.get(cKey) || {
      categorySlug: cKey,
      categoryName: r.categoryName || 'Uncategorized',
      skuCount: 0,
      totalUnits: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    };
    cEntry.skuCount += 1;
    cEntry.totalUnits += qty;
    if (r.stockStatus === 'low_stock') cEntry.lowStockCount += 1;
    if (r.stockStatus === 'out_of_stock') cEntry.outOfStockCount += 1;
    categoryMap.set(cKey, cEntry);
  }

  return {
    totalInventoryItems: rows.length,
    totalStockUnits,
    inStockSkus,
    lowStockSkus,
    outOfStockSkus,
    inventoryCostValuation: {
      available: valuedSkuCount > 0,
      valuedSkuCount,
      totalSkus: rows.length,
      totalCostValueInr: valuedSkuCount > 0 ? Math.round(totalCostValueInr) : null,
    },
    recentAdjustmentsCount: recentMovementsCount,
    byBrand: Array.from(brandMap.values()).sort((a, b) => b.totalUnits - a.totalUnits),
    byCategory: Array.from(categoryMap.values()).sort((a, b) => b.totalUnits - a.totalUnits),
  };
};

export const adjustAdminInventoryStock = async (
  {
    productSlug,
    sku,
    adjustmentType,
    quantity,
    reason,
    notes,
    lowStockThreshold,
    costPriceInr,
  },
  adminUser = null
) => {
  const slug = String(productSlug || '').trim().toLowerCase();
  const skuUpper = String(sku || '').trim().toUpperCase();
  const qty = Number(quantity);

  let previousQuantity = 0;
  let newQuantity = 0;
  let changedQuantity = 0;
  let productName = slug;
  let brandName = '';

  if (!isDbReady()) {
    const prod = adminMemoryStore.products.get(slug);
    if (!prod) throw new ApiError(404, `Product '${slug}' not found.`);
    const variant = (prod.variants || []).find((v) => String(v.sku).toUpperCase() === skuUpper);
    if (!variant) throw new ApiError(404, `SKU '${skuUpper}' not found on ${prod.name}.`);

    const sold = devStore.stockSold.get(`${slug}::${skuUpper}`) || 0;
    previousQuantity = Math.max(0, Number(variant.stock ?? 0) - sold);

    if (adjustmentType === 'add' || adjustmentType === 'returned') {
      changedQuantity = qty;
      newQuantity = previousQuantity + qty;
    } else if (adjustmentType === 'remove' || adjustmentType === 'damaged') {
      changedQuantity = -qty;
      newQuantity = previousQuantity - qty;
    } else {
      newQuantity = qty;
      changedQuantity = newQuantity - previousQuantity;
    }

    if (newQuantity < 0) {
      throw new ApiError(
        409,
        `Cannot reduce SKU '${skuUpper}' by ${qty} units: only ${previousQuantity} units available (negative stock prohibited).`
      );
    }

    devStore.stockSold.delete(`${slug}::${skuUpper}`);
    variant.stock = newQuantity;
    if (lowStockThreshold !== undefined) {
      variant.lowStockThreshold = Number(lowStockThreshold);
    }
    if (costPriceInr !== undefined) {
      variant.costPriceInr = costPriceInr === null ? undefined : Number(costPriceInr);
    }
    prod.updatedAt = new Date();
    productName = prod.name;
    brandName = adminMemoryStore.brands.get(prod.brandSlug)?.name || prod.brandSlug || '';
  } else {
    const prod = await Product.findOne({ slug })
      .populate('brand', 'name slug')
      .lean();
    if (!prod) throw new ApiError(404, `Product '${slug}' not found.`);
    const variant = (prod.variants || []).find((v) => String(v.sku).toUpperCase() === skuUpper);
    if (!variant) throw new ApiError(404, `SKU '${skuUpper}' not found on ${prod.name}.`);

    previousQuantity = Number(variant.stock ?? 0);
    if (adjustmentType === 'add' || adjustmentType === 'returned') {
      changedQuantity = qty;
      newQuantity = previousQuantity + qty;
    } else if (adjustmentType === 'remove' || adjustmentType === 'damaged') {
      changedQuantity = -qty;
      newQuantity = previousQuantity - qty;
    } else {
      newQuantity = qty;
      changedQuantity = newQuantity - previousQuantity;
    }

    if (newQuantity < 0) {
      throw new ApiError(
        409,
        `Cannot reduce SKU '${skuUpper}' by ${qty} units: only ${previousQuantity} units available (negative stock prohibited).`
      );
    }

    const matchQuery = {
      slug,
      variants: {
        $elemMatch: {
          sku: skuUpper,
          ...(changedQuantity < 0 ? { stock: { $gte: Math.abs(changedQuantity) } } : {}),
        },
      },
    };
    const setPatch = { updatedAt: new Date() };
    if (lowStockThreshold !== undefined) {
      setPatch['variants.$.lowStockThreshold'] = Number(lowStockThreshold);
    }
    if (costPriceInr !== undefined) {
      setPatch['variants.$.costPriceInr'] = costPriceInr === null ? null : Number(costPriceInr);
    }

    const updated = await Product.findOneAndUpdate(
      matchQuery,
      {
        $inc: { 'variants.$.stock': changedQuantity },
        $set: setPatch,
      },
      { new: true }
    ).lean();

    if (!updated) {
      throw new ApiError(
        409,
        `Stock changed concurrently for SKU '${skuUpper}'. Refresh inventory and retry.`
      );
    }
    productName = prod.name;
    brandName = prod.brand?.name || '';
  }

  const movement = await recordStockMovement({
    productSlug: slug,
    productName,
    brandName,
    sku: skuUpper,
    adjustmentType,
    previousQuantity,
    changedQuantity,
    newQuantity,
    reason,
    notes,
    actor: adminUser,
  });

  const allRows = await listAdminInventoryRows();
  const updatedRow = allRows.find((r) => r.sku === skuUpper) || null;
  return { row: updatedRow, movement };
};

export const listAdminStockMovements = async ({
  search = '',
  adjustmentType = '',
  sku = '',
  from = '',
  to = '',
  page = 1,
  limit = 20,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const skuFilter = String(sku || '').trim().toUpperCase();
  const fromTime = from ? new Date(from).getTime() : null;
  const toTime = to ? new Date(to).getTime() + 86399999 : null;

  let all = [];
  if (!isDbReady()) {
    all = [...adminMemoryStore.stockMovements];
  } else {
    all = await StockMovement.find({}).sort({ createdAt: -1 }).lean();
  }

  const filtered = all
    .filter((m) => {
      if (adjustmentType && m.adjustmentType !== adjustmentType) return false;
      if (skuFilter && String(m.sku).toUpperCase() !== skuFilter) return false;
      const ts = new Date(m.createdAt).getTime();
      if (fromTime && ts < fromTime) return false;
      if (toTime && ts > toTime) return false;
      if (q) {
        const hay = `${m.sku} ${m.productName} ${m.brandName} ${m.reason} ${m.notes} ${m.referenceId} ${m.actor?.name || ''}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const total = filtered.length;
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * safeLimit;

  return {
    items: filtered.slice(start, start + safeLimit),
    meta: { page: safePage, limit: safeLimit, total, totalPages },
  };
};

export const updateInventoryVariant = async (payload, adminUser = null) => {
  const slug = String(payload.productSlug).trim().toLowerCase();
  const sku = String(payload.sku).trim().toUpperCase();

  if (
    payload.isDetailsVerified !== undefined &&
    adminUser &&
    adminUser.role !== 'admin'
  ) {
    throw new ApiError(
      403,
      'Only authorized administrators can modify product verification status.'
    );
  }

  if (!isDbReady()) {
    const prod = adminMemoryStore.products.get(slug);
    if (!prod) throw new ApiError(404, `Product '${slug}' not found.`);
    const variant = (prod.variants || []).find((v) => String(v.sku).toUpperCase() === sku);
    if (!variant) throw new ApiError(404, `SKU '${sku}' not found on ${prod.name}.`);

    if (payload.stock !== undefined) {
      const sold = devStore.stockSold.get(`${slug}::${sku}`) || 0;
      const prevQty = Math.max(0, Number(variant.stock ?? 0) - sold);
      const nextQty = Number(payload.stock);
      devStore.stockSold.delete(`${slug}::${sku}`);
      variant.stock = nextQty;
      if (prevQty !== nextQty) {
        await recordStockMovement({
          productSlug: slug,
          productName: prod.name,
          brandName: adminMemoryStore.brands.get(prod.brandSlug)?.name || '',
          sku,
          adjustmentType: 'adjust',
          previousQuantity: prevQty,
          changedQuantity: nextQty - prevQty,
          newQuantity: nextQty,
          reason: payload.reason || 'Inventory / Batch editor adjustment',
          notes: payload.notes || '',
          actor: adminUser,
        });
      }
    }
    if (payload.costPriceInr !== undefined) {
      variant.costPriceInr = payload.costPriceInr === null ? undefined : Number(payload.costPriceInr);
    }
    if (payload.lowStockThreshold !== undefined) variant.lowStockThreshold = Number(payload.lowStockThreshold);
    if (payload.priceInr !== undefined) variant.priceInr = Number(payload.priceInr);
    if (payload.mrpInr !== undefined) variant.mrpInr = Number(payload.mrpInr);
    if (payload.batchNumber !== undefined) variant.batchNumber = payload.batchNumber;
    if (payload.mfgDate !== undefined) variant.mfgDate = payload.mfgDate ? new Date(payload.mfgDate) : null;
    if (payload.expiryDate !== undefined) variant.expiryDate = payload.expiryDate ? new Date(payload.expiryDate) : null;
    if (payload.clearanceDiscountPercent !== undefined) {
      variant.clearanceDiscountPercent = Number(payload.clearanceDiscountPercent);
    }
    if (payload.isDetailsVerified !== undefined) prod.isDetailsVerified = Boolean(payload.isDetailsVerified);
    if (payload.fssaiLicense !== undefined) prod.fssaiLicense = payload.fssaiLicense;
    if (payload.allergens !== undefined) prod.allergens = payload.allergens;
    if (payload.usageDirections !== undefined) prod.usageDirections = payload.usageDirections;
    if (payload.ingredients !== undefined) prod.ingredients = payload.ingredients;
    if (payload.supplierInfo !== undefined) {
      prod.supplierInfo = { ...(prod.supplierInfo || {}), ...payload.supplierInfo };
    }
    prod.updatedAt = new Date();
    return hydrateMemoryProduct(prod);
  }

  const product = await Product.findOne({ slug });
  if (!product) throw new ApiError(404, `Product '${slug}' not found.`);
  const variant = product.variants.find((v) => String(v.sku).toUpperCase() === sku);
  if (!variant) throw new ApiError(404, `SKU '${sku}' not found on ${product.name}.`);

  if (payload.stock !== undefined) {
    const prevQty = Number(variant.stock ?? 0);
    const nextQty = Number(payload.stock);
    variant.stock = nextQty;
    if (prevQty !== nextQty) {
      await recordStockMovement({
        productSlug: slug,
        productName: product.name,
        sku,
        adjustmentType: 'adjust',
        previousQuantity: prevQty,
        changedQuantity: nextQty - prevQty,
        newQuantity: nextQty,
        reason: payload.reason || 'Inventory / Batch editor adjustment',
        notes: payload.notes || '',
        actor: adminUser,
      });
    }
  }
  if (payload.costPriceInr !== undefined) {
    variant.costPriceInr = payload.costPriceInr === null ? null : Number(payload.costPriceInr);
  }
  if (payload.lowStockThreshold !== undefined) variant.lowStockThreshold = Number(payload.lowStockThreshold);
  if (payload.priceInr !== undefined) variant.priceInr = Number(payload.priceInr);
  if (payload.mrpInr !== undefined) variant.mrpInr = Number(payload.mrpInr);
  if (payload.batchNumber !== undefined) variant.batchNumber = payload.batchNumber;
  if (payload.mfgDate !== undefined) variant.mfgDate = payload.mfgDate ? new Date(payload.mfgDate) : null;
  if (payload.expiryDate !== undefined) variant.expiryDate = payload.expiryDate ? new Date(payload.expiryDate) : null;
  if (payload.clearanceDiscountPercent !== undefined) {
    variant.clearanceDiscountPercent = Number(payload.clearanceDiscountPercent);
  }
  if (payload.isDetailsVerified !== undefined) product.isDetailsVerified = Boolean(payload.isDetailsVerified);
  if (payload.fssaiLicense !== undefined) product.fssaiLicense = payload.fssaiLicense;
  if (payload.allergens !== undefined) product.allergens = payload.allergens;
  if (payload.usageDirections !== undefined) product.usageDirections = payload.usageDirections;
  if (payload.ingredients !== undefined) product.ingredients = payload.ingredients;
  if (payload.supplierInfo !== undefined) {
    product.supplierInfo = {
      ...(product.supplierInfo?.toObject?.() || product.supplierInfo || {}),
      ...payload.supplierInfo,
    };
  }

  await product.save();
  return Product.findById(product._id)
    .populate('brand', 'name slug countryOfOrigin logoUrl')
    .populate('category', 'name slug')
    .lean();
};

export const listAdminBrandsAndCategories = async () => {
  const products = await listAdminProducts({ status: 'all' });
  const brandCounts = new Map();
  const catCounts = new Map();
  for (const p of products) {
    if (p.brand?.slug) brandCounts.set(p.brand.slug, (brandCounts.get(p.brand.slug) || 0) + 1);
    if (p.category?.slug) catCounts.set(p.category.slug, (catCounts.get(p.category.slug) || 0) + 1);
  }

  if (!isDbReady()) {
    return {
      brands: Array.from(adminMemoryStore.brands.values()).map((b) => ({
        ...b,
        productCount: brandCounts.get(b.slug) || 0,
      })),
      categories: Array.from(adminMemoryStore.categories.values())
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        .map((c) => ({
          ...c,
          productCount: catCounts.get(c.slug) || 0,
        })),
    };
  }

  const [brands, categories] = await Promise.all([
    Brand.find({}).sort({ name: 1 }).lean(),
    Category.find({}).sort({ displayOrder: 1, name: 1 }).lean(),
  ]);

  return {
    brands: brands.map((b) => ({ ...b, productCount: brandCounts.get(b.slug) || 0 })),
    categories: categories.map((c) => ({ ...c, productCount: catCounts.get(c.slug) || 0 })),
  };
};

export const saveAdminBrand = async (payload, existingSlug = null) => {
  const slug = String(existingSlug || payload.slug).trim().toLowerCase();
  const nameLower = String(payload.name || '').trim().toLowerCase();

  if (!isDbReady()) {
    if (!existingSlug && adminMemoryStore.brands.has(slug)) {
      throw new ApiError(409, `Brand '${slug}' already exists.`);
    }
    for (const b of adminMemoryStore.brands.values()) {
      if (b.slug !== slug && String(b.name || '').trim().toLowerCase() === nameLower) {
        throw new ApiError(409, `Another brand with name '${b.name}' already exists.`);
      }
    }
    const prev = adminMemoryStore.brands.get(slug);
    const saved = {
      ...(prev || {}),
      _id: prev?._id || slug,
      ...payload,
      slug,
      createdAt: prev?.createdAt || new Date(),
      updatedAt: new Date(),
    };
    adminMemoryStore.brands.set(slug, saved);
    return saved;
  }

  if (!existingSlug) {
    const dup = await Brand.findOne({ slug }).lean();
    if (dup) throw new ApiError(409, `Brand '${slug}' already exists.`);
  }
  const existingBrands = await Brand.find({ slug: { $ne: slug } }).select('name').lean();
  if (existingBrands.some((b) => String(b.name || '').trim().toLowerCase() === nameLower)) {
    throw new ApiError(409, `Another brand with name '${payload.name}' already exists.`);
  }

  if (!existingSlug) {
    return Brand.create({ ...payload, slug });
  }
  const updated = await Brand.findOneAndUpdate(
    { slug },
    { $set: { ...payload, slug } },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(404, `Brand '${slug}' not found.`);
  return updated;
};

export const saveAdminCategory = async (payload, existingSlug = null) => {
  const slug = String(existingSlug || payload.slug).trim().toLowerCase();
  const nameLower = String(payload.name || '').trim().toLowerCase();

  if (!isDbReady()) {
    if (!existingSlug && adminMemoryStore.categories.has(slug)) {
      throw new ApiError(409, `Category '${slug}' already exists.`);
    }
    for (const c of adminMemoryStore.categories.values()) {
      if (c.slug !== slug && String(c.name || '').trim().toLowerCase() === nameLower) {
        throw new ApiError(409, `Another category with name '${c.name}' already exists.`);
      }
    }
    const prev = adminMemoryStore.categories.get(slug);
    const saved = {
      ...(prev || {}),
      _id: prev?._id || slug,
      ...payload,
      slug,
      createdAt: prev?.createdAt || new Date(),
      updatedAt: new Date(),
    };
    adminMemoryStore.categories.set(slug, saved);
    return saved;
  }

  if (!existingSlug) {
    const dup = await Category.findOne({ slug }).lean();
    if (dup) throw new ApiError(409, `Category '${slug}' already exists.`);
  }
  const existingCats = await Category.find({ slug: { $ne: slug } }).select('name').lean();
  if (existingCats.some((c) => String(c.name || '').trim().toLowerCase() === nameLower)) {
    throw new ApiError(409, `Another category with name '${payload.name}' already exists.`);
  }

  if (!existingSlug) {
    return Category.create({ ...payload, slug });
  }
  const updated = await Category.findOneAndUpdate(
    { slug },
    { $set: { ...payload, slug } },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(404, `Category '${slug}' not found.`);
  return updated;
};

export const importCatalogCsvRows = async (
  rows = [],
  { dryRun = false, confirmOverwrite = false } = {},
  adminUser = null
) => {
  const [products, taxonomy] = await Promise.all([
    listAdminProducts({ status: 'all' }),
    listAdminBrandsAndCategories(),
  ]);

  const productBySlug = new Map(products.map((p) => [p.slug, p]));
  const skuOwnerMap = new Map();
  for (const p of products) {
    for (const v of p.variants || []) {
      skuOwnerMap.set(String(v.sku).toUpperCase(), { slug: p.slug, variant: v });
    }
  }
  const brandSet = new Set(taxonomy.brands.map((b) => b.slug));
  const catSet = new Set(taxonomy.categories.map((c) => c.slug));
  const csvSeenSkus = new Set();

  const previewRows = [];
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const rowNumber = i + 1;
    const slug = String(r.slug || '').trim().toLowerCase();
    const sku = String(r.sku || '').trim().toUpperCase();
    const name = String(r.name || '').trim();
    const brandSlug = String(r.brandSlug || '').trim().toLowerCase();
    const categorySlug = String(r.categorySlug || '').trim().toLowerCase();
    const priceInr = Number(r.priceInr);
    const mrpInr = Number(r.mrpInr !== undefined && r.mrpInr !== '' ? r.mrpInr : r.priceInr);
    const stock = Number(r.stock);
    const imageUrl = String(r.imageUrl || '').trim();
    const flavour = String(r.flavour || 'Unflavoured').trim();
    const sizeLabel = String(r.sizeLabel || 'Standard').trim();

    let rowError = '';
    if (!slug || !name || !brandSlug || !categorySlug || !sku) {
      rowError = 'Missing required column (slug, name, brandSlug, categorySlug, sku).';
    } else if (!/^[a-z0-9-]+$/.test(slug)) {
      rowError = `Invalid slug '${slug}'.`;
    } else if (!brandSet.has(brandSlug)) {
      rowError = `Unknown brandSlug '${brandSlug}'.`;
    } else if (!catSet.has(categorySlug)) {
      rowError = `Unknown categorySlug '${categorySlug}'.`;
    } else if (!Number.isFinite(priceInr) || priceInr <= 0) {
      rowError = 'Selling price must be greater than 0.';
    } else if (!Number.isFinite(mrpInr) || mrpInr < priceInr) {
      rowError = 'MRP must be >= selling price.';
    } else if (!Number.isInteger(stock) || stock < 0) {
      rowError = 'Stock must be a non-negative integer.';
    } else if (csvSeenSkus.has(sku)) {
      rowError = `Duplicate SKU '${sku}' found inside CSV file.`;
    }

    if (sku) csvSeenSkus.add(sku);

    const existingOwner = skuOwnerMap.get(sku);
    if (!rowError && existingOwner && existingOwner.slug !== slug) {
      rowError = `SKU '${sku}' belongs to different product '${existingOwner.slug}'.`;
    }

    const existingProd = productBySlug.get(slug);
    let action = 'create';
    let changes = [];
    if (!rowError && !existingProd && !imageUrl) {
      rowError = 'New products require a valid product imageUrl column.';
    }

    if (!rowError && existingProd) {
      const existingVar = (existingProd.variants || []).find(
        (v) => String(v.sku).toUpperCase() === sku
      );
      if (existingVar) {
        action = 'update_existing';
        if (Number(existingVar.priceInr) !== priceInr) {
          changes.push(`Price: ${existingVar.priceInr} -> ${priceInr}`);
        }
        if (Number(existingVar.mrpInr) !== mrpInr) {
          changes.push(`MRP: ${existingVar.mrpInr} -> ${mrpInr}`);
        }
        if (Number(existingVar.stock) !== stock) {
          changes.push(`Stock: ${existingVar.stock} -> ${stock}`);
        }
        if (changes.length === 0) changes.push('No numeric stock/price changes');
      } else {
        action = 'add_variant';
        changes.push(`Add variant ${flavour} (${sizeLabel})`);
      }
    } else if (!rowError) {
      changes.push('Create new product & SKU');
    }

    previewRows.push({
      rowNumber,
      action: rowError ? 'error' : action,
      slug,
      name,
      brandSlug,
      categorySlug,
      sku,
      flavour,
      sizeLabel,
      priceInr: Number.isFinite(priceInr) ? priceInr : 0,
      mrpInr: Number.isFinite(mrpInr) ? mrpInr : 0,
      stock: Number.isFinite(stock) ? stock : 0,
      changes,
      error: rowError,
    });
  }

  const summary = {
    totalRows: previewRows.length,
    createCount: previewRows.filter((r) => r.action === 'create').length,
    addVariantCount: previewRows.filter((r) => r.action === 'add_variant').length,
    updateExistingCount: previewRows.filter((r) => r.action === 'update_existing').length,
    errorCount: previewRows.filter((r) => r.action === 'error').length,
    requiresOverwriteConfirm: previewRows.some((r) => r.action === 'update_existing'),
  };

  if (dryRun) {
    return { dryRun: true, summary, previewRows };
  }

  if (summary.errorCount > 0) {
    throw new ApiError(
      400,
      `CSV validation failed with ${summary.errorCount} row error(s). Please resolve them before importing.`
    );
  }

  if (summary.requiresOverwriteConfirm && !confirmOverwrite) {
    throw new ApiError(
      409,
      'Explicit confirmation is required before overwriting existing products or stock values.'
    );
  }

  let createdCount = 0;
  let updatedCount = 0;
  const errors = [];

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const pRow = previewRows[i];
    try {
      const existing = (await listAdminProducts({ status: 'all' })).find((p) => p.slug === pRow.slug);
      const imageUrl = String(r.imageUrl || '').trim();
      const variantEntry = {
        sku: pRow.sku,
        variantName: String(r.variantName || `${pRow.flavour} – ${pRow.sizeLabel}`).trim(),
        flavour: pRow.flavour,
        sizeLabel: pRow.sizeLabel,
        priceInr: pRow.priceInr,
        mrpInr: pRow.mrpInr,
        stock: pRow.stock,
        lowStockThreshold: Number(r.lowStockThreshold ?? 5),
        batchNumber: String(r.batchNumber || '').trim(),
        expiryDate: r.expiryDate || null,
        images: [
          {
            url: imageUrl || existing?.images?.[0]?.url,
            alt: pRow.name,
            angle: 'front',
            isPrimary: true,
            isPlaceholder: false,
            sourceType: 'official_brand',
            width: 1000,
            height: 1000,
          },
        ],
      };

      if (existing) {
        const nextVariants = [...(existing.variants || [])];
        const vIdx = nextVariants.findIndex((v) => String(v.sku).toUpperCase() === variantEntry.sku);
        if (vIdx >= 0) nextVariants[vIdx] = { ...nextVariants[vIdx], ...variantEntry };
        else nextVariants.push(variantEntry);

        await saveAdminProduct(
          {
            name: pRow.name,
            slug: pRow.slug,
            brandSlug: pRow.brandSlug,
            categorySlug: pRow.categorySlug,
            formFactor: r.formFactor || existing.formFactor || 'tub',
            shortDescription: r.shortDescription || existing.shortDescription,
            description: r.description || existing.description,
            isFeatured: existing.isFeatured,
            isBestSeller: existing.isBestSeller,
            isNewArrival: Boolean(existing.isNewArrival),
            isDetailsVerified: Boolean(existing.isDetailsVerified),
            isActive: existing.isActive !== false,
            images: existing.images,
            variants: nextVariants,
          },
          pRow.slug,
          adminUser
        );
        updatedCount += 1;
      } else {
        await saveAdminProduct(
          {
            name: pRow.name,
            slug: pRow.slug,
            brandSlug: pRow.brandSlug,
            categorySlug: pRow.categorySlug,
            formFactor: r.formFactor || 'tub',
            shortDescription: r.shortDescription || `${pRow.name} sports nutrition supplement.`,
            description:
              r.description ||
              `${pRow.name}. Refer to the physical container label for official nutritional values and allergen declarations.`,
            isFeatured: false,
            isBestSeller: false,
            isNewArrival: false,
            isDetailsVerified: false,
            isActive: true,
            images: variantEntry.images,
            variants: [variantEntry],
          },
          null,
          adminUser
        );
        createdCount += 1;
      }
    } catch (err) {
      errors.push({ row: i + 1, message: err.message });
    }
  }

  return { dryRun: false, createdCount, updatedCount, errors };
};

export const listAdminReviews = async () => {
  const products = await listAdminProducts({ status: 'all' });
  const list = [];
  for (const p of products) {
    (p.reviews || []).forEach((r, idx) => {
      list.push({
        id: String(r._id || `${p.slug}::${idx}`),
        productSlug: p.slug,
        productName: p.name,
        brandName: p.brand?.name || '',
        authorName: r.authorName,
        rating: r.rating,
        title: r.title || '',
        comment: r.comment,
        verifiedPurchase: Boolean(r.verifiedPurchase),
        status: r.status || 'approved',
        createdAt: r.createdAt || p.createdAt,
      });
    });
  }
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const moderateAdminReview = async (productSlug, reviewId, { status, remove = false }) => {
  const slug = String(productSlug).trim().toLowerCase();
  if (!isDbReady()) {
    const prod = adminMemoryStore.products.get(slug);
    if (!prod) throw new ApiError(404, `Product '${slug}' not found.`);
    const idx = (prod.reviews || []).findIndex(
      (r, i) => String(r._id || `${slug}::${i}`) === String(reviewId)
    );
    if (idx < 0) throw new ApiError(404, 'Review not found.');
    if (remove) prod.reviews.splice(idx, 1);
    else if (status) prod.reviews[idx].status = status;
    return { updated: true };
  }

  const prod = await Product.findOne({ slug });
  if (!prod) throw new ApiError(404, `Product '${slug}' not found.`);
  const review = prod.reviews.id(reviewId);
  if (!review) throw new ApiError(404, 'Review not found.');
  if (remove) review.deleteOne();
  else if (status) review.status = status;
  await prod.save();
  return { updated: true };
};
