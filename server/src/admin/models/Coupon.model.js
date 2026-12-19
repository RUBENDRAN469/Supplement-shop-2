import mongoose from 'mongoose';

const couponRedemptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    orderNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    discountInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    shippingWaivedInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    orderTotalInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    redeemedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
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
    usageLimit: {
      type: Number,
      min: 0,
      default: 0,
    },
    perCustomerLimit: {
      type: Number,
      min: 0,
      default: 0,
    },
    isSingleUse: {
      type: Boolean,
      default: false,
    },
    firstOrderOnly: {
      type: Boolean,
      default: false,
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
    eligibleCustomerEmails: {
      type: [String],
      default: [],
    },
    usedCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalDiscountGivenInr: {
      type: Number,
      min: 0,
      default: 0,
    },
    redemptions: {
      type: [couponRedemptionSchema],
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

export const Coupon = mongoose.model('Coupon', couponSchema);
