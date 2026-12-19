import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { newDevId } from '../../services/devMemoryStore.js';
import { ApiError } from '../../utils/ApiError.js';
import { PurchaseOrder } from '../models/PurchaseOrder.model.js';
import { Supplier } from '../models/Supplier.model.js';
import { createAdminBatch, listAdminBatches, updateAdminBatch } from './adminBatch.service.js';
import {
  adjustAdminInventoryStock,
  listAdminProducts,
  updateInventoryVariant,
} from './adminCatalog.service.js';
import { adminMemoryStore } from './adminMemoryStore.js';

const isDbReady = () => mongoose.connection.readyState === 1;

const buildActor = (adminUser) =>
  adminUser
    ? {
        id: String(adminUser.id || adminUser._id || ''),
        name: String(adminUser.name || 'Admin'),
        email: String(adminUser.email || ''),
        role: String(adminUser.role || 'admin'),
      }
    : { id: '', name: 'Admin', email: '', role: 'admin' };

const generatePoNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PO-${datePart}-${randPart}`;
};

const loadAllSuppliersRaw = async () => {
  if (!isDbReady()) {
    return Array.from(adminMemoryStore.suppliers.values());
  }
  return Supplier.find({}).sort({ createdAt: -1 }).lean();
};

const loadAllPurchaseOrdersRaw = async () => {
  if (!isDbReady()) {
    return Array.from(adminMemoryStore.purchaseOrders.values());
  }
  return PurchaseOrder.find({}).sort({ createdAt: -1 }).lean();
};

const computeSupplierPerformanceFromPos = (supplier, allPos) => {
  const supPos = allPos.filter((po) => String(po.supplierId) === String(supplier._id));
  const nonCancelled = supPos.filter((po) => po.status !== 'cancelled');
  const receivedPos = supPos.filter((po) => po.status === 'received');
  const pendingDeliveries = supPos.filter((po) =>
    ['approved', 'sent_to_supplier', 'partially_received'].includes(po.status)
  ).length;

  const nowMs = Date.now();
  const delayedDeliveries = supPos.filter((po) => {
    if (!po.expectedDeliveryDate || po.status === 'cancelled') return false;
    const expMs = new Date(po.expectedDeliveryDate).getTime();
    if (po.status === 'received' && po.actualDeliveryDate) {
      return new Date(po.actualDeliveryDate).getTime() > expMs;
    }
    if (['approved', 'sent_to_supplier', 'partially_received'].includes(po.status)) {
      return nowMs > expMs;
    }
    return false;
  }).length;

  const deliveryDurations = receivedPos
    .filter((po) => po.actualDeliveryDate && po.orderDate)
    .map(
      (po) =>
        (new Date(po.actualDeliveryDate).getTime() - new Date(po.orderDate).getTime()) / 86400000
    )
    .filter((d) => d >= 0);

  const averageDeliveryDays =
    deliveryDurations.length > 0
      ? Math.round(
          (deliveryDurations.reduce((s, d) => s + d, 0) / deliveryDurations.length) * 10
        ) / 10
      : null;

  return {
    supplierId: String(supplier._id),
    supplierName: supplier.name,
    companyName: supplier.companyName,
    status: supplier.status,
    totalPurchaseOrders: supPos.length,
    totalPurchaseValueInr: Math.round(
      nonCancelled.reduce((s, po) => s + Number(po.totalValueInr || 0), 0)
    ),
    ordersReceived: receivedPos.length,
    pendingDeliveries,
    delayedDeliveries,
    averageDeliveryDays,
  };
};

export const listAdminSuppliers = async ({
  search = '',
  status = '',
  supplierType = '',
  page = 1,
  limit = 20,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const [suppliers, allPos] = await Promise.all([
    loadAllSuppliersRaw(),
    loadAllPurchaseOrdersRaw(),
  ]);

  const filtered = suppliers
    .filter((s) => {
      if (status && status !== 'all' && s.status !== status) return false;
      if (supplierType && supplierType !== 'all' && s.supplierType !== supplierType) return false;
      if (q) {
        const hay = `${s.name} ${s.companyName} ${s.contactPerson} ${s.email} ${s.phone} ${s.gstin || ''} ${(s.suppliedBrands || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .map((s) => ({
      ...s,
      performance: computeSupplierPerformanceFromPos(s, allPos),
    }));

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

export const getAdminSupplierDetail = async (supplierId) => {
  const allPos = await loadAllPurchaseOrdersRaw();
  let supplier;
  if (!isDbReady()) {
    supplier = adminMemoryStore.suppliers.get(String(supplierId));
  } else {
    supplier = await Supplier.findById(supplierId).lean();
  }
  if (!supplier) throw new ApiError(404, 'Supplier record not found.');

  const purchaseHistory = allPos
    .filter((po) => String(po.supplierId) === String(supplier._id))
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  return {
    supplier,
    performance: computeSupplierPerformanceFromPos(supplier, allPos),
    purchaseHistory,
  };
};

export const saveAdminSupplier = async (payload, existingId = null) => {
  const emailLower = String(payload.email).trim().toLowerCase();
  const companyLower = String(payload.companyName).trim().toLowerCase();
  const gstinUpper = String(payload.gstin || '').trim().toUpperCase();

  const existingAll = await loadAllSuppliersRaw();
  for (const s of existingAll) {
    if (existingId && String(s._id) === String(existingId)) continue;
    if (String(s.email).toLowerCase() === emailLower) {
      throw new ApiError(409, `A supplier with email '${emailLower}' already exists.`);
    }
    if (String(s.companyName).trim().toLowerCase() === companyLower) {
      throw new ApiError(409, `A supplier with company name '${payload.companyName}' already exists.`);
    }
    if (gstinUpper && String(s.gstin || '').toUpperCase() === gstinUpper) {
      throw new ApiError(409, `A supplier with GSTIN '${gstinUpper}' already exists.`);
    }
  }

  const cleanDoc = {
    ...payload,
    email: emailLower,
    gstin: gstinUpper,
    documents: (payload.documents || []).map((d) => ({
      ...d,
      uploadedAt: d.uploadedAt || new Date(),
    })),
  };

  if (!isDbReady()) {
    if (existingId) {
      const prev = adminMemoryStore.suppliers.get(String(existingId));
      if (!prev) throw new ApiError(404, 'Supplier record not found.');
      const updated = { ...prev, ...cleanDoc, updatedAt: new Date() };
      adminMemoryStore.suppliers.set(String(existingId), updated);
      return updated;
    }
    const id = newDevId();
    const created = { _id: id, ...cleanDoc, createdAt: new Date(), updatedAt: new Date() };
    adminMemoryStore.suppliers.set(id, created);
    return created;
  }

  if (existingId) {
    const updated = await Supplier.findByIdAndUpdate(
      existingId,
      { $set: cleanDoc },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) throw new ApiError(404, 'Supplier record not found.');
    return updated;
  }

  const created = await Supplier.create(cleanDoc);
  return created.toObject();
};

export const setAdminSupplierStatus = async (supplierId, status) => {
  if (!['active', 'inactive'].includes(status)) {
    throw new ApiError(400, 'Invalid supplier status.');
  }
  if (!isDbReady()) {
    const prev = adminMemoryStore.suppliers.get(String(supplierId));
    if (!prev) throw new ApiError(404, 'Supplier record not found.');
    prev.status = status;
    prev.updatedAt = new Date();
    return prev;
  }
  const updated = await Supplier.findByIdAndUpdate(
    supplierId,
    { $set: { status } },
    { new: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Supplier record not found.');
  return updated;
};

export const listAdminPurchaseOrders = async ({
  search = '',
  status = '',
  supplierId = '',
  from = '',
  to = '',
  sort = 'newest',
  page = 1,
  limit = 20,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const fromTime = from ? new Date(from).getTime() : null;
  const toTime = to ? new Date(to).getTime() + 86399999 : null;
  const all = await loadAllPurchaseOrdersRaw();

  const filtered = all
    .filter((po) => {
      if (status && status !== 'all' && po.status !== status) return false;
      if (supplierId && String(po.supplierId) !== String(supplierId)) return false;
      const ts = new Date(po.orderDate || po.createdAt).getTime();
      if (fromTime && ts < fromTime) return false;
      if (toTime && ts > toTime) return false;
      if (q) {
        const hay = `${po.poNumber} ${po.supplierSnapshot?.companyName || ''} ${po.supplierSnapshot?.name || ''} ${(po.items || []).map((i) => `${i.sku} ${i.productName}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === 'oldest') {
        return new Date(a.orderDate || a.createdAt).getTime() - new Date(b.orderDate || b.createdAt).getTime();
      }
      if (sort === 'highest') return Number(b.totalValueInr || 0) - Number(a.totalValueInr || 0);
      if (sort === 'lowest') return Number(a.totalValueInr || 0) - Number(b.totalValueInr || 0);
      return new Date(b.orderDate || b.createdAt).getTime() - new Date(a.orderDate || a.createdAt).getTime();
    });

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

export const getAdminPurchaseOrderDetail = async (poNumber) => {
  const num = String(poNumber).trim().toUpperCase();
  let po;
  if (!isDbReady()) {
    po = adminMemoryStore.purchaseOrders.get(num);
  } else {
    po = await PurchaseOrder.findOne({ poNumber: num }).lean();
  }
  if (!po) throw new ApiError(404, `Purchase order '${num}' not found.`);
  return po;
};

const buildValidatedPoItemsAndTotals = async (payload) => {
  const products = await listAdminProducts({ status: 'all' });
  const skuMap = new Map();
  for (const p of products) {
    for (const v of p.variants || []) {
      skuMap.set(`${p.slug}::${String(v.sku).toUpperCase()}`, { product: p, variant: v });
      skuMap.set(String(v.sku).toUpperCase(), { product: p, variant: v });
    }
  }

  const seenSkus = new Set();
  const resolvedItems = [];
  let subtotalInr = 0;

  for (const line of payload.items || []) {
    const skuUpper = String(line.sku).trim().toUpperCase();
    if (seenSkus.has(skuUpper)) {
      throw new ApiError(409, `Duplicate SKU '${skuUpper}' inside purchase order items.`);
    }
    seenSkus.add(skuUpper);

    const match =
      skuMap.get(`${String(line.productSlug).trim().toLowerCase()}::${skuUpper}`) ||
      skuMap.get(skuUpper);
    if (!match) {
      throw new ApiError(400, `SKU '${skuUpper}' does not exist in the product catalog.`);
    }

    const qty = Number(line.orderedQuantity);
    const unitCost = Number(line.unitCostInr);
    const lineTotal = Math.round(qty * unitCost * 100) / 100;
    subtotalInr += lineTotal;

    resolvedItems.push({
      productSlug: match.product.slug,
      productName: match.product.name,
      brandName: match.product.brand?.name || '',
      sku: skuUpper,
      flavour: match.variant.flavour || '',
      sizeLabel: match.variant.sizeLabel || '',
      orderedQuantity: qty,
      receivedQuantity: 0,
      unitCostInr: unitCost,
      lineTotalInr: lineTotal,
    });
  }

  const taxAmountInr = Number(payload.taxAmountInr || 0);
  const additionalChargesInr = Number(payload.additionalChargesInr || 0);
  const totalValueInr = Math.round((subtotalInr + taxAmountInr + additionalChargesInr) * 100) / 100;

  return { resolvedItems, subtotalInr, taxAmountInr, additionalChargesInr, totalValueInr };
};

export const createAdminPurchaseOrder = async (payload, adminUser = null) => {
  let supplier;
  if (!isDbReady()) {
    supplier = adminMemoryStore.suppliers.get(String(payload.supplierId));
  } else {
    supplier = await Supplier.findById(payload.supplierId).lean();
  }
  if (!supplier) throw new ApiError(404, 'Selected supplier was not found.');
  if (supplier.status !== 'active') {
    throw new ApiError(409, `Supplier '${supplier.companyName}' is inactive and cannot receive new POs.`);
  }

  const { resolvedItems, subtotalInr, taxAmountInr, additionalChargesInr, totalValueInr } =
    await buildValidatedPoItemsAndTotals(payload);

  const now = new Date();
  const initialStatus = payload.initialStatus || 'draft';
  const poDoc = {
    poNumber: generatePoNumber(),
    supplierId: String(supplier._id),
    supplierSnapshot: {
      name: supplier.name,
      companyName: supplier.companyName,
      email: supplier.email,
      phone: supplier.phone,
      gstin: supplier.gstin || '',
    },
    orderDate: now,
    expectedDeliveryDate: payload.expectedDeliveryDate ? new Date(payload.expectedDeliveryDate) : null,
    actualDeliveryDate: null,
    items: resolvedItems,
    subtotalInr,
    taxAmountInr,
    additionalChargesInr,
    totalValueInr,
    notes: payload.notes || '',
    status: initialStatus,
    statusHistory: [
      {
        status: initialStatus,
        timestamp: now,
        note:
          initialStatus === 'pending_approval'
            ? 'Purchase order created and submitted for approval.'
            : 'Purchase order saved as draft.',
        actor: buildActor(adminUser),
      },
    ],
    receipts: [],
  };

  if (!isDbReady()) {
    const saved = { _id: newDevId(), ...poDoc, createdAt: now, updatedAt: now };
    adminMemoryStore.purchaseOrders.set(saved.poNumber, saved);
    return saved;
  }

  const created = await PurchaseOrder.create(poDoc);
  return created.toObject();
};

export const updateAdminPurchaseOrder = async (poNumber, payload, adminUser = null) => {
  const po = await getAdminPurchaseOrderDetail(poNumber);
  if (!['draft', 'pending_approval'].includes(po.status)) {
    throw new ApiError(409, `Purchase order '${po.poNumber}' cannot be edited in '${po.status}' status.`);
  }

  const { resolvedItems, subtotalInr, taxAmountInr, additionalChargesInr, totalValueInr } =
    await buildValidatedPoItemsAndTotals(payload);

  const patch = {
    expectedDeliveryDate: payload.expectedDeliveryDate ? new Date(payload.expectedDeliveryDate) : null,
    items: resolvedItems,
    subtotalInr,
    taxAmountInr,
    additionalChargesInr,
    totalValueInr,
    notes: payload.notes ?? po.notes,
    updatedAt: new Date(),
  };

  if (!isDbReady()) {
    const updated = {
      ...po,
      ...patch,
      statusHistory: [
        ...(po.statusHistory || []),
        {
          status: po.status,
          timestamp: new Date(),
          note: 'Purchase order line items/totals updated.',
          actor: buildActor(adminUser),
        },
      ],
    };
    adminMemoryStore.purchaseOrders.set(po.poNumber, updated);
    return updated;
  }

  return PurchaseOrder.findOneAndUpdate(
    { poNumber: po.poNumber },
    {
      $set: patch,
      $push: {
        statusHistory: {
          status: po.status,
          timestamp: new Date(),
          note: 'Purchase order line items/totals updated.',
          actor: buildActor(adminUser),
        },
      },
    },
    { new: true }
  ).lean();
};

export const transitionAdminPurchaseOrder = async (
  poNumber,
  { action, note = '' },
  adminUser = null
) => {
  const po = await getAdminPurchaseOrderDetail(poNumber);

  if ((action === 'approve' || action === 'reject') && adminUser?.role !== 'admin') {
    throw new ApiError(403, 'Only administrators can approve or reject purchase orders.');
  }

  const transitions = {
    submit: { from: ['draft'], to: 'pending_approval', defaultNote: 'Submitted for admin approval.' },
    approve: { from: ['pending_approval'], to: 'approved', defaultNote: 'Purchase order approved.' },
    reject: { from: ['pending_approval'], to: 'cancelled', defaultNote: 'Purchase order rejected.' },
    send: { from: ['approved'], to: 'sent_to_supplier', defaultNote: 'Purchase order sent to supplier.' },
    cancel: {
      from: ['draft', 'pending_approval', 'approved', 'sent_to_supplier'],
      to: 'cancelled',
      defaultNote: 'Purchase order cancelled.',
    },
  };

  const rule = transitions[action];
  if (!rule || !rule.from.includes(po.status)) {
    throw new ApiError(
      409,
      `Cannot perform '${action}' on purchase order '${po.poNumber}' in status '${po.status}'.`
    );
  }

  const historyEntry = {
    status: rule.to,
    timestamp: new Date(),
    note: note || rule.defaultNote,
    actor: buildActor(adminUser),
  };

  if (!isDbReady()) {
    po.status = rule.to;
    po.statusHistory = [...(po.statusHistory || []), historyEntry];
    po.updatedAt = new Date();
    return po;
  }

  return PurchaseOrder.findOneAndUpdate(
    { poNumber: po.poNumber },
    {
      $set: { status: rule.to, updatedAt: new Date() },
      $push: { statusHistory: historyEntry },
    },
    { new: true }
  ).lean();
};

export const receivePurchaseOrderGoods = async (
  poNumber,
  { receiptKey, invoiceRef, notes = '', items = [] },
  adminUser = null
) => {
  const po = await getAdminPurchaseOrderDetail(poNumber);

  if (!['approved', 'sent_to_supplier', 'partially_received'].includes(po.status)) {
    throw new ApiError(
      409,
      `Goods can only be received against approved, sent, or partially received POs (current: '${po.status}').`
    );
  }

  if ((po.receipts || []).some((r) => r.receiptKey === receiptKey)) {
    throw new ApiError(
      409,
      `Duplicate goods receipt detected for receipt key '${receiptKey}'. Stock was not added twice.`
    );
  }

  const poItemMap = new Map(po.items.map((i) => [String(i.sku).toUpperCase(), i]));
  const seenReceiptSkus = new Set();
  for (const line of items) {
    const skuUpper = String(line.sku).trim().toUpperCase();
    if (seenReceiptSkus.has(skuUpper)) {
      throw new ApiError(409, `Duplicate SKU '${skuUpper}' in the same goods receipt.`);
    }
    seenReceiptSkus.add(skuUpper);

    const poItem = poItemMap.get(skuUpper);
    if (!poItem) {
      throw new ApiError(400, `SKU '${skuUpper}' is not listed on Purchase Order '${po.poNumber}'.`);
    }
    const remaining = Number(poItem.orderedQuantity) - Number(poItem.receivedQuantity || 0);
    if (Number(line.quantityReceived) > remaining) {
      throw new ApiError(
        409,
        `Cannot receive ${line.quantityReceived} unit(s) for SKU '${skuUpper}': only ${remaining} unit(s) remaining on PO.`
      );
    }
  }

  const receiptItemsSnapshot = [];
  let anyMissingBatch = false;

  for (const line of items) {
    const skuUpper = String(line.sku).trim().toUpperCase();
    const qty = Number(line.quantityReceived);
    const poItem = poItemMap.get(skuUpper);
    const batchNumber = String(line.batchNumber || '').trim().toUpperCase();
    const hasExpiry = Boolean(line.expiryDate);

    // Record actual unit cost onto SKU
    await updateInventoryVariant(
      {
        productSlug: poItem.productSlug,
        sku: skuUpper,
        costPriceInr: poItem.unitCostInr,
      },
      adminUser
    );

    let linkedBatchId = '';
    let flaggedForReview = false;
    let flagReason = '';

    if (batchNumber && hasExpiry) {
      const existingBatches = await listAdminBatches({
        productSlug: poItem.productSlug,
        sku: skuUpper,
        search: batchNumber,
        limit: 50,
      });
      const exactBatch = (existingBatches.items || []).find(
        (b) => String(b.batchNumber).toUpperCase() === batchNumber
      );

      if (exactBatch) {
        const updatedBatch = await updateAdminBatch(
          exactBatch._id,
          {
            quantityReceived: Number(exactBatch.quantityReceived || 0) + qty,
            quantityAvailable: Number(exactBatch.quantityAvailable || 0) + qty,
            invoiceRef,
            supplierName: po.supplierSnapshot?.companyName || po.supplierSnapshot?.name || '',
            reason: `Goods received against ${po.poNumber} (Invoice ${invoiceRef})`,
          },
          adminUser
        );
        linkedBatchId = String(updatedBatch._id);
      } else {
        const createdBatch = await createAdminBatch(
          {
            productSlug: poItem.productSlug,
            sku: skuUpper,
            batchNumber,
            mfgDate: line.mfgDate || null,
            expiryDate: line.expiryDate,
            supplierName: po.supplierSnapshot?.companyName || po.supplierSnapshot?.name || '',
            supplierContact: po.supplierSnapshot?.phone || '',
            invoiceRef,
            quantityReceived: qty,
          },
          adminUser
        );
        linkedBatchId = String(createdBatch._id);
      }
    } else {
      // Never invent batch numbers or expiry dates — flag for admin review
      anyMissingBatch = true;
      flaggedForReview = true;
      flagReason = 'Missing batch number or expiry date — flagged for Batch & Expiry review.';
      await adjustAdminInventoryStock(
        {
          productSlug: poItem.productSlug,
          sku: skuUpper,
          adjustmentType: 'add',
          quantity: qty,
          reason: `Goods received (${po.poNumber}) — missing batch/expiry metadata`,
          notes: `Invoice ${invoiceRef} (flagged for review)`,
          costPriceInr: poItem.unitCostInr,
        },
        adminUser
      );
    }

    poItem.receivedQuantity = Number(poItem.receivedQuantity || 0) + qty;
    receiptItemsSnapshot.push({
      sku: skuUpper,
      productSlug: poItem.productSlug,
      quantityReceived: qty,
      batchNumber,
      mfgDate: line.mfgDate ? new Date(line.mfgDate) : null,
      expiryDate: line.expiryDate ? new Date(line.expiryDate) : null,
      batchId: linkedBatchId,
      flaggedForReview,
      flagReason,
    });
  }

  const allCompleted = po.items.every(
    (i) => Number(i.receivedQuantity || 0) >= Number(i.orderedQuantity)
  );
  const nextStatus = allCompleted ? 'received' : 'partially_received';
  const now = new Date();

  const receiptRecord = {
    receiptKey,
    invoiceRef,
    receivedAt: now,
    notes,
    missingBatchFlag: anyMissingBatch,
    items: receiptItemsSnapshot,
    receivedBy: buildActor(adminUser),
  };

  const historyEntry = {
    status: nextStatus,
    timestamp: now,
    note: `GRN recorded (Invoice ${invoiceRef})${anyMissingBatch ? ' · Flagged: missing batch/expiry' : ''}`,
    actor: buildActor(adminUser),
  };

  if (!isDbReady()) {
    po.status = nextStatus;
    if (allCompleted) po.actualDeliveryDate = now;
    po.receipts = [...(po.receipts || []), receiptRecord];
    po.statusHistory = [...(po.statusHistory || []), historyEntry];
    po.updatedAt = now;
    return po;
  }

  return PurchaseOrder.findOneAndUpdate(
    { poNumber: po.poNumber },
    {
      $set: {
        items: po.items,
        status: nextStatus,
        ...(allCompleted ? { actualDeliveryDate: now } : {}),
        updatedAt: now,
      },
      $push: {
        receipts: receiptRecord,
        statusHistory: historyEntry,
      },
    },
    { new: true }
  ).lean();
};

export const getProcurementSummaryAndReports = async () => {
  const [suppliers, pos] = await Promise.all([
    loadAllSuppliersRaw(),
    loadAllPurchaseOrdersRaw(),
  ]);

  const nonCancelled = pos.filter((po) => po.status !== 'cancelled');
  const productMap = new Map();
  const goodsReceivedReports = [];

  for (const po of pos) {
    for (const item of po.items || []) {
      if (po.status !== 'cancelled') {
        const pCur = productMap.get(item.sku) || {
          sku: item.sku,
          productName: item.productName,
          brandName: item.brandName,
          orderedQuantity: 0,
          receivedQuantity: 0,
          totalCostInr: 0,
        };
        pCur.orderedQuantity += Number(item.orderedQuantity || 0);
        pCur.receivedQuantity += Number(item.receivedQuantity || 0);
        pCur.totalCostInr += Number(item.lineTotalInr || 0);
        productMap.set(item.sku, pCur);
      }
    }
    for (const rec of po.receipts || []) {
      goodsReceivedReports.push({
        poNumber: po.poNumber,
        supplierName: po.supplierSnapshot?.companyName || po.supplierSnapshot?.name || '',
        receiptKey: rec.receiptKey,
        invoiceRef: rec.invoiceRef,
        receivedAt: rec.receivedAt,
        missingBatchFlag: Boolean(rec.missingBatchFlag),
        totalUnitsReceived: (rec.items || []).reduce((s, i) => s + Number(i.quantityReceived || 0), 0),
        receivedBy: rec.receivedBy?.name || 'Admin',
      });
    }
  }

  return {
    metrics: {
      totalSuppliers: suppliers.length,
      activeSuppliers: suppliers.filter((s) => s.status === 'active').length,
      totalPurchaseOrders: pos.length,
      pendingApprovalCount: pos.filter((p) => p.status === 'pending_approval').length,
      openDeliveriesCount: pos.filter((p) =>
        ['approved', 'sent_to_supplier', 'partially_received'].includes(p.status)
      ).length,
      partiallyReceivedCount: pos.filter((p) => p.status === 'partially_received').length,
      completedPurchaseOrdersCount: pos.filter((p) => p.status === 'received').length,
      totalProcurementValueInr: Math.round(
        nonCancelled.reduce((s, p) => s + Number(p.totalValueInr || 0), 0)
      ),
    },
    supplierPerformance: suppliers.map((s) => computeSupplierPerformanceFromPos(s, pos)),
    productPurchaseQuantities: Array.from(productMap.values()).sort(
      (a, b) => b.orderedQuantity - a.orderedQuantity
    ),
    goodsReceivedReports: goodsReceivedReports.sort(
      (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()
    ),
  };
};
