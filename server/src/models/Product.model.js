import mongoose from 'mongoose';

const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    alt: {
      type: String,
      required: true,
      trim: true,
    },
    angle: {
      type: String,
      enum: ['front', 'side', 'studio', 'variant', 'packaging'],
      default: 'front',
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    isPlaceholder: {
      type: Boolean,
      default: false,
    },
    sourceType: {
      type: String,
      enum: ['official_brand', 'authorized_distributor', 'placeholder'],
      default: 'authorized_distributor',
    },
    width: {
      type: Number,
      default: 800,
    },
    height: {
      type: Number,
      default: 800,
    },
  },
  { _id: false }
);

const productVariantSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    variantName: {
      type: String,
      trim: true,
      default: '',
    },
    flavour: {
      type: String,
      required: true,
      trim: true,
    },
    sizeLabel: {
      type: String,
      required: true,
      trim: true,
    },
    weightGrams: {
      type: Number,
      min: 0,
    },
    priceInr: {
      type: Number,
      required: true,
      min: 0,
    },
    mrpInr: {
      type: Number,
      required: true,
      min: 0,
    },
    costPriceInr: {
      type: Number,
      min: 0,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    lowStockThreshold: {
      type: Number,
      min: 0,
      default: 5,
    },
    batchNumber: {
      type: String,
      trim: true,
      default: '',
    },
    mfgDate: {
      type: Date,
    },
    expiryDate: {
      type: Date,
    },
    clearanceDiscountPercent: {
      type: Number,
      min: 0,
      max: 90,
      default: 0,
    },
    images: {
      type: [productImageSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Each variant must have at least one structured image.',
      },
    },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      required: true,
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    formFactor: {
      type: String,
      enum: ['tub', 'pouch', 'jar', 'bottle', 'canister', 'sachet-box'],
      required: true,
    },
    shortDescription: {
      type: String,
      required: true,
      trim: true,
      maxlength: 280,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    complianceNotice: {
      type: String,
      default:
        'Refer to the physical product packaging for official manufacturer ingredients, allergen declarations, FSSAI details, and usage directions.',
      trim: true,
    },
    isDetailsVerified: {
      type: Boolean,
      default: false,
    },
    verificationNotes: {
      type: String,
      trim: true,
      default: '',
    },
    verifiedAt: {
      type: Date,
    },
    verifiedBy: {
      type: String,
      trim: true,
      default: '',
    },
    inventorySource: {
      type: String,
      enum: ['catalog_reference', 'live_supplier'],
      default: 'catalog_reference',
    },
    keyFeatures: {
      type: [String],
      default: undefined,
    },
    manufacturerInfo: {
      name: { type: String, trim: true },
      countryOfOrigin: { type: String, trim: true },
      website: { type: String, trim: true },
    },
    servingInfo: {
      servingSize: { type: String, trim: true },
      servingsPerContainer: { type: Number, min: 0 },
    },
    ingredients: {
      type: String,
      trim: true,
    },
    nutritionFacts: [
      {
        nutrient: { type: String, required: true, trim: true },
        amountPerServing: { type: String, required: true, trim: true },
        dailyValuePercent: { type: String, trim: true },
      },
    ],
    reviews: [
      {
        authorName: { type: String, required: true, trim: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        title: { type: String, trim: true },
        comment: { type: String, required: true, trim: true },
        verifiedPurchase: { type: Boolean, default: true },
        status: {
          type: String,
          enum: ['pending', 'approved', 'rejected'],
          default: 'approved',
        },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isBestSeller: {
      type: Boolean,
      default: false,
      index: true,
    },
    isNewArrival: {
      type: Boolean,
      default: false,
      index: true,
    },
    fssaiLicense: {
      type: String,
      trim: true,
      default: '',
    },
    allergens: {
      type: String,
      trim: true,
      default: '',
    },
    usageDirections: {
      type: String,
      trim: true,
      default: '',
    },
    storageInstructions: {
      type: String,
      trim: true,
      default: '',
    },
    warnings: {
      type: String,
      trim: true,
      default: '',
    },
    supplierInfo: {
      name: { type: String, trim: true, default: '' },
      distributorName: { type: String, trim: true, default: '' },
      contact: { type: String, trim: true, default: '' },
      invoiceRef: { type: String, trim: true, default: '' },
    },
    isBundle: {
      type: Boolean,
      default: false,
    },
    bundleOriginalPriceInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    bundleItems: [
      {
        sku: { type: String, trim: true },
        productName: { type: String, trim: true },
        quantity: { type: Number, min: 1, default: 1 },
      },
    ],
    images: {
      type: [productImageSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Each product must have at least one structured image.',
      },
    },
    variants: {
      type: [productVariantSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Each product must have at least one variant.',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ brand: 1, isActive: 1 });
productSchema.index({ name: 'text', shortDescription: 'text', description: 'text' });

export const Product = mongoose.model('Product', productSchema);
