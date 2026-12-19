import mongoose from 'mongoose';

const promotionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    badgeText: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    promotionType: {
      type: String,
      enum: ['category_offer', 'product_offer', 'brand_offer', 'cart_discount', 'free_shipping'],
      required: true,
      default: 'category_offer',
    },
    discountType: {
      type: String,
      enum: ['percent', 'flat', 'free_shipping'],
      required: true,
      default: 'percent',
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    minOrderInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    maxDiscountInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    startsAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    eligibleProductSlugs: {
      type: [String],
      default: [],
    },
    eligibleCategorySlugs: {
      type: [String],
      default: [],
    },
    eligibleBrandSlugs: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'expired'],
      default: 'active',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

export const Promotion = mongoose.model('Promotion', promotionSchema);
