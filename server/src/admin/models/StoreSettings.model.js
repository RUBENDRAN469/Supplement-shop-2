import mongoose from 'mongoose';

const homepageBannerSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    eyebrow: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: '' },
    ctaLabel: { type: String, trim: true, default: 'Explore' },
    ctaLink: { type: String, trim: true, default: '/shop' },
    theme: { type: String, enum: ['yellow', 'dark', 'light'], default: 'yellow' },
    isActive: { type: Boolean, default: true },
  },
  { _id: false }
);

const storeSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      index: true,
    },
    storeName: {
      type: String,
      trim: true,
      default: 'Aurea Nutrition',
    },
    supportEmail: {
      type: String,
      trim: true,
      default: 'support@aureanutrition.in',
    },
    supportPhone: {
      type: String,
      trim: true,
      default: '+91 80 4123 7890',
    },
    shippingChargeInr: {
      type: Number,
      min: 0,
      default: 99,
    },
    freeShippingThresholdInr: {
      type: Number,
      min: 0,
      default: 1999,
    },
    shippingConfigured: {
      type: Boolean,
      default: true,
    },
    gstRatePercent: {
      type: Number,
      min: 0,
      max: 28,
      default: 18,
    },
    gstIncludedInPrice: {
      type: Boolean,
      default: true,
    },
    fssaiLicenseNumber: {
      type: String,
      trim: true,
      default: '',
    },
    mandatoryDisclaimer: {
      type: String,
      trim: true,
      default:
        'Products sold are health supplements and not intended to diagnose, treat, cure, or prevent any disease. Refer to the physical packaging for FSSAI details, ingredients, and allergen warnings.',
    },
    announcementMessages: {
      type: [String],
      default: [
        'GENUINE SUPPLEMENTS FROM TRUSTED BRANDS',
        'PAN INDIA DELIVERY AVAILABLE',
        'SECURE ONLINE PAYMENTS',
        'QUALITY PRODUCTS. TRUSTED BRANDS.',
      ],
    },
    homepageBanners: {
      type: [homepageBannerSchema],
      default: [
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
    },
  },
  { timestamps: true }
);

export const StoreSettings = mongoose.model('StoreSettings', storeSettingsSchema);
