import { BRANDS_DATA, CATEGORIES_DATA, PRODUCTS_DATA } from '../../seeds/catalog.data.js';
import { newDevId } from '../../services/devMemoryStore.js';

const defaultSettings = {
  _id: 'default',
  key: 'default',
  storeName: 'Aurea Nutrition',
  supportEmail: 'support@aureanutrition.in',
  supportPhone: '+91 80 4123 7890',
  shippingChargeInr: 99,
  freeShippingThresholdInr: 1999,
  shippingConfigured: true,
  gstRatePercent: 18,
  gstIncludedInPrice: true,
  fssaiLicenseNumber: '',
  mandatoryDisclaimer:
    'Products sold are health supplements and not intended to diagnose, treat, cure, or prevent any disease. Refer to the physical packaging for FSSAI details, ingredients, and allergen warnings.',
  announcementMessages: [
    'GENUINE SUPPLEMENTS FROM TRUSTED BRANDS',
    'PAN INDIA DELIVERY AVAILABLE',
    'SECURE ONLINE PAYMENTS',
    'QUALITY PRODUCTS. TRUSTED BRANDS.',
  ],
  homepageBanners: [
    {
      id: 'banner-whey-isolate',
      eyebrow: 'Lean Protein',
      title: 'Hydrolyzed & Whey Isolates',
      subtitle: 'Explore Dymatize ISO 100, Isopure Zero Carb, and One Science ISO Gold.',
      ctaLabel: 'Shop Isolates',
      ctaLink: '/categories/whey-isolate',
      theme: 'yellow',
      isActive: true,
    },
    {
      id: 'banner-mass-creatine',
      eyebrow: 'Strength & Mass',
      title: 'Mass Gainers & Creatine',
      subtitle: 'Shop One Science Anabolic Mass, ON Serious Mass, and Micronized Creatine.',
      ctaLabel: 'Shop Strength',
      ctaLink: '/categories/mass-gainers',
      theme: 'dark',
      isActive: true,
    },
  ],
};

let initialized = false;
const brands = new Map();
const categories = new Map();
const products = new Map();
const coupons = new Map();
const stockAlerts = new Map();
const activityLogs = [];
const stockMovements = [];
const batches = new Map();
const suppliers = new Map();
const purchaseOrders = new Map();
const supportTickets = new Map();
const promotions = new Map();
let storeSettings = { ...defaultSettings };

const ensureCatalogInitialized = () => {
  if (initialized) return;
  initialized = true;

  BRANDS_DATA.forEach((b) => {
    brands.set(b.slug, {
      _id: b.slug,
      ...b,
      isActive: b.isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  CATEGORIES_DATA.forEach((c) => {
    categories.set(c.slug, {
      _id: c.slug,
      ...c,
      isActive: c.isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  PRODUCTS_DATA.forEach((p, idx) => {
    const { brandSlug, categorySlug, ...rest } = p;
    products.set(p.slug, {
      _id: p.slug,
      ...rest,
      brandSlug,
      categorySlug,
      catalogOrder: idx,
      isNewArrival: Boolean(p.isNewArrival),
      isDetailsVerified: Boolean(p.isDetailsVerified),
      isActive: true,
      inventorySource: p.inventorySource || 'catalog_reference',
      complianceNotice:
        p.complianceNotice ||
        'Refer to the physical product packaging for official manufacturer ingredients, allergen declarations, FSSAI details, and usage directions.',
      fssaiLicense: p.fssaiLicense || '',
      allergens: p.allergens || '',
      usageDirections: p.usageDirections || '',
      supplierInfo: p.supplierInfo || { name: '', distributorName: '', contact: '', invoiceRef: '' },
      isBundle: Boolean(p.isBundle),
      bundleItems: p.bundleItems || [],
      reviews: p.reviews || [],
      variants: (p.variants || []).map((v) => ({
        _id: newDevId(),
        ...v,
        lowStockThreshold: v.lowStockThreshold ?? 5,
        batchNumber: v.batchNumber || '',
        mfgDate: v.mfgDate || null,
        expiryDate: v.expiryDate || null,
        clearanceDiscountPercent: v.clearanceDiscountPercent ?? 0,
      })),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  coupons.set('AUREA10', {
    _id: newDevId(),
    code: 'AUREA10',
    name: 'Welcome 10% Off',
    description: '10% storewide launch discount on orders above INR 1,999',
    discountType: 'percent',
    discountValue: 10,
    minOrderInr: 1999,
    maxDiscountInr: 600,
    startsAt: null,
    expiresAt: null,
    usageLimit: 500,
    perCustomerLimit: 0,
    isSingleUse: false,
    firstOrderOnly: false,
    eligibleProductSlugs: [],
    eligibleCategorySlugs: [],
    eligibleBrandSlugs: [],
    eligibleCustomerEmails: [],
    usedCount: 0,
    totalDiscountGivenInr: 0,
    redemptions: [],
    status: 'active',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const adminMemoryStore = {
  ensureCatalogInitialized,
  get brands() {
    ensureCatalogInitialized();
    return brands;
  },
  get categories() {
    ensureCatalogInitialized();
    return categories;
  },
  get products() {
    ensureCatalogInitialized();
    return products;
  },
  get coupons() {
    ensureCatalogInitialized();
    return coupons;
  },
  get promotions() {
    ensureCatalogInitialized();
    return promotions;
  },
  get stockAlerts() {
    ensureCatalogInitialized();
    return stockAlerts;
  },
  get activityLogs() {
    return activityLogs;
  },
  get stockMovements() {
    return stockMovements;
  },
  get batches() {
    return batches;
  },
  get suppliers() {
    return suppliers;
  },
  get purchaseOrders() {
    return purchaseOrders;
  },
  get supportTickets() {
    return supportTickets;
  },
  getSettings() {
    ensureCatalogInitialized();
    return storeSettings;
  },
  updateSettings(patch) {
    ensureCatalogInitialized();
    storeSettings = {
      ...storeSettings,
      ...patch,
      updatedAt: new Date(),
    };
    return storeSettings;
  },
};
