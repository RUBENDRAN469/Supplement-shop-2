import mongoose from 'mongoose';
import { Product } from '../../models/Product.model.js';
import { devStore, newDevId } from '../../services/devMemoryStore.js';
import { ApiError } from '../../utils/ApiError.js';
import { Batch } from '../models/Batch.model.js';
import { StockMovement } from '../models/StockMovement.model.js';
import { listAdminProducts, recordStockMovement } from './adminCatalog.service.js';
import { adminMemoryStore } from './adminMemoryStore.js';

const isDbReady = () => mongoose.connection.readyState === 1;
const DAY_MS = 86400000;

export const computeBatchExpiryMeta = (batch, nowMs = Date.now()) => {
  const expMs = batch.expiryDate ? new Date(batch.expiryDate).getTime() : null;
  const daysUntilExpiry = expMs !== null ? Math.ceil((expMs - nowMs) / DAY_MS) : null;
  const isExpired = expMs !== null && expMs <= nowMs;

  let expiryBucket = 'missing_expiry';
  if (expMs !== null) {
    if (isExpired) expiryBucket = 'expired';
    else if (daysUntilExpiry <= 30) expiryBucket = '30d';
    else if (daysUntilExpiry <= 60) expiryBucket = '60d';
    else if (daysUntilExpiry <= 90) expiryBucket = '90d';
    else expiryBucket = 'healthy';
  }

  let effectiveStatus = batch.status || 'active';
  if (effectiveStatus === 'active' && isExpired) {
    effectiveStatus = 'expired';
  } else if (effectiveStatus === 'active' && Number(batch.quantityAvailable || 0) <= 0) {
    effectiveStatus = 'depleted';
  }

  const sellableQuantity =
    batch.status === 'active' && !isExpired ? Math.max(0, Number(batch.quantityAvailable || 0)) : 0;

  const blockedUnits =
    batch.status === 'blocked' || batch.status === 'recalled' || isExpired
      ? Math.max(0, Number(batch.quantityAvailable || 0), Number(batch.blockedQuantity || 0))
      : 0;

  return {
    ...batch,
    daysUntilExpiry,
    isExpired,
    expiryBucket,
    effectiveStatus,
    sellableQuantity,
    blockedUnits,
  };
};

const loadBatchesRaw = async (filter = {}) => {
  if (!isDbReady()) {
    let list = Array.from(adminMemoryStore.batches.values());
    if (filter.sku) {
      const s = String(filter.sku).toUpperCase();
      list = list.filter((b) => String(b.sku).toUpperCase() === s);
    }
    if (filter.productSlug) {
      const ps = String(filter.productSlug).toLowerCase();
      list = list.filter((b) => String(b.productSlug).toLowerCase() === ps);
    }
    return list;
  }

  const q = {};
  if (filter.sku) q.sku = String(filter.sku).toUpperCase();
  if (filter.productSlug) q.productSlug = String(filter.productSlug).toLowerCase();
  return Batch.find(q).lean();
};

const sortFefoEligibleBatches = (batches) =>
  [...batches].sort((a, b) => {
    const aExp = a.expiryDate ? new Date(a.expiryDate).getTime() : Number.POSITIVE_INFINITY;
    const bExp = b.expiryDate ? new Date(b.expiryDate).getTime() : Number.POSITIVE_INFINITY;
    if (aExp !== bExp) return aExp - bExp;
    return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
  });

export const syncSkuStockFromBatches = async (productSlug, sku) => {
  const slug = String(productSlug).trim().toLowerCase();
  const skuUpper = String(sku).trim().toUpperCase();
  const nowMs = Date.now();

  const rawBatches = await loadBatchesRaw({ productSlug: slug, sku: skuUpper });
  if (rawBatches.length === 0) {
    return null;
  }

  const enriched = rawBatches.map((b) => computeBatchExpiryMeta(b, nowMs));
  const activeSellable = sortFefoEligibleBatches(
    enriched.filter((b) => b.status === 'active' && !b.isExpired && b.quantityAvailable > 0)
  );
  const totalSellableStock = activeSellable.reduce(
    (sum, b) => sum + Number(b.quantityAvailable || 0),
    0
  );
  const nextFefoBatch = activeSellable[0] || enriched[0];

  if (!isDbReady()) {
    const prod = adminMemoryStore.products.get(slug);
    const variant = prod?.variants?.find((v) => String(v.sku).toUpperCase() === skuUpper);
    if (variant) {
      devStore.stockSold.delete(`${slug}::${skuUpper}`);
      variant.stock = totalSellableStock;
      variant.batchNumber = nextFefoBatch?.batchNumber || '';
      variant.mfgDate = nextFefoBatch?.mfgDate || null;
      variant.expiryDate = nextFefoBatch?.expiryDate || null;
      variant.clearanceDiscountPercent = Number(nextFefoBatch?.clearanceDiscountPercent || 0);
      prod.updatedAt = new Date();
    }
    return { totalSellableStock, activeBatchCount: activeSellable.length };
  }

  await Product.updateOne(
    { slug, 'variants.sku': skuUpper },
    {
      $set: {
        'variants.$.stock': totalSellableStock,
        'variants.$.batchNumber': nextFefoBatch?.batchNumber || '',
        'variants.$.mfgDate': nextFefoBatch?.mfgDate || null,
        'variants.$.expiryDate': nextFefoBatch?.expiryDate || null,
        'variants.$.clearanceDiscountPercent': Number(nextFefoBatch?.clearanceDiscountPercent || 0),
        updatedAt: new Date(),
      },
    }
  );

  return { totalSellableStock, activeBatchCount: activeSellable.length };
};

export const getAvailableSellableBatchStock = async (productSlug, sku) => {
  const slug = String(productSlug).trim().toLowerCase();
  const skuUpper = String(sku).trim().toUpperCase();
  const raw = await loadBatchesRaw({ productSlug: slug, sku: skuUpper });
  if (raw.length === 0) {
    return { hasBatches: false, sellableStock: null, hasExpiredBatches: false };
  }

  const nowMs = Date.now();
  const enriched = raw.map((b) => computeBatchExpiryMeta(b, nowMs));
  const sellableStock = enriched.reduce((sum, b) => sum + b.sellableQuantity, 0);
  const hasExpiredBatches = enriched.some((b) => b.isExpired && Number(b.quantityAvailable || 0) > 0);
  return { hasBatches: true, sellableStock, hasExpiredBatches };
};

export const allocateFefoBatchesForItem = async ({
  productSlug,
  sku,
  quantity,
  orderNumber = '',
  session = null,
}) => {
  const slug = String(productSlug).trim().toLowerCase();
  const skuUpper = String(sku).trim().toUpperCase();
  const qtyNeeded = Math.max(1, Number(quantity || 1));
  const nowMs = Date.now();

  const raw = await loadBatchesRaw({ productSlug: slug, sku: skuUpper });
  if (raw.length === 0) {
    return { usedFefo: false, allocations: [] };
  }

  const eligible = sortFefoEligibleBatches(
    raw
      .map((b) => computeBatchExpiryMeta(b, nowMs))
      .filter((b) => b.status === 'active' && !b.isExpired && b.quantityAvailable > 0)
  );

  const totalEligible = eligible.reduce((s, b) => s + Number(b.quantityAvailable || 0), 0);
  if (totalEligible < qtyNeeded) {
    throw new ApiError(
      409,
      `Insufficient non-expired eligible batch stock for SKU ${skuUpper} (${totalEligible} available, ${qtyNeeded} requested).`
    );
  }

  let remaining = qtyNeeded;
  const allocations = [];

  for (const batch of eligible) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, Number(batch.quantityAvailable || 0));
    if (take <= 0) continue;

    if (!isDbReady()) {
      const memBatch = adminMemoryStore.batches.get(String(batch._id));
      if (!memBatch || memBatch.status !== 'active' || memBatch.quantityAvailable < take) {
        throw new ApiError(409, `Concurrent batch depletion detected for ${batch.batchNumber}.`);
      }
      const prevQty = Number(memBatch.quantityAvailable);
      memBatch.quantityAvailable = prevQty - take;
      memBatch.updatedAt = new Date();

      allocations.push({
        batchId: String(memBatch._id),
        batchNumber: memBatch.batchNumber,
        expiryDate: memBatch.expiryDate || null,
        quantity: take,
      });

      await recordStockMovement({
        productSlug: slug,
        productName: memBatch.productName,
        brandName: memBatch.brandName,
        sku: skuUpper,
        batchId: String(memBatch._id),
        batchNumber: memBatch.batchNumber,
        adjustmentType: 'order_deduction',
        previousQuantity: prevQty,
        changedQuantity: -take,
        newQuantity: prevQty - take,
        reason: `FEFO allocation for Order ${orderNumber || 'checkout'}`,
        notes: `Batch ${memBatch.batchNumber} supplied ${take} unit(s)`,
        referenceId: orderNumber,
        actor: { name: 'FEFO Checkout Allocator', role: 'gateway' },
      });
    } else {
      const updated = await Batch.findOneAndUpdate(
        {
          _id: batch._id,
          status: 'active',
          quantityAvailable: { $gte: take },
        },
        { $inc: { quantityAvailable: -take }, $set: { updatedAt: new Date() } },
        { new: true, ...(session ? { session } : {}) }
      ).lean();

      if (!updated) {
        throw new ApiError(409, `Concurrent batch depletion detected for ${batch.batchNumber}.`);
      }

      const newQty = Number(updated.quantityAvailable || 0);
      allocations.push({
        batchId: String(updated._id),
        batchNumber: updated.batchNumber,
        expiryDate: updated.expiryDate || null,
        quantity: take,
      });

      await recordStockMovement({
        productSlug: slug,
        productName: updated.productName,
        brandName: updated.brandName,
        sku: skuUpper,
        batchId: String(updated._id),
        batchNumber: updated.batchNumber,
        adjustmentType: 'order_deduction',
        previousQuantity: newQty + take,
        changedQuantity: -take,
        newQuantity: newQty,
        reason: `FEFO allocation for Order ${orderNumber || 'checkout'}`,
        notes: `Batch ${updated.batchNumber} supplied ${take} unit(s)`,
        referenceId: orderNumber,
        actor: { name: 'FEFO Checkout Allocator', role: 'gateway' },
      });
    }

    remaining -= take;
  }

  await syncSkuStockFromBatches(slug, skuUpper);
  return { usedFefo: true, allocations };
};

export const restoreFefoBatchesForItem = async ({
  productSlug,
  sku,
  batchAllocations = [],
  orderNumber = '',
  movementType = 'order_cancellation_restore',
  actor = null,
  reason = '',
}) => {
  const slug = String(productSlug).trim().toLowerCase();
  const skuUpper = String(sku).trim().toUpperCase();
  if (!Array.isArray(batchAllocations) || batchAllocations.length === 0) {
    return false;
  }

  const nowMs = Date.now();
  for (const alloc of batchAllocations) {
    const qty = Math.max(0, Number(alloc.quantity || 0));
    if (qty <= 0 || !alloc.batchId) continue;

    if (!isDbReady()) {
      const memBatch = adminMemoryStore.batches.get(String(alloc.batchId));
      if (!memBatch) continue;
      const prevQty = Number(memBatch.quantityAvailable || 0);
      const isExpired = memBatch.expiryDate && new Date(memBatch.expiryDate).getTime() <= nowMs;
      if (isExpired || memBatch.status === 'recalled' || memBatch.status === 'blocked') {
        memBatch.blockedQuantity = Number(memBatch.blockedQuantity || 0) + qty;
        await recordStockMovement({
          productSlug: slug,
          productName: memBatch.productName,
          brandName: memBatch.brandName,
          sku: skuUpper,
          batchId: String(memBatch._id),
          batchNumber: memBatch.batchNumber,
          adjustmentType: movementType,
          previousQuantity: prevQty,
          changedQuantity: 0,
          newQuantity: prevQty,
          reason: `${reason || 'Returned'} (quarantined: batch is ${isExpired ? 'expired' : memBatch.status})`,
          notes: `${qty} unit(s) NOT returned to active stock`,
          referenceId: orderNumber,
          actor,
        });
      } else {
        memBatch.quantityAvailable = prevQty + qty;
        memBatch.updatedAt = new Date();
        await recordStockMovement({
          productSlug: slug,
          productName: memBatch.productName,
          brandName: memBatch.brandName,
          sku: skuUpper,
          batchId: String(memBatch._id),
          batchNumber: memBatch.batchNumber,
          adjustmentType: movementType,
          previousQuantity: prevQty,
          changedQuantity: qty,
          newQuantity: prevQty + qty,
          reason: reason || `Restored to batch ${memBatch.batchNumber} (${orderNumber})`,
          referenceId: orderNumber,
          actor,
        });
      }
    } else {
      const batchDoc = await Batch.findById(alloc.batchId).lean();
      if (!batchDoc) continue;
      const isExpired = batchDoc.expiryDate && new Date(batchDoc.expiryDate).getTime() <= nowMs;
      if (isExpired || batchDoc.status === 'recalled' || batchDoc.status === 'blocked') {
        await Batch.updateOne({ _id: batchDoc._id }, { $inc: { blockedQuantity: qty } });
        await recordStockMovement({
          productSlug: slug,
          productName: batchDoc.productName,
          brandName: batchDoc.brandName,
          sku: skuUpper,
          batchId: String(batchDoc._id),
          batchNumber: batchDoc.batchNumber,
          adjustmentType: movementType,
          previousQuantity: batchDoc.quantityAvailable,
          changedQuantity: 0,
          newQuantity: batchDoc.quantityAvailable,
          reason: `${reason || 'Returned'} (quarantined: batch is ${isExpired ? 'expired' : batchDoc.status})`,
          notes: `${qty} unit(s) quarantined outside active sellable stock`,
          referenceId: orderNumber,
          actor,
        });
      } else {
        const updated = await Batch.findByIdAndUpdate(
          batchDoc._id,
          { $inc: { quantityAvailable: qty }, $set: { updatedAt: new Date() } },
          { new: true }
        ).lean();
        await recordStockMovement({
          productSlug: slug,
          productName: batchDoc.productName,
          brandName: batchDoc.brandName,
          sku: skuUpper,
          batchId: String(batchDoc._id),
          batchNumber: batchDoc.batchNumber,
          adjustmentType: movementType,
          previousQuantity: Math.max(0, Number(updated?.quantityAvailable || 0) - qty),
          changedQuantity: qty,
          newQuantity: Number(updated?.quantityAvailable || 0),
          reason: reason || `Restored to batch ${batchDoc.batchNumber} (${orderNumber})`,
          referenceId: orderNumber,
          actor,
        });
      }
    }
  }

  await syncSkuStockFromBatches(slug, skuUpper);
  return true;
};

export const createAdminBatch = async (payload, adminUser = null) => {
  const slug = String(payload.productSlug).trim().toLowerCase();
  const skuUpper = String(payload.sku).trim().toUpperCase();
  const batchNumber = String(payload.batchNumber).trim().toUpperCase();
  const mfgDate = payload.mfgDate ? new Date(payload.mfgDate) : null;
  const expiryDate = payload.expiryDate ? new Date(payload.expiryDate) : null;

  if (mfgDate && Number.isNaN(mfgDate.getTime())) {
    throw new ApiError(400, 'Invalid manufacturing date.');
  }
  if (expiryDate && Number.isNaN(expiryDate.getTime())) {
    throw new ApiError(400, 'Invalid expiry date.');
  }
  if (mfgDate && expiryDate && expiryDate.getTime() <= mfgDate.getTime()) {
    throw new ApiError(400, 'Expiry date must be later than manufacturing date.');
  }
  if (expiryDate && expiryDate.getTime() <= Date.now()) {
    throw new ApiError(
      400,
      'Cannot add an already-expired batch as active sellable stock.'
    );
  }

  const allProducts = await listAdminProducts({ status: 'all' });
  const product = allProducts.find((p) => p.slug === slug);
  if (!product) throw new ApiError(404, `Product '${slug}' not found.`);
  const variant = (product.variants || []).find((v) => String(v.sku).toUpperCase() === skuUpper);
  if (!variant) throw new ApiError(404, `SKU '${skuUpper}' not found on ${product.name}.`);

  const existingForSku = await loadBatchesRaw({ productSlug: slug, sku: skuUpper });
  if (existingForSku.some((b) => String(b.batchNumber).toUpperCase() === batchNumber)) {
    throw new ApiError(
      409,
      `Batch '${batchNumber}' already exists for SKU '${skuUpper}'. Edit the existing batch instead.`
    );
  }

  const qtyReceived = Number(payload.quantityReceived);
  const actor = adminUser
    ? {
        id: String(adminUser.id || adminUser._id || ''),
        name: String(adminUser.name || 'Admin'),
        email: String(adminUser.email || ''),
        role: String(adminUser.role || 'admin'),
      }
    : undefined;

  let createdBatch;
  const batchDocData = {
    batchNumber,
    product: mongoose.isValidObjectId(product._id) ? product._id : undefined,
    productSlug: slug,
    productName: product.name,
    brandName: product.brand?.name || '',
    brandSlug: product.brand?.slug || '',
    categoryName: product.category?.name || '',
    categorySlug: product.category?.slug || '',
    sku: skuUpper,
    flavour: variant.flavour || '',
    sizeLabel: variant.sizeLabel || '',
    mfgDate,
    expiryDate,
    supplierName: payload.supplierName || '',
    distributorName: payload.distributorName || '',
    supplierContact: payload.supplierContact || '',
    invoiceRef: payload.invoiceRef || '',
    quantityReceived: qtyReceived,
    quantityAvailable: qtyReceived,
    blockedQuantity: 0,
    status: 'active',
    statusReason: '',
    clearanceDiscountPercent: Number(payload.clearanceDiscountPercent || 0),
    createdBy: actor,
  };

  if (!isDbReady()) {
    const id = newDevId();
    createdBatch = { _id: id, ...batchDocData, createdAt: new Date(), updatedAt: new Date() };
    adminMemoryStore.batches.set(id, createdBatch);
  } else {
    const doc = await Batch.create(batchDocData);
    createdBatch = doc.toObject();
  }

  await syncSkuStockFromBatches(slug, skuUpper);

  await recordStockMovement({
    productSlug: slug,
    productName: product.name,
    brandName: product.brand?.name || '',
    sku: skuUpper,
    batchId: String(createdBatch._id),
    batchNumber,
    adjustmentType: 'batch_received',
    previousQuantity: 0,
    changedQuantity: qtyReceived,
    newQuantity: qtyReceived,
    reason: `Batch ${batchNumber} received`,
    notes: payload.invoiceRef ? `Invoice: ${payload.invoiceRef}` : 'Batch stock recorded',
    referenceId: payload.invoiceRef || batchNumber,
    actor: adminUser,
  });

  return computeBatchExpiryMeta(createdBatch);
};

export const updateAdminBatch = async (batchId, payload, adminUser = null) => {
  let existing;
  if (!isDbReady()) {
    existing = adminMemoryStore.batches.get(String(batchId));
  } else {
    existing = await Batch.findById(batchId).lean();
  }
  if (!existing) throw new ApiError(404, 'Batch record not found.');

  const nextMfg =
    payload.mfgDate !== undefined
      ? payload.mfgDate
        ? new Date(payload.mfgDate)
        : null
      : existing.mfgDate;
  const nextExp =
    payload.expiryDate !== undefined
      ? payload.expiryDate
        ? new Date(payload.expiryDate)
        : null
      : existing.expiryDate;

  if (nextMfg && nextExp && new Date(nextExp).getTime() <= new Date(nextMfg).getTime()) {
    throw new ApiError(400, 'Expiry date must be later than manufacturing date.');
  }

  const nextAvailable =
    payload.quantityAvailable !== undefined
      ? Number(payload.quantityAvailable)
      : Number(existing.quantityAvailable);

  if (nextAvailable < 0) {
    throw new ApiError(400, 'Available batch quantity cannot be negative.');
  }

  const nextNumber = payload.batchNumber
    ? String(payload.batchNumber).trim().toUpperCase()
    : existing.batchNumber;

  if (nextNumber !== existing.batchNumber) {
    const skuBatches = await loadBatchesRaw({
      productSlug: existing.productSlug,
      sku: existing.sku,
    });
    if (
      skuBatches.some(
        (b) => String(b._id) !== String(existing._id) && String(b.batchNumber).toUpperCase() === nextNumber
      )
    ) {
      throw new ApiError(409, `Batch '${nextNumber}' already exists on SKU '${existing.sku}'.`);
    }
  }

  const patch = {
    batchNumber: nextNumber,
    mfgDate: nextMfg,
    expiryDate: nextExp,
    supplierName: payload.supplierName ?? existing.supplierName,
    distributorName: payload.distributorName ?? existing.distributorName,
    supplierContact: payload.supplierContact ?? existing.supplierContact,
    invoiceRef: payload.invoiceRef ?? existing.invoiceRef,
    quantityReceived:
      payload.quantityReceived !== undefined
        ? Number(payload.quantityReceived)
        : existing.quantityReceived,
    quantityAvailable: nextAvailable,
    clearanceDiscountPercent:
      payload.clearanceDiscountPercent !== undefined
        ? Number(payload.clearanceDiscountPercent)
        : existing.clearanceDiscountPercent,
    updatedAt: new Date(),
  };

  let updated;
  if (!isDbReady()) {
    updated = { ...existing, ...patch };
    adminMemoryStore.batches.set(String(batchId), updated);
  } else {
    updated = await Batch.findByIdAndUpdate(batchId, { $set: patch }, { new: true }).lean();
  }

  if (nextAvailable !== Number(existing.quantityAvailable)) {
    await recordStockMovement({
      productSlug: existing.productSlug,
      productName: existing.productName,
      brandName: existing.brandName,
      sku: existing.sku,
      batchId: String(existing._id),
      batchNumber: nextNumber,
      adjustmentType: 'batch_adjusted',
      previousQuantity: Number(existing.quantityAvailable),
      changedQuantity: nextAvailable - Number(existing.quantityAvailable),
      newQuantity: nextAvailable,
      reason: payload.reason || `Batch ${nextNumber} edited`,
      notes: 'Manual batch quantity update',
      actor: adminUser,
    });
  }

  await syncSkuStockFromBatches(existing.productSlug, existing.sku);
  return computeBatchExpiryMeta(updated);
};

export const setAdminBatchStatus = async (batchId, { status, reason }, adminUser = null) => {
  let existing;
  if (!isDbReady()) {
    existing = adminMemoryStore.batches.get(String(batchId));
  } else {
    existing = await Batch.findById(batchId).lean();
  }
  if (!existing) throw new ApiError(404, 'Batch record not found.');

  const meta = computeBatchExpiryMeta(existing);
  if (status === 'active' && meta.isExpired) {
    throw new ApiError(409, 'Expired batches cannot be reactivated as sellable stock.');
  }

  const blockedQuantity =
    status === 'blocked' || status === 'recalled' ? Number(existing.quantityAvailable || 0) : 0;

  let updated;
  const patch = {
    status,
    statusReason: reason,
    blockedQuantity,
    updatedAt: new Date(),
  };
  if (!isDbReady()) {
    updated = { ...existing, ...patch };
    adminMemoryStore.batches.set(String(batchId), updated);
  } else {
    updated = await Batch.findByIdAndUpdate(batchId, { $set: patch }, { new: true }).lean();
  }

  await syncSkuStockFromBatches(existing.productSlug, existing.sku);

  const movType =
    status === 'recalled'
      ? 'batch_recalled'
      : status === 'blocked'
        ? 'batch_blocked'
        : 'batch_unblocked';

  await recordStockMovement({
    productSlug: existing.productSlug,
    productName: existing.productName,
    brandName: existing.brandName,
    sku: existing.sku,
    batchId: String(existing._id),
    batchNumber: existing.batchNumber,
    adjustmentType: movType,
    previousQuantity: meta.sellableQuantity,
    changedQuantity: status === 'active' ? Number(existing.quantityAvailable || 0) : -meta.sellableQuantity,
    newQuantity: status === 'active' && !meta.isExpired ? Number(existing.quantityAvailable || 0) : 0,
    reason,
    notes:
      status === 'active'
        ? `Batch ${existing.batchNumber} restored to active FEFO pool`
        : `${blockedQuantity} unit(s) excluded from sale (${status.toUpperCase()})`,
    referenceId: existing.batchNumber,
    actor: adminUser,
  });

  return computeBatchExpiryMeta(updated);
};

export const listAdminBatches = async ({
  search = '',
  status = '',
  expiryBucket = '',
  brand = '',
  category = '',
  supplier = '',
  sku = '',
  productSlug = '',
  sort = 'expiry_asc',
  page = 1,
  limit = 20,
} = {}) => {
  const nowMs = Date.now();
  const q = String(search || '').trim().toLowerCase();
  const supLower = String(supplier || '').trim().toLowerCase();

  const raw = await loadBatchesRaw({ sku, productSlug });
  const enriched = raw.map((b) => computeBatchExpiryMeta(b, nowMs));

  const filtered = enriched
    .filter((b) => {
      if (status && status !== 'all') {
        if (status === 'blocked_or_recalled') {
          if (!['blocked', 'recalled'].includes(b.status)) return false;
        } else if (b.effectiveStatus !== status && b.status !== status) {
          return false;
        }
      }
      if (expiryBucket && expiryBucket !== 'all') {
        if (expiryBucket === 'alerts') {
          if (!['expired', '30d', '60d', '90d'].includes(b.expiryBucket)) return false;
        } else if (b.expiryBucket !== expiryBucket) {
          return false;
        }
      }
      if (brand && b.brandSlug !== brand) return false;
      if (category && b.categorySlug !== category) return false;
      if (supLower && !String(b.supplierName || '').toLowerCase().includes(supLower)) return false;
      if (q) {
        const hay = `${b.batchNumber} ${b.sku} ${b.productName} ${b.brandName} ${b.supplierName} ${b.invoiceRef}`
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === 'expiry_desc') {
        const aExp = a.expiryDate ? new Date(a.expiryDate).getTime() : -Infinity;
        const bExp = b.expiryDate ? new Date(b.expiryDate).getTime() : -Infinity;
        return bExp - aExp;
      }
      if (sort === 'qty_asc') return a.quantityAvailable - b.quantityAvailable;
      if (sort === 'qty_desc') return b.quantityAvailable - a.quantityAvailable;
      if (sort === 'newest') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      // Default FEFO: earliest expiry first
      const aExp = a.expiryDate ? new Date(a.expiryDate).getTime() : Number.POSITIVE_INFINITY;
      const bExp = b.expiryDate ? new Date(b.expiryDate).getTime() : Number.POSITIVE_INFINITY;
      return aExp - bExp || new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    });

  const total = filtered.length;
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 20));
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * safeLimit;

  return {
    items: filtered.slice(start, start + safeLimit),
    meta: { page: safePage, limit: safeLimit, total, totalPages },
  };
};

export const getAdminBatchDetail = async (batchId) => {
  let raw;
  if (!isDbReady()) {
    raw = adminMemoryStore.batches.get(String(batchId));
  } else {
    raw = await Batch.findById(batchId).lean();
  }
  if (!raw) throw new ApiError(404, 'Batch record not found.');

  let movements = [];
  if (!isDbReady()) {
    movements = adminMemoryStore.stockMovements.filter(
      (m) => String(m.batchId) === String(batchId) || m.batchNumber === raw.batchNumber
    );
  } else {
    movements = await StockMovement.find({
      $or: [{ batchId: String(batchId) }, { sku: raw.sku, batchNumber: raw.batchNumber }],
    })
      .sort({ createdAt: -1 })
      .lean();
  }

  return {
    batch: computeBatchExpiryMeta(raw),
    movements,
  };
};

export const listAdminBatchMovements = async ({
  search = '',
  batchNumber = '',
  sku = '',
  page = 1,
  limit = 20,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const bnUpper = String(batchNumber || '').trim().toUpperCase();
  const skuUpper = String(sku || '').trim().toUpperCase();

  let all = [];
  if (!isDbReady()) {
    all = adminMemoryStore.stockMovements.filter((m) => m.batchNumber || m.batchId);
  } else {
    all = await StockMovement.find({
      $or: [{ batchNumber: { $ne: '' } }, { batchId: { $ne: '' } }],
    })
      .sort({ createdAt: -1 })
      .lean();
  }

  const filtered = all
    .filter((m) => {
      if (bnUpper && String(m.batchNumber).toUpperCase() !== bnUpper) return false;
      if (skuUpper && String(m.sku).toUpperCase() !== skuUpper) return false;
      if (q) {
        const hay = `${m.batchNumber} ${m.sku} ${m.productName} ${m.reason} ${m.notes}`.toLowerCase();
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

export const getBatchSummaryAndReports = async () => {
  const nowMs = Date.now();
  const raw = await loadBatchesRaw({});
  const enriched = raw.map((b) => computeBatchExpiryMeta(b, nowMs));

  const productMap = new Map();
  const skuMap = new Map();
  const supplierMap = new Map();

  let totalActiveBatches = 0;
  let totalSellableUnits = 0;
  let expiring90d = 0;
  let expiring60d = 0;
  let expiring30d = 0;
  let expiredBatches = 0;
  let missingExpiryBatches = 0;
  let blockedBatches = 0;
  let totalBlockedUnits = 0;

  for (const b of enriched) {
    const isBlockedOrRecalled = b.status === 'blocked' || b.status === 'recalled';
    if (b.status === 'active' && !b.isExpired && b.quantityAvailable > 0) {
      totalActiveBatches += 1;
    }
    totalSellableUnits += b.sellableQuantity;
    if (isBlockedOrRecalled) blockedBatches += 1;
    totalBlockedUnits += b.blockedUnits;

    if (b.expiryBucket === 'expired') expiredBatches += 1;
    else if (b.expiryBucket === '30d') {
      expiring30d += 1;
      expiring60d += 1;
      expiring90d += 1;
    } else if (b.expiryBucket === '60d') {
      expiring60d += 1;
      expiring90d += 1;
    } else if (b.expiryBucket === '90d') {
      expiring90d += 1;
    } else if (b.expiryBucket === 'missing_expiry') {
      missingExpiryBatches += 1;
    }

    const pCur = productMap.get(b.productSlug) || {
      productSlug: b.productSlug,
      productName: b.productName,
      brandName: b.brandName,
      batchCount: 0,
      sellableUnits: 0,
      blockedUnits: 0,
    };
    pCur.batchCount += 1;
    pCur.sellableUnits += b.sellableQuantity;
    pCur.blockedUnits += b.blockedUnits;
    productMap.set(b.productSlug, pCur);

    const sCur = skuMap.get(b.sku) || {
      sku: b.sku,
      productName: b.productName,
      flavour: b.flavour,
      sizeLabel: b.sizeLabel,
      batchCount: 0,
      sellableUnits: 0,
      blockedUnits: 0,
    };
    sCur.batchCount += 1;
    sCur.sellableUnits += b.sellableQuantity;
    sCur.blockedUnits += b.blockedUnits;
    skuMap.set(b.sku, sCur);

    const supName = b.supplierName || 'Unspecified Supplier';
    const supCur = supplierMap.get(supName) || {
      supplierName: supName,
      batchCount: 0,
      totalReceived: 0,
      sellableUnits: 0,
    };
    supCur.batchCount += 1;
    supCur.totalReceived += Number(b.quantityReceived || 0);
    supCur.sellableUnits += b.sellableQuantity;
    supplierMap.set(supName, supCur);
  }

  return {
    metrics: {
      totalBatches: enriched.length,
      totalActiveBatches,
      totalSellableUnits,
      expiring90d,
      expiring60d,
      expiring30d,
      expiredBatches,
      missingExpiryBatches,
      blockedBatches,
      totalBlockedUnits,
    },
    productSummary: Array.from(productMap.values()).sort((a, b) => b.sellableUnits - a.sellableUnits),
    skuSummary: Array.from(skuMap.values()).sort((a, b) => b.sellableUnits - a.sellableUnits),
    supplierSummary: Array.from(supplierMap.values()).sort((a, b) => b.batchCount - a.batchCount),
  };
};
