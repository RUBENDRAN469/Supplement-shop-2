import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Cart } from '../models/Cart.model.js';
import { Wishlist } from '../models/Wishlist.model.js';
import { devStore } from './devMemoryStore.js';
import { getAvailableSellableBatchStock } from '../admin/services/adminBatch.service.js';
import {
  resolveCatalogProductsByIdentifiers,
  resolveCatalogVariantStockMap,
} from './catalog.service.js';

const isDbReady = () => mongoose.connection.readyState === 1;

const getPrimaryImage = (product, variant) => {
  const img =
    variant?.images?.find((i) => i.isPrimary) ||
    variant?.images?.[0] ||
    product?.images?.find((i) => i.isPrimary) ||
    product?.images?.[0];

  if (!img) {
    return {
      url: '',
      alt: product?.name || 'Supplement product image',
      isPlaceholder: true,
      sourceType: 'placeholder',
    };
  }
  return img;
};

export const validateCartItems = async (rawItems = []) => {
  // Collapse any duplicate product+sku lines safely on the server
  const mergedLines = [];
  const lineIndexMap = new Map();

  for (const item of rawItems) {
    const idKey = (item.productSlug || item.productId || '').toLowerCase();
    const skuKey = String(item.sku || '').trim().toUpperCase();
    const compositeKey = `${idKey}::${skuKey}`;
    const qty = Math.min(99, Math.max(1, Math.floor(Number(item.quantity) || 1)));

    if (lineIndexMap.has(compositeKey)) {
      const idx = lineIndexMap.get(compositeKey);
      mergedLines[idx].quantity = Math.min(99, mergedLines[idx].quantity + qty);
    } else {
      lineIndexMap.set(compositeKey, mergedLines.length);
      mergedLines.push({ ...item, sku: skuKey, quantity: qty });
    }
  }

  const identifiers = mergedLines.flatMap((i) => [i.productSlug, i.productId].filter(Boolean));
  const products = await resolveCatalogProductsByIdentifiers(identifiers);

  const bundleComponentSkus = products
    .filter((p) => p.isBundle && Array.isArray(p.bundleItems))
    .flatMap((p) => p.bundleItems.map((bi) => bi.sku));
  const bundleStockMap = await resolveCatalogVariantStockMap(bundleComponentSkus);

  const byId = new Map(products.map((p) => [String(p._id).toLowerCase(), p]));
  const bySlug = new Map(products.map((p) => [String(p.slug).toLowerCase(), p]));

  const validatedItems = [];
  const issues = [];
  let subtotalInr = 0;
  let mrpTotalInr = 0;
  let totalUnits = 0;

  for (const line of mergedLines) {
    const product =
      (line.productSlug && bySlug.get(line.productSlug.toLowerCase())) ||
      (line.productId && byId.get(line.productId.toLowerCase()));

    if (!product || product.isActive === false) {
      const message = 'This product is no longer available in the catalogue.';
      issues.push({ key: `${line.productSlug || line.productId}::${line.sku}`, type: 'unavailable', message });
      validatedItems.push({
        key: `${line.productSlug || line.productId}::${line.sku}`,
        productId: line.productId || line.productSlug,
        productSlug: line.productSlug || line.productId,
        sku: line.sku,
        requestedQuantity: line.quantity,
        validQuantity: 0,
        availableStock: 0,
        status: 'unavailable',
        priceChanged: false,
        lineSubtotalInr: 0,
        message,
      });
      continue;
    }

    const variant = (product.variants || []).find(
      (v) =>
        String(v.sku || '').toUpperCase() === line.sku ||
        (line.variantId && String(v._id || '') === String(line.variantId))
    );

    if (!variant) {
      const message = `Selected flavour/size (${line.sku}) for ${product.name} is unavailable.`;
      issues.push({ key: `${product.slug}::${line.sku}`, type: 'unavailable', message });
      validatedItems.push({
        key: `${product.slug}::${line.sku}`,
        productId: product._id,
        productSlug: product.slug,
        productName: product.name,
        brandName: product.brand?.name || '',
        sku: line.sku,
        requestedQuantity: line.quantity,
        validQuantity: 0,
        availableStock: 0,
        status: 'unavailable',
        priceChanged: false,
        lineSubtotalInr: 0,
        message,
      });
      continue;
    }

    let availableStock = Math.max(0, Number(variant.stock ?? 0));
    let bundleIssueMessage = '';
    const batchCheck = await getAvailableSellableBatchStock(product.slug, variant.sku);
    const variantDirectExpired =
      !batchCheck.hasBatches &&
      variant.expiryDate &&
      new Date(variant.expiryDate).getTime() <= Date.now();

    if (variantDirectExpired) {
      availableStock = 0;
      bundleIssueMessage = `${product.name} (${variant.flavour}, ${variant.sizeLabel}) batch has expired and cannot be purchased.`;
    } else if (batchCheck.hasBatches) {
      availableStock = Math.max(0, Number(batchCheck.sellableStock || 0));
      if (availableStock <= 0 && batchCheck.hasExpiredBatches) {
        bundleIssueMessage = `Active non-expired stock for ${product.name} (${variant.flavour}) is unavailable.`;
      }
    }

    if (availableStock > 0 && product.isBundle && Array.isArray(product.bundleItems) && product.bundleItems.length > 0) {
      for (const bi of product.bundleItems) {
        const compSku = String(bi.sku || '').toUpperCase();
        const neededQty = Math.max(1, Number(bi.quantity || 1));
        const compInfo = bundleStockMap.get(compSku);
        if (!compInfo) {
          availableStock = 0;
          bundleIssueMessage = `Bundle component SKU ${compSku} (${bi.productName || 'item'}) is currently unavailable.`;
          break;
        }
        const possibleBundles = Math.floor(compInfo.stock / neededQty);
        availableStock = Math.min(availableStock, possibleBundles);
        if (possibleBundles <= 0 && !bundleIssueMessage) {
          bundleIssueMessage = `Bundle component ${compInfo.productName} (${compSku}) is out of stock.`;
        }
      }
    }
    const unitPrice = Number(variant.priceInr || 0);
    const unitMrp = Number(variant.mrpInr || unitPrice);
    const lineKey = `${product.slug}::${variant.sku}`;
    const priceChanged =
      line.clientPriceInr !== undefined && Number(line.clientPriceInr) !== unitPrice;

    let status = 'valid';
    let validQuantity = line.quantity;
    let message = '';

    if (availableStock <= 0) {
      status = 'out_of_stock';
      validQuantity = 0;
      message =
        bundleIssueMessage ||
        `${product.name} (${variant.flavour}, ${variant.sizeLabel}) is currently out of stock.`;
      issues.push({ key: lineKey, type: 'out_of_stock', message });
    } else if (line.quantity > availableStock) {
      status = 'insufficient_stock';
      validQuantity = availableStock;
      message = `Only ${availableStock} unit(s) available for ${product.name} (${variant.flavour}).`;
      issues.push({ key: lineKey, type: 'insufficient_stock', message });
    }

    const lineSubtotalInr = unitPrice * validQuantity;
    const lineMrpTotalInr = Math.max(unitPrice, unitMrp) * validQuantity;

    if (status === 'valid' || status === 'insufficient_stock') {
      subtotalInr += lineSubtotalInr;
      mrpTotalInr += lineMrpTotalInr;
      totalUnits += validQuantity;
    }

    validatedItems.push({
      key: lineKey,
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      brandName: product.brand?.name || '',
      variantId: variant._id ? String(variant._id) : variant.sku,
      sku: variant.sku,
      flavour: variant.flavour,
      sizeLabel: variant.sizeLabel,
      priceInr: unitPrice,
      mrpInr: unitMrp,
      stock: availableStock,
      availableStock,
      requestedQuantity: line.quantity,
      validQuantity,
      lineSubtotalInr,
      lineMrpTotalInr,
      priceChanged,
      status,
      message,
      image: getPrimaryImage(product, variant),
      isDetailsVerified: Boolean(product.isDetailsVerified),
      inventorySource: product.inventorySource || 'catalog_reference',
    });
  }

  const totalSavingsInr = Math.max(0, mrpTotalInr - subtotalInr);
  const validPurchasableCount = validatedItems.filter((i) => i.validQuantity > 0).length;

  return {
    items: validatedItems,
    issues,
    summary: {
      lineCount: validatedItems.length,
      totalUnits,
      subtotalInr,
      mrpTotalInr,
      totalSavingsInr,
      shippingConfigured: false,
      deliveryChargeInr: null,
      freeDeliveryThresholdInr: null,
      estimatedTotalInr: subtotalInr,
      canCheckout: validPurchasableCount > 0 && issues.length === 0,
    },
  };
};

export const validateWishlistItems = async (rawItems = []) => {
  const uniqueIds = Array.from(
    new Set(rawItems.map((item) => item.slug || item.productId).filter(Boolean))
  );
  const products = await resolveCatalogProductsByIdentifiers(uniqueIds);
  const bySlug = new Map(products.map((p) => [String(p.slug).toLowerCase(), p]));
  const byId = new Map(products.map((p) => [String(p._id).toLowerCase(), p]));

  const validProducts = [];
  const seenSlugs = new Set();
  let unavailableCount = 0;

  for (const id of uniqueIds) {
    const product = bySlug.get(id.toLowerCase()) || byId.get(id.toLowerCase());
    if (!product || product.isActive === false) {
      unavailableCount += 1;
      continue;
    }
    if (seenSlugs.has(product.slug)) continue;
    seenSlugs.add(product.slug);
    validProducts.push({
      _id: product._id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      category: product.category,
      isDetailsVerified: Boolean(product.isDetailsVerified),
      inventorySource: product.inventorySource || 'catalog_reference',
      images: product.images,
      variants: product.variants,
    });
  }

  return {
    items: validProducts,
    unavailableCount,
    total: validProducts.length,
  };
};

export const getUserCart = async (userId) => {
  let rawStored = [];

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new Error('Database unavailable');
    }
    rawStored = devStore.carts.get(String(userId)) || [];
  } else {
    const doc = await Cart.findOne({ user: userId }).populate('items.product', 'slug').lean();
    if (doc?.items?.length) {
      // Handle ref population neatly without assuming populated field shape
      rawStored = doc.items.map((item) => ({
        productId: String(item.product?._id || item.product),
        productSlug: item.product?.slug,
        variantId: item.variantId ? String(item.variantId) : undefined,
        sku: item.sku,
        quantity: item.quantity,
      }));
    }
  }

  if (rawStored.length === 0) {
    return {
      items: [],
      issues: [],
      summary: {
        lineCount: 0,
        totalUnits: 0,
        subtotalInr: 0,
        mrpTotalInr: 0,
        totalSavingsInr: 0,
        shippingConfigured: false,
        deliveryChargeInr: null,
        freeDeliveryThresholdInr: null,
        estimatedTotalInr: 0,
        canCheckout: false,
      },
    };
  }

  return validateCartItems(rawStored);
};

export const saveUserCartItems = async (userId, rawItems = []) => {
  const validated = await validateCartItems(rawItems);
  const persistable = validated.items.filter((i) => i.validQuantity > 0);

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new Error('Database unavailable');
    }
    devStore.carts.set(
      String(userId),
      persistable.map((i) => ({
        productId: String(i.productId),
        productSlug: i.productSlug,
        variantId: i.variantId,
        sku: i.sku,
        quantity: i.validQuantity,
      }))
    );
    return validated;
  }

  const dbItems = persistable
    .filter((i) => mongoose.isValidObjectId(i.productId))
    .map((i) => ({
      product: i.productId,
      variantId: mongoose.isValidObjectId(i.variantId) ? i.variantId : undefined,
      sku: i.sku,
      flavour: i.flavour,
      sizeLabel: i.sizeLabel,
      quantity: i.validQuantity,
    }));

  await Cart.findOneAndUpdate(
    { user: userId },
    { $set: { items: dbItems } },
    { upsert: true, new: true }
  );

  return validated;
};

export const mergeGuestCartWithUserCart = async (userId, guestItems = []) => {
  const existing = await getUserCart(userId);
  const existingInputs = (existing.items || [])
    .filter((i) => i.validQuantity > 0)
    .map((i) => ({
      productId: String(i.productId),
      productSlug: i.productSlug,
      sku: i.sku,
      quantity: i.validQuantity,
    }));

  const combined = [...existingInputs, ...(Array.isArray(guestItems) ? guestItems : [])];
  if (combined.length === 0) {
    return existing;
  }

  return saveUserCartItems(userId, combined);
};

export const getUserWishlist = async (userId) => {
  let rawIds = [];

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new Error('Database unavailable');
    }
    rawIds = (devStore.wishlists.get(String(userId)) || []).map((id) => ({ slug: id }));
  } else {
    const doc = await Wishlist.findOne({ user: userId }).lean();
    rawIds = (doc?.products || []).map((pid) => ({ productId: String(pid) }));
  }

  if (rawIds.length === 0) {
    return { items: [], unavailableCount: 0, total: 0 };
  }
  return validateWishlistItems(rawIds);
};

export const saveUserWishlistItems = async (userId, rawItems = []) => {
  const validated = await validateWishlistItems(rawItems);

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new Error('Database unavailable');
    }
    devStore.wishlists.set(
      String(userId),
      validated.items.map((p) => p.slug)
    );
    return validated;
  }

  const productIds = validated.items
    .map((p) => p._id)
    .filter((id) => mongoose.isValidObjectId(id));

  await Wishlist.findOneAndUpdate(
    { user: userId },
    { $set: { products: productIds } },
    { upsert: true, new: true }
  );

  return validated;
};

export const mergeGuestWishlistWithUserWishlist = async (userId, guestItems = []) => {
  const existing = await getUserWishlist(userId);
  const existingInputs = (existing.items || []).map((p) => ({
    productId: String(p._id),
    slug: p.slug,
  }));
  const combined = [...existingInputs, ...(Array.isArray(guestItems) ? guestItems : [])];
  if (combined.length === 0) {
    return existing;
  }
  return saveUserWishlistItems(userId, combined);
};
