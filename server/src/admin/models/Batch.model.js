import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
    },
    productSlug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    brandName: {
      type: String,
      trim: true,
      default: '',
    },
    brandSlug: {
      type: String,
      trim: true,
      default: '',
    },
    categoryName: {
      type: String,
      trim: true,
      default: '',
    },
    categorySlug: {
      type: String,
      trim: true,
      default: '',
    },
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    flavour: {
      type: String,
      trim: true,
      default: '',
    },
    sizeLabel: {
      type: String,
      trim: true,
      default: '',
    },
    mfgDate: {
      type: Date,
      default: null,
    },
    expiryDate: {
      type: Date,
      default: null,
      index: true,
    },
    supplierName: {
      type: String,
      trim: true,
      default: '',
    },
    distributorName: {
      type: String,
      trim: true,
      default: '',
    },
    supplierContact: {
      type: String,
      trim: true,
      default: '',
    },
    invoiceRef: {
      type: String,
      trim: true,
      default: '',
    },
    quantityReceived: {
      type: Number,
      required: true,
      min: 0,
    },
    quantityAvailable: {
      type: Number,
      required: true,
      min: 0,
    },
    blockedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['active', 'blocked', 'recalled', 'depleted', 'expired'],
      default: 'active',
      index: true,
    },
    statusReason: {
      type: String,
      trim: true,
      default: '',
    },
    clearanceDiscountPercent: {
      type: Number,
      min: 0,
      max: 90,
      default: 0,
    },
    createdBy: {
      id: { type: String, trim: true, default: '' },
      name: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      role: { type: String, trim: true, default: '' },
    },
  },
  { timestamps: true }
);

batchSchema.index({ productSlug: 1, sku: 1, batchNumber: 1 }, { unique: true });
batchSchema.index({ sku: 1, status: 1, expiryDate: 1 });

export const Batch = mongoose.model('Batch', batchSchema);
