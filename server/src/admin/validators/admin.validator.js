import { z } from 'zod';

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Valid administrator email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const productImageSchema = z.object({
  url: z.string().trim().url('Image URL must be a valid URL'),
  alt: z.string().trim().min(1, 'Image alt text is required'),
  angle: z.enum(['front', 'side', 'studio', 'variant', 'packaging']).default('front'),
  isPrimary: z.boolean().default(false),
  isPlaceholder: z.boolean().default(false),
  sourceType: z
    .enum(['official_brand', 'authorized_distributor', 'placeholder'])
    .default('official_brand'),
  width: z.coerce.number().int().positive().default(1000),
  height: z.coerce.number().int().positive().default(1000),
});

const productVariantSchema = z
  .object({
    sku: z.string().trim().min(2).max(60),
    variantName: z.string().trim().max(160).optional().default(''),
    flavour: z.string().trim().min(1).max(80),
    sizeLabel: z.string().trim().min(1).max(80),
    weightGrams: z.coerce.number().nonnegative().optional(),
    priceInr: z.coerce.number().positive('Selling price must be greater than 0'),
    mrpInr: z.coerce.number().positive('MRP must be greater than 0'),
    stock: z.coerce.number().int().nonnegative(),
    lowStockThreshold: z.coerce.number().int().nonnegative().default(5),
    batchNumber: z.string().trim().max(80).optional().default(''),
    mfgDate: z.union([z.string(), z.date(), z.null()]).optional(),
    expiryDate: z.union([z.string(), z.date(), z.null()]).optional(),
    clearanceDiscountPercent: z.coerce.number().min(0).max(90).default(0),
    images: z.array(productImageSchema).min(1),
  })
  .refine((v) => Number(v.priceInr) <= Number(v.mrpInr), {
    message: 'Selling price cannot exceed MRP',
    path: ['priceInr'],
  });

const nutritionRowSchema = z.object({
  nutrient: z.string().trim().min(1),
  amountPerServing: z.string().trim().min(1),
  dailyValuePercent: z.string().trim().optional().default(''),
});

const bundleItemSchema = z.object({
  sku: z.string().trim().min(1),
  productName: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).default(1),
});

export const adminProductBodySchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, and hyphens'),
  brandSlug: z.string().trim().min(1),
  categorySlug: z.string().trim().min(1),
  formFactor: z.enum(['tub', 'pouch', 'jar', 'bottle', 'canister', 'sachet-box']),
  shortDescription: z.string().trim().min(5).max(280),
  description: z.string().trim().min(10).max(2000),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isDetailsVerified: z.boolean().default(false),
  verificationNotes: z.string().trim().max(500).optional().default(''),
  verifiedAt: z.union([z.string(), z.date(), z.null()]).optional(),
  isActive: z.boolean().default(true),
  keyFeatures: z.array(z.string().trim().min(1)).optional(),
  ingredients: z.string().trim().optional().default(''),
  allergens: z.string().trim().optional().default(''),
  usageDirections: z.string().trim().optional().default(''),
  storageInstructions: z.string().trim().optional().default(''),
  warnings: z.string().trim().optional().default(''),
  fssaiLicense: z.string().trim().optional().default(''),
  complianceNotice: z.string().trim().optional(),
  servingInfo: z
    .object({
      servingSize: z.string().trim().optional().default(''),
      servingsPerContainer: z.coerce.number().min(0).optional(),
    })
    .optional(),
  manufacturerInfo: z
    .object({
      name: z.string().trim().optional().default(''),
      countryOfOrigin: z.string().trim().optional().default(''),
      website: z.string().trim().optional().default(''),
    })
    .optional(),
  supplierInfo: z
    .object({
      name: z.string().trim().optional().default(''),
      distributorName: z.string().trim().optional().default(''),
      contact: z.string().trim().optional().default(''),
      invoiceRef: z.string().trim().optional().default(''),
    })
    .optional(),
  nutritionFacts: z.array(nutritionRowSchema).optional(),
  isBundle: z.boolean().default(false),
  bundleOriginalPriceInr: z.coerce.number().min(0).optional().default(0),
  bundleItems: z.array(bundleItemSchema).optional(),
  images: z.array(productImageSchema).min(1),
  variants: z.array(productVariantSchema).min(1),
});

export const adminInventoryUpdateSchema = z.object({
  productSlug: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  stock: z.coerce.number().int().nonnegative().optional(),
  lowStockThreshold: z.coerce.number().int().nonnegative().optional(),
  priceInr: z.coerce.number().nonnegative().optional(),
  mrpInr: z.coerce.number().nonnegative().optional(),
  costPriceInr: z.union([z.coerce.number().nonnegative(), z.null()]).optional(),
  reason: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
  batchNumber: z.string().trim().max(80).optional(),
  mfgDate: z.union([z.string(), z.date(), z.null()]).optional(),
  expiryDate: z.union([z.string(), z.date(), z.null()]).optional(),
  clearanceDiscountPercent: z.coerce.number().min(0).max(90).optional(),
  isDetailsVerified: z.boolean().optional(),
  fssaiLicense: z.string().trim().optional(),
  allergens: z.string().trim().optional(),
  usageDirections: z.string().trim().optional(),
  ingredients: z.string().trim().optional(),
  supplierInfo: z
    .object({
      name: z.string().trim().optional(),
      distributorName: z.string().trim().optional(),
      contact: z.string().trim().optional(),
      invoiceRef: z.string().trim().optional(),
    })
    .optional(),
});

export const adminBrandBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  countryOfOrigin: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(160).optional().default(''),
  description: z.string().trim().min(5).max(800),
  logoUrl: z
    .string()
    .trim()
    .max(600)
    .optional()
    .default('')
    .refine((v) => !v || /^https?:\/\//i.test(v), 'Logo URL must be a valid http(s) URL'),
  logoAlt: z.string().trim().max(160).optional().default(''),
  isHouseBrand: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const adminCategoryBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().trim().min(5).max(600),
  displayOrder: z.coerce.number().int().min(0).default(0),
  image: z.object({
    url: z.string().trim().url(),
    alt: z.string().trim().min(1),
    isPlaceholder: z.boolean().default(false),
    sourceType: z
      .enum(['official_brand', 'authorized_distributor', 'placeholder'])
      .default('official_brand'),
  }),
  isActive: z.boolean().default(true),
});

export const adminOrderUpdateSchema = z.object({
  orderStatus: z
    .enum([
      'pending_payment',
      'confirmed',
      'processing',
      'packed',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'return_requested',
      'return_approved',
      'return_rejected',
      'returned',
    ])
    .optional(),
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
  carrier: z.string().trim().max(120).optional(),
  trackingNumber: z.string().trim().max(120).optional(),
  trackingUrl: z.string().trim().max(400).optional(),
  shippingNote: z.string().trim().max(300).optional(),
  note: z.string().trim().max(400).optional(),
  reason: z.string().trim().max(400).optional(),
  returnStatus: z.enum(['none', 'requested', 'approved', 'rejected', 'completed']).optional(),
  refundStatus: z
    .enum(['not_applicable', 'pending_gateway_review', 'initiated', 'refunded', 'failed'])
    .optional(),
});

export const adminOrderStatusSchema = z.object({
  orderStatus: z.enum([
    'pending_payment',
    'confirmed',
    'processing',
    'packed',
    'shipped',
    'out_for_delivery',
    'delivered',
    'cancelled',
    'return_requested',
    'return_approved',
    'return_rejected',
    'returned',
  ]),
  reason: z.string().trim().min(2, 'Please provide a reason for the status change').max(400),
});

export const adminOrderShippingSchema = z.object({
  carrier: z.string().trim().min(2, 'Courier company is required').max(120),
  trackingNumber: z.string().trim().min(2, 'Tracking number is required').max(120),
  trackingUrl: z
    .string()
    .trim()
    .max(400)
    .optional()
    .default('')
    .refine((v) => !v || /^https?:\/\//i.test(v), 'Tracking URL must start with http:// or https://'),
  shippingNote: z.string().trim().max(300).optional().default(''),
  updateStatusToShipped: z.boolean().optional().default(false),
});

export const adminOrderDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject', 'complete']),
  note: z.string().trim().min(2, 'Decision note is required').max(400),
});

export const adminOrderRefundSchema = z.object({
  amountInr: z.coerce.number().positive().optional(),
  note: z.string().trim().max(300).optional().default(''),
});

export const adminCustomerBlockSchema = z.object({
  isBlocked: z.boolean(),
  blockedReason: z.string().trim().max(300).optional().default(''),
});

export const adminCouponBodySchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, 'Coupon code must be at least 3 characters')
      .max(32)
      .transform((v) => v.toUpperCase()),
    name: z.string().trim().max(120).optional().default(''),
    description: z.string().trim().max(300).optional().default(''),
    discountType: z.enum(['percent', 'flat', 'free_shipping']),
    discountValue: z.coerce.number().min(0).default(0),
    minOrderInr: z.coerce.number().min(0).default(0),
    maxDiscountInr: z.coerce.number().min(0).default(0),
    startsAt: z.union([z.string(), z.date(), z.null()]).optional().default(null),
    expiresAt: z.union([z.string(), z.date(), z.null()]).optional().default(null),
    usageLimit: z.coerce.number().int().min(0).default(0),
    perCustomerLimit: z.coerce.number().int().min(0).default(0),
    isSingleUse: z.boolean().optional().default(false),
    firstOrderOnly: z.boolean().optional().default(false),
    eligibleProductSlugs: z.array(z.string().trim()).optional().default([]),
    eligibleCategorySlugs: z.array(z.string().trim()).optional().default([]),
    eligibleBrandSlugs: z.array(z.string().trim()).optional().default([]),
    eligibleCustomerEmails: z
      .array(z.string().trim().email())
      .optional()
      .default([]),
    status: z.enum(['active', 'inactive', 'expired']).optional(),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) => data.discountType === 'free_shipping' || Number(data.discountValue) > 0,
    {
      message: 'Discount value must be greater than 0 for percent and flat coupons.',
      path: ['discountValue'],
    }
  )
  .refine(
    (data) => data.discountType !== 'percent' || Number(data.discountValue) <= 100,
    {
      message: 'Percentage discount cannot exceed 100%.',
      path: ['discountValue'],
    }
  );

export const adminCouponStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'expired']),
});

export const adminPromotionBodySchema = z
  .object({
    name: z.string().trim().min(3, 'Campaign name is required').max(140),
    description: z.string().trim().max(600).optional().default(''),
    badgeText: z.string().trim().max(60).optional().default(''),
    promotionType: z.enum([
      'category_offer',
      'product_offer',
      'brand_offer',
      'cart_discount',
      'free_shipping',
    ]),
    discountType: z.enum(['percent', 'flat', 'free_shipping']),
    discountValue: z.coerce.number().min(0).default(0),
    minOrderInr: z.coerce.number().min(0).default(0),
    maxDiscountInr: z.coerce.number().min(0).default(0),
    startsAt: z.union([z.string(), z.date(), z.null()]).optional().default(null),
    expiresAt: z.union([z.string(), z.date(), z.null()]).optional().default(null),
    eligibleProductSlugs: z.array(z.string().trim()).optional().default([]),
    eligibleCategorySlugs: z.array(z.string().trim()).optional().default([]),
    eligibleBrandSlugs: z.array(z.string().trim()).optional().default([]),
    status: z.enum(['active', 'inactive', 'expired']).optional(),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) => data.discountType === 'free_shipping' || Number(data.discountValue) > 0,
    {
      message: 'Discount value must be greater than 0 for percent and flat promotions.',
      path: ['discountValue'],
    }
  );

export const adminPromotionStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'expired']),
});

export const adminReviewModerationSchema = z.object({
  status: z.enum(['approved', 'rejected', 'pending']).optional(),
  delete: z.boolean().optional(),
});

export const adminStockAlertUpdateSchema = z.object({
  status: z.enum(['pending', 'notified', 'resolved']),
  notes: z.string().trim().max(300).optional().default(''),
});

export const adminHomepageBodySchema = z.object({
  announcementMessages: z.array(z.string().trim().min(1)).optional(),
  homepageBanners: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        eyebrow: z.string().trim().optional().default(''),
        title: z.string().trim().min(1),
        subtitle: z.string().trim().optional().default(''),
        ctaLabel: z.string().trim().optional().default('Explore'),
        ctaLink: z.string().trim().optional().default('/shop'),
        theme: z.enum(['yellow', 'dark', 'light']).default('yellow'),
        isActive: z.boolean().default(true),
      })
    )
    .optional(),
  featuredSlugs: z.array(z.string().trim()).optional(),
  bestSellerSlugs: z.array(z.string().trim()).optional(),
  newArrivalSlugs: z.array(z.string().trim()).optional(),
});

export const adminStoreSettingsBodySchema = z.object({
  storeName: z.string().trim().min(2).max(120).optional(),
  supportEmail: z.string().trim().email().optional(),
  supportPhone: z.string().trim().min(4).max(40).optional(),
  shippingChargeInr: z.coerce.number().min(0).optional(),
  freeShippingThresholdInr: z.coerce.number().min(0).optional(),
  shippingConfigured: z.boolean().optional(),
  gstRatePercent: z.coerce.number().min(0).max(28).optional(),
  gstIncludedInPrice: z.boolean().optional(),
  fssaiLicenseNumber: z.string().trim().max(80).optional(),
  mandatoryDisclaimer: z.string().trim().max(600).optional(),
});

export const adminStockAdjustmentSchema = z
  .object({
    productSlug: z.string().trim().min(1, 'Product slug is required'),
    sku: z.string().trim().min(1, 'SKU is required'),
    adjustmentType: z.enum(['add', 'remove', 'adjust', 'damaged', 'returned']),
    quantity: z.coerce.number().int('Quantity must be an integer').min(0),
    reason: z.string().trim().min(2, 'Adjustment reason is required').max(300),
    notes: z.string().trim().min(2, 'Adjustment notes are required').max(500),
    lowStockThreshold: z.coerce.number().int().nonnegative().optional(),
    costPriceInr: z.union([z.coerce.number().nonnegative(), z.null()]).optional(),
  })
  .refine(
    (data) => data.adjustmentType === 'adjust' || Number(data.quantity) > 0,
    {
      message: 'Quantity must be at least 1 for add, remove, damaged, or returned adjustments.',
      path: ['quantity'],
    }
  );

export const adminBatchCreateSchema = z.object({
  productSlug: z.string().trim().min(1, 'Product slug is required'),
  sku: z.string().trim().min(1, 'SKU is required'),
  batchNumber: z.string().trim().min(2, 'Batch / Lot number is required').max(80),
  mfgDate: z.union([z.string(), z.date(), z.null()]).optional().default(null),
  expiryDate: z.union([z.string(), z.date(), z.null()]).optional().default(null),
  supplierName: z.string().trim().max(160).optional().default(''),
  distributorName: z.string().trim().max(160).optional().default(''),
  supplierContact: z.string().trim().max(160).optional().default(''),
  invoiceRef: z.string().trim().max(120).optional().default(''),
  quantityReceived: z.coerce.number().int().positive('Quantity received must be at least 1'),
  clearanceDiscountPercent: z.coerce.number().min(0).max(90).optional().default(0),
});

export const adminBatchUpdateSchema = z.object({
  batchNumber: z.string().trim().min(2).max(80).optional(),
  mfgDate: z.union([z.string(), z.date(), z.null()]).optional(),
  expiryDate: z.union([z.string(), z.date(), z.null()]).optional(),
  supplierName: z.string().trim().max(160).optional(),
  distributorName: z.string().trim().max(160).optional(),
  supplierContact: z.string().trim().max(160).optional(),
  invoiceRef: z.string().trim().max(120).optional(),
  quantityReceived: z.coerce.number().int().nonnegative().optional(),
  quantityAvailable: z.coerce.number().int().nonnegative().optional(),
  clearanceDiscountPercent: z.coerce.number().min(0).max(90).optional(),
  reason: z.string().trim().max(300).optional(),
});

export const adminBatchStatusSchema = z.object({
  status: z.enum(['active', 'blocked', 'recalled']),
  reason: z.string().trim().min(2, 'Reason is required when changing batch status').max(400),
});

export const adminSupplierBodySchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(140),
  companyName: z.string().trim().min(2, 'Company name is required').max(180),
  contactPerson: z.string().trim().min(2, 'Contact person is required').max(120),
  email: z.string().trim().email('Valid supplier email is required'),
  phone: z.string().trim().min(6, 'Valid phone number is required').max(30),
  address: z
    .object({
      street: z.string().trim().optional().default(''),
      city: z.string().trim().optional().default(''),
      state: z.string().trim().optional().default(''),
      pincode: z.string().trim().optional().default(''),
    })
    .optional()
    .default({}),
  gstin: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default('')
    .refine(
      (v) => !v || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(v),
      'Invalid 15-character Indian GSTIN format'
    ),
  supplierType: z
    .enum(['manufacturer', 'authorized_distributor', 'importer', 'wholesaler'])
    .default('authorized_distributor'),
  suppliedBrands: z.array(z.string().trim()).optional().default([]),
  suppliedProducts: z.array(z.string().trim()).optional().default([]),
  paymentTerms: z
    .enum(['Advance', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'COD'])
    .default('Net 30'),
  status: z.enum(['active', 'inactive']).default('active'),
  notes: z.string().trim().max(1000).optional().default(''),
  documents: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        url: z.string().trim().url('Document URL must be a valid URL'),
      })
    )
    .optional()
    .default([]),
});

export const adminPoBodySchema = z.object({
  supplierId: z.string().trim().min(1, 'Supplier is required'),
  expectedDeliveryDate: z.union([z.string(), z.date(), z.null()]).optional().default(null),
  taxAmountInr: z.coerce.number().min(0).optional().default(0),
  additionalChargesInr: z.coerce.number().min(0).optional().default(0),
  notes: z.string().trim().max(1000).optional().default(''),
  initialStatus: z.enum(['draft', 'pending_approval']).optional().default('draft'),
  items: z
    .array(
      z.object({
        productSlug: z.string().trim().min(1),
        sku: z.string().trim().min(1),
        orderedQuantity: z.coerce.number().int().positive('Ordered quantity must be at least 1'),
        unitCostInr: z.coerce.number().min(0, 'Purchase cost cannot be negative'),
      })
    )
    .min(1, 'At least one purchase order item is required'),
});

export const adminPoTransitionSchema = z.object({
  action: z.enum(['submit', 'approve', 'reject', 'send', 'cancel']),
  note: z.string().trim().max(400).optional().default(''),
});

export const adminPoReceiveSchema = z.object({
  receiptKey: z.string().trim().min(3, 'Unique receipt key is required').max(120),
  invoiceRef: z.string().trim().min(2, 'Supplier invoice/reference is required').max(120),
  notes: z.string().trim().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        sku: z.string().trim().min(1),
        quantityReceived: z.coerce.number().int().positive('Received quantity must be >= 1'),
        batchNumber: z.string().trim().max(80).optional().default(''),
        mfgDate: z.union([z.string(), z.date(), z.null()]).optional().default(null),
        expiryDate: z.union([z.string(), z.date(), z.null()]).optional().default(null),
      })
    )
    .min(1, 'At least one received item is required'),
});

export const csvImportBodySchema = z.object({
  rows: z.array(z.record(z.any())).min(1).max(200),
  dryRun: z.boolean().optional().default(false),
  confirmOverwrite: z.boolean().optional().default(false),
});

export const adminMediaUploadSchema = z.object({
  dataUrl: z
    .string()
    .trim()
    .regex(
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/,
      'Only JPEG, PNG, and WebP base64 image uploads are supported.'
    ),
  folder: z
    .enum(['products', 'brands', 'categories', 'bundles'])
    .optional()
    .default('products'),
  publicIdHint: z.string().trim().max(120).optional().default(''),
});

export const publicStockAlertSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  name: z.string().trim().max(100).optional().default(''),
  sku: z.string().trim().min(1).max(80),
});

export const publicCouponValidateSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotalInr: z.coerce.number().nonnegative().optional(),
});

export const adminCustomerUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Customer name must be at least 2 characters').max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default('')
    .refine(
      (v) => !v || /^[6-9]\d{9}$/.test(v) || /^\+?[0-9\s-]{8,16}$/.test(v),
      'Please enter a valid phone number'
    ),
});

export const adminCustomerNoteSchema = z.object({
  note: z.string().trim().min(2, 'Internal note must be at least 2 characters').max(1500),
});

export const adminSupportTicketCreateSchema = z.object({
  customerId: z.string().trim().min(1, 'Customer is required'),
  relatedOrderNumber: z.string().trim().max(60).optional().default(''),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(200),
  description: z.string().trim().min(5, 'Issue description must be at least 5 characters').max(4000),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  assignedToUserId: z.string().trim().optional().default(''),
});

export const adminSupportTicketUpdateSchema = z.object({
  status: z.enum(['open', 'in_progress', 'waiting_for_customer', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assignedToUserId: z.string().trim().optional(),
  resolutionDetails: z.string().trim().max(2000).optional(),
});

export const adminSupportInternalNoteSchema = z.object({
  note: z.string().trim().min(2, 'Internal note must be at least 2 characters').max(1500),
});

export const adminSupportReplySchema = z.object({
  subject: z.string().trim().max(200).optional().default(''),
  message: z.string().trim().min(2, 'Reply message is required').max(3000),
  sendEmail: z.boolean().optional().default(false),
  nextStatus: z
    .enum(['open', 'in_progress', 'waiting_for_customer', 'resolved', 'closed'])
    .optional(),
});
