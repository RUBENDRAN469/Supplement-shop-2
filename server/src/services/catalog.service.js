import mongoose from 'mongoose';
import { Brand } from '../models/Brand.model.js';
import { Category } from '../models/Category.model.js';
import { Product } from '../models/Product.model.js';
import { PRODUCTS_DATA } from '../seeds/catalog.data.js';
import { seedCatalogRecords } from '../seeds/seedProducts.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { devStore } from './devMemoryStore.js';
import { adminMemoryStore } from '../admin/services/adminMemoryStore.js';

const isDbReady = () => mongoose.connection.readyState === 1;

let catalogSyncChecked = false;
let catalogSyncPromise = null;

const ensureCatalogSeeded = async () => {
  if (!isDbReady() || catalogSyncChecked) return;
  if (catalogSyncPromise) {
    return catalogSyncPromise;
  }

  catalogSyncPromise = (async () => {
    const currentCount = await Product.countDocuments();
    if (currentCount < PRODUCTS_DATA.length) {
      await seedCatalogRecords({ insertMissingOnly: true });
      logger.info('Synchronized missing catalog records into MongoDB.', {
        previousCount: currentCount,
        targetCount: PRODUCTS_DATA.length,
      });
    }
    catalogSyncChecked = true;
  })().finally(() => {
    catalogSyncPromise = null;
  });

  return catalogSyncPromise;
};

const filterApprovedReviews = (product) => {
  if (!product || !Array.isArray(product.reviews)) return product;
  return {
    ...product,
    reviews: product.reviews.filter((r) => !r.status || r.status === 'approved'),
  };
};

const buildInMemoryCatalog = () => {
  const activeBrands = Array.from(adminMemoryStore.brands.values()).filter((b) => b.isActive !== false);
  const activeCategories = Array.from(adminMemoryStore.categories.values()).filter(
    (c) => c.isActive !== false
  );
  const brandBySlug = new Map(activeBrands.map((b) => [b.slug, b]));
  const categoryBySlug = new Map(activeCategories.map((c) => [c.slug, c]));

  const products = Array.from(adminMemoryStore.products.values())
    .filter((p) => p.isActive !== false)
    .map((p, idx) => {
      const { brandSlug, categorySlug, ...rest } = p;
      const adjustedVariants = (rest.variants || []).map((v) => {
        const sold = devStore.stockSold.get(`${p.slug}::${String(v.sku).toUpperCase()}`) || 0;
        return {
          ...v,
          stock: Math.max(0, Number(v.stock ?? 0) - sold),
        };
      });

      return filterApprovedReviews({
        _id: p._id || p.slug,
        ...rest,
        variants: adjustedVariants,
        catalogOrder: p.catalogOrder ?? idx,
        brand: brandBySlug.get(brandSlug) || { _id: brandSlug, name: brandSlug, slug: brandSlug },
        category: categoryBySlug.get(categorySlug) || {
          _id: categorySlug,
          name: categorySlug,
          slug: categorySlug,
        },
        complianceNotice:
          p.complianceNotice ||
          'Refer to the physical product packaging for official manufacturer ingredients, allergen declarations, FSSAI details, and usage directions.',
        isDetailsVerified: Boolean(p.isDetailsVerified),
        inventorySource: p.inventorySource || 'catalog_reference',
        isActive: true,
      });
    });

  return {
    brands: activeBrands,
    categories: activeCategories,
    products,
  };
};

const getMinVariantPrice = (product) =>
  Math.min(...product.variants.map((v) => Number(v.priceInr || 0)));

const getMaxVariantDiscount = (product) =>
  Math.max(
    0,
    ...product.variants.map((v) => {
      const mrp = Number(v.mrpInr || 0);
      const price = Number(v.priceInr || 0);
      return mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
    })
  );

const getAverageRating = (product) => {
  const reviews = Array.isArray(product.reviews) ? product.reviews : [];
  if (reviews.length === 0) return 0;
  return reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length;
};

const FORM_FACTOR_SEARCH_LABELS = {
  tub: 'tub container powder',
  pouch: 'pouch bag refill',
  jar: 'jar container capsules powder',
  bottle: 'bottle capsules softgels liquid',
  canister: 'canister tin',
  'sachet-box': 'sachet box stick packs',
};

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchesSearchQuery = (product, rawQuery) => {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  const formFactorLabel = FORM_FACTOR_SEARCH_LABELS[product.formFactor] || '';
  const searchableParts = [
    product.name,
    product.shortDescription,
    product.description,
    product.formFactor,
    formFactorLabel,
    product.brand?.name,
    product.category?.name,
    ...(product.variants || []).flatMap((v) => [v.flavour, v.sizeLabel, v.sku]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return tokens.every((token) => searchableParts.includes(token));
};

const sortProducts = (items, sort) => {
  const copy = [...items];
  switch (sort) {
    case 'best_rated':
      return copy.sort(
        (a, b) =>
          getAverageRating(b) - getAverageRating(a) ||
          (b.reviews?.length || 0) - (a.reviews?.length || 0) ||
          Number(b.isBestSeller) - Number(a.isBestSeller)
      );
    case 'newest':
      return copy.sort((a, b) => {
        if (a.createdAt && b.createdAt) {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return (b.catalogOrder ?? 0) - (a.catalogOrder ?? 0);
      });
    case 'price_asc':
      return copy.sort((a, b) => getMinVariantPrice(a) - getMinVariantPrice(b));
    case 'price_desc':
      return copy.sort((a, b) => getMinVariantPrice(b) - getMinVariantPrice(a));
    case 'discount_desc':
      return copy.sort((a, b) => getMaxVariantDiscount(b) - getMaxVariantDiscount(a));
    case 'name_asc':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'featured':
    default:
      return copy.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          Number(b.isBestSeller) - Number(a.isBestSeller)
      );
  }
};

const parseSlugList = (raw) =>
  raw
    ? raw
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    : [];

const computeFacets = (products) => {
  const flavoursSet = new Set();
  const sizesSet = new Set();
  let hasCreationDates = false;
  let hasRatings = false;

  for (const p of products) {
    if (p.createdAt) hasCreationDates = true;
    if (Array.isArray(p.reviews) && p.reviews.length > 0) hasRatings = true;
    for (const v of p.variants || []) {
      if (v.flavour) flavoursSet.add(v.flavour);
      if (v.sizeLabel) sizesSet.add(v.sizeLabel);
    }
  }
  return {
    flavours: Array.from(flavoursSet).sort((a, b) => a.localeCompare(b)),
    sizes: Array.from(sizesSet).sort((a, b) => a.localeCompare(b)),
    hasCreationDates,
    hasRatings,
  };
};

const filterAndPaginateProducts = (
  products,
  { minPrice, maxPrice, inStock, discounted, flavour, size, sort, page, limit }
) => {
  const facets = computeFacets(products);
  const flavourTokens = parseSlugList(flavour);
  const sizeTokens = parseSlugList(size);
  let filtered = products;

  if (
    minPrice !== undefined ||
    maxPrice !== undefined ||
    inStock !== undefined ||
    discounted !== undefined ||
    flavourTokens.length > 0 ||
    sizeTokens.length > 0
  ) {
    filtered = filtered.filter((p) =>
      (p.variants || []).some((v) => {
        const price = Number(v.priceInr || 0);
        const mrp = Number(v.mrpInr || 0);
        const stock = Number(v.stock || 0);
        const vFlavour = (v.flavour || '').toLowerCase();
        const vSize = (v.sizeLabel || '').toLowerCase();

        if (minPrice !== undefined && price < minPrice) return false;
        if (maxPrice !== undefined && price > maxPrice) return false;
        if (inStock === true && stock <= 0) return false;
        if (discounted === true && !(mrp > price)) return false;
        if (flavourTokens.length > 0 && !flavourTokens.some((f) => vFlavour.includes(f))) {
          return false;
        }
        if (sizeTokens.length > 0 && !sizeTokens.some((s) => vSize === s || vSize.includes(s))) {
          return false;
        }
        return true;
      })
    );
  }

  const sorted = sortProducts(filtered, sort);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const items = sorted.slice(start, start + limit);

  return {
    items,
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
      facets,
    },
  };
};

export const listCategories = async () => {
  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    const { categories, products } = buildInMemoryCatalog();
    return categories
      .map((cat) => ({
        ...cat,
        productCount: products.filter((p) => p.category?.slug === cat.slug).length,
      }))
      .sort((a, b) => a.displayOrder - b.displayOrder);
  }

  await ensureCatalogSeeded();

  const [categories, counts] = await Promise.all([
    Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean(),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  return categories.map((cat) => ({
    ...cat,
    productCount: countMap.get(String(cat._id)) || 0,
  }));
};

export const getCategoryBySlug = async (slug) => {
  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    const { categories } = buildInMemoryCatalog();
    const found = categories.find((c) => c.slug === slug);
    if (!found) {
      throw new ApiError(404, `Category '${slug}' not found`);
    }
    return found;
  }

  const category = await Category.findOne({ slug, isActive: true }).lean();
  if (!category) {
    throw new ApiError(404, `Category '${slug}' not found`);
  }
  return category;
};

export const listBrands = async () => {
  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    const { brands, products } = buildInMemoryCatalog();
    return brands
      .map((brand) => ({
        ...brand,
        productCount: products.filter((p) => p.brand?.slug === brand.slug).length,
      }))
      .filter((brand) => brand.productCount > 0);
  }

  await ensureCatalogSeeded();

  const [brands, counts] = await Promise.all([
    Brand.find({ isActive: true }).sort({ isHouseBrand: -1, name: 1 }).lean(),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  return brands
    .map((brand) => ({
      ...brand,
      productCount: countMap.get(String(brand._id)) || 0,
    }))
    .filter((brand) => brand.productCount > 0);
};

export const getBrandBySlug = async (slug) => {
  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    const { brands } = buildInMemoryCatalog();
    const found = brands.find((b) => b.slug === slug);
    if (!found) {
      throw new ApiError(404, `Brand '${slug}' not found`);
    }
    return found;
  }

  const brand = await Brand.findOne({ slug, isActive: true }).lean();
  if (!brand) {
    throw new ApiError(404, `Brand '${slug}' not found`);
  }
  return brand;
};

export const listProducts = async (query) => {
  const {
    category,
    brand,
    search,
    flavour,
    size,
    minPrice,
    maxPrice,
    inStock,
    discounted,
    featured,
    bestSeller,
    sort = 'featured',
    page = 1,
    limit = 12,
  } = query;

  const categorySlugs = parseSlugList(category);
  const brandSlugs = parseSlugList(brand);

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }

    let { products } = buildInMemoryCatalog();
    if (categorySlugs.length > 0) {
      products = products.filter((p) => categorySlugs.includes(p.category?.slug));
    }
    if (brandSlugs.length > 0) {
      products = products.filter((p) => brandSlugs.includes(p.brand?.slug));
    }
    if (featured !== undefined) {
      products = products.filter((p) => p.isFeatured === featured);
    }
    if (bestSeller !== undefined) {
      products = products.filter((p) => p.isBestSeller === bestSeller);
    }
    if (search) {
      products = products.filter((p) => matchesSearchQuery(p, search));
    }

    return filterAndPaginateProducts(products, {
      minPrice,
      maxPrice,
      inStock,
      discounted,
      flavour,
      size,
      sort,
      page,
      limit,
    });
  }

  await ensureCatalogSeeded();

  const filter = { isActive: true };

  if (categorySlugs.length > 0) {
    const catDocs = await Category.find({ slug: { $in: categorySlugs }, isActive: true })
      .select('_id')
      .lean();
    if (catDocs.length === 0) {
      return {
        items: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 1,
          facets: { flavours: [], sizes: [], hasCreationDates: false, hasRatings: false },
        },
      };
    }
    filter.category = { $in: catDocs.map((c) => c._id) };
  }

  if (brandSlugs.length > 0) {
    const brandDocs = await Brand.find({ slug: { $in: brandSlugs }, isActive: true })
      .select('_id')
      .lean();
    if (brandDocs.length === 0) {
      return {
        items: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 1,
          facets: { flavours: [], sizes: [], hasCreationDates: false, hasRatings: false },
        },
      };
    }
    filter.brand = { $in: brandDocs.map((b) => b._id) };
  }

  if (featured !== undefined) filter.isFeatured = featured;
  if (bestSeller !== undefined) filter.isBestSeller = bestSeller;

  if (search) {
    const firstTokenRegex = new RegExp(escapeRegex(search.trim().split(/\s+/)[0]), 'i');
    const [matchingBrandDocs, matchingCatDocs] = await Promise.all([
      Brand.find({ name: firstTokenRegex, isActive: true }).select('_id').lean(),
      Category.find({ name: firstTokenRegex, isActive: true }).select('_id').lean(),
    ]);

    filter.$or = [
      { name: firstTokenRegex },
      { shortDescription: firstTokenRegex },
      { description: firstTokenRegex },
      { formFactor: firstTokenRegex },
      { 'variants.flavour': firstTokenRegex },
      { 'variants.sizeLabel': firstTokenRegex },
      { 'variants.sku': firstTokenRegex },
    ];
    if (matchingBrandDocs.length > 0) {
      filter.$or.push({ brand: { $in: matchingBrandDocs.map((b) => b._id) } });
    }
    if (matchingCatDocs.length > 0) {
      filter.$or.push({ category: { $in: matchingCatDocs.map((c) => c._id) } });
    }
  }

  let allMatching = await Product.find(filter)
    .populate('brand', 'name slug countryOfOrigin isHouseBrand')
    .populate('category', 'name slug')
    .lean();

  if (search) {
    allMatching = allMatching.filter((p) => matchesSearchQuery(p, search));
  }

  return filterAndPaginateProducts(allMatching, {
    minPrice,
    maxPrice,
    inStock,
    discounted,
    flavour,
    size,
    sort,
    page,
    limit,
  });
};

export const getProductBySlug = async (identifier) => {
  const normalized = String(identifier || '').trim();
  const normalizedLower = normalized.toLowerCase();

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    const { products } = buildInMemoryCatalog();
    const found = products.find((p) => p._id === normalized || p.slug === normalizedLower);
    if (!found) {
      throw new ApiError(404, `Product '${normalized}' not found`);
    }
    return found;
  }

  await ensureCatalogSeeded();

  const lookupFilter = mongoose.isValidObjectId(normalized)
    ? { _id: normalized, isActive: true }
    : { slug: normalizedLower, isActive: true };

  const product = await Product.findOne(lookupFilter)
    .populate('brand', 'name slug countryOfOrigin tagline description isHouseBrand')
    .populate('category', 'name slug description')
    .lean();

  if (!product) {
    throw new ApiError(404, `Product '${normalized}' not found`);
  }

  return filterApprovedReviews(product);
};

export const getRelatedProducts = async (identifier, limit = 4) => {
  const baseProduct = await getProductBySlug(identifier);
  const safeLimit = Math.min(8, Math.max(1, Number(limit) || 4));
  const categorySlug = baseProduct.category?.slug;
  const brandSlug = baseProduct.brand?.slug;

  let candidates;
  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    candidates = buildInMemoryCatalog().products.filter((p) => p.slug !== baseProduct.slug);
  } else {
    candidates = await Product.find({
      isActive: true,
      _id: { $ne: baseProduct._id },
    })
      .populate('brand', 'name slug countryOfOrigin isHouseBrand')
      .populate('category', 'name slug')
      .lean();
  }

  return candidates
    .map((p) => {
      const sameCategory = p.category?.slug === categorySlug ? 2 : 0;
      const sameBrand = p.brand?.slug === brandSlug ? 1 : 0;
      const priority =
        sameCategory + sameBrand + (p.isBestSeller ? 0.2 : 0) + (p.isFeatured ? 0.1 : 0);
      return { product: p, priority };
    })
    .filter((entry) => entry.priority >= 1)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, safeLimit)
    .map((entry) => entry.product);
};

export const validateProductSelection = async (
  identifier,
  { sku, quantity, existingQuantity = 0 }
) => {
  const product = await getProductBySlug(identifier);
  const normalizedSku = String(sku || '').trim().toUpperCase();
  const variant = (product.variants || []).find(
    (v) => String(v.sku || '').toUpperCase() === normalizedSku
  );

  if (!variant) {
    throw new ApiError(400, `Variant SKU '${normalizedSku}' is not valid for ${product.name}.`);
  }

  const availableStock = Number(variant.stock ?? 0);
  if (availableStock <= 0) {
    throw new ApiError(
      409,
      `${product.name} (${variant.flavour}, ${variant.sizeLabel}) is currently out of stock.`
    );
  }

  const requestedQty = Number(quantity);
  if (!Number.isInteger(requestedQty) || requestedQty < 1) {
    throw new ApiError(400, 'Quantity must be a whole number of at least 1.');
  }

  if (requestedQty > availableStock) {
    throw new ApiError(
      409,
      `Only ${availableStock} unit(s) available in stock for ${variant.flavour} (${variant.sizeLabel}).`
    );
  }

  const priorQty = Math.max(0, Number(existingQuantity) || 0);
  const totalCartQuantity = priorQty + requestedQty;
  if (totalCartQuantity > availableStock) {
    throw new ApiError(
      409,
      `You already have ${priorQty} in your cart. Maximum available stock for this variant is ${availableStock}.`
    );
  }

  return {
    valid: true,
    productId: product._id,
    productSlug: product.slug,
    productName: product.name,
    sku: variant.sku,
    flavour: variant.flavour,
    sizeLabel: variant.sizeLabel,
    priceInr: variant.priceInr,
    mrpInr: variant.mrpInr,
    stock: availableStock,
    requestedQuantity: requestedQty,
    totalCartQuantity,
    remainingStockAfterAdd: availableStock - totalCartQuantity,
    inventorySource: product.inventorySource || 'catalog_reference',
  };
};

export const getSearchSuggestions = async (rawQuery, limit = 6) => {
  const q = String(rawQuery || '').trim().toLowerCase();
  const safeLimit = Math.min(10, Math.max(1, Number(limit) || 6));

  let allProducts = [];
  let activeBrands = [];
  let allCategories = [];

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    const mem = buildInMemoryCatalog();
    allProducts = mem.products;
    activeBrands = await listBrands();
    allCategories = await listCategories();
  } else {
    [allProducts, activeBrands, allCategories] = await Promise.all([
      Product.find({ isActive: true })
        .populate('brand', 'name slug')
        .populate('category', 'name slug')
        .lean(),
      listBrands(),
      listCategories(),
    ]);
  }

  const matchedProducts = allProducts
    .filter((p) => matchesSearchQuery(p, q))
    .slice(0, safeLimit)
    .map((p) => {
      const firstVariant = p.variants?.[0];
      const primaryImg =
        firstVariant?.images?.[0] || p.images?.find((img) => img.isPrimary) || p.images?.[0];
      return {
        _id: p._id,
        slug: p.slug,
        name: p.name,
        brandName: p.brand?.name || '',
        categoryName: p.category?.name || '',
        formFactor: p.formFactor,
        minPrice: getMinVariantPrice(p),
        image: primaryImg
          ? { url: primaryImg.url, alt: primaryImg.alt, isPlaceholder: Boolean(primaryImg.isPlaceholder) }
          : null,
      };
    });

  const matchedBrands = activeBrands
    .filter((b) => b.name.toLowerCase().includes(q))
    .slice(0, 4)
    .map((b) => ({ name: b.name, slug: b.slug, productCount: b.productCount }));

  const matchedCategories = allCategories
    .filter((c) => c.name.toLowerCase().includes(q) && c.productCount > 0)
    .slice(0, 4)
    .map((c) => ({ name: c.name, slug: c.slug, productCount: c.productCount }));

  const flavourCounts = new Map();
  const typeCounts = new Map();

  for (const prod of allProducts) {
    const typeLabel = FORM_FACTOR_SEARCH_LABELS[prod.formFactor] || prod.formFactor;
    if (prod.formFactor && typeLabel.includes(q)) {
      typeCounts.set(prod.formFactor, (typeCounts.get(prod.formFactor) || 0) + 1);
    }
    for (const v of prod.variants || []) {
      if (v.flavour && v.flavour.toLowerCase().includes(q)) {
        flavourCounts.set(v.flavour, (flavourCounts.get(v.flavour) || 0) + 1);
      }
    }
  }

  const matchedFlavours = Array.from(flavourCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([flavour, count]) => ({ flavour, count }));

  const matchedTypes = Array.from(typeCounts.entries())
    .slice(0, 4)
    .map(([type, count]) => ({ type, count }));

  return {
    products: matchedProducts,
    brands: matchedBrands,
    categories: matchedCategories,
    flavours: matchedFlavours,
    productTypes: matchedTypes,
  };
};

export const resolveCatalogProductsByIdentifiers = async (identifiers = []) => {
  const cleanIds = Array.from(
    new Set(identifiers.map((id) => String(id || '').trim()).filter(Boolean))
  );
  if (cleanIds.length === 0) return [];

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    const lowerSet = new Set(cleanIds.map((id) => id.toLowerCase()));
    return buildInMemoryCatalog().products.filter(
      (p) => lowerSet.has(String(p._id).toLowerCase()) || lowerSet.has(p.slug)
    );
  }

  const objectIds = cleanIds.filter((id) => mongoose.isValidObjectId(id));
  const slugs = cleanIds.map((id) => id.toLowerCase());
  const conditions = [];
  if (objectIds.length > 0) conditions.push({ _id: { $in: objectIds } });
  if (slugs.length > 0) conditions.push({ slug: { $in: slugs } });

  return Product.find({ isActive: true, $or: conditions })
    .populate('brand', 'name slug countryOfOrigin isHouseBrand')
    .populate('category', 'name slug')
    .lean();
};

export const resolveCatalogVariantStockMap = async (skus = []) => {
  const cleanSkus = Array.from(
    new Set(skus.map((s) => String(s || '').trim().toUpperCase()).filter(Boolean))
  );
  const map = new Map();
  if (cleanSkus.length === 0) return map;

  let products = [];
  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable');
    }
    products = buildInMemoryCatalog().products;
  } else {
    products = await Product.find({ isActive: true, 'variants.sku': { $in: cleanSkus } })
      .select('slug name isActive variants.sku variants.stock variants.priceInr')
      .lean();
  }

  for (const prod of products) {
    if (prod.isActive === false) continue;
    for (const v of prod.variants || []) {
      const skuKey = String(v.sku || '').toUpperCase();
      if (cleanSkus.includes(skuKey)) {
        map.set(skuKey, {
          productSlug: prod.slug,
          productName: prod.name,
          sku: skuKey,
          stock: Math.max(0, Number(v.stock ?? 0)),
          priceInr: Number(v.priceInr || 0),
        });
      }
    }
  }
  return map;
};
