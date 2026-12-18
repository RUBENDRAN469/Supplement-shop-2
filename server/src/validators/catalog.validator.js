import { z } from 'zod';

export const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^[a-z0-9-]+$/, 'Invalid slug format'),
});

export const productIdentifierParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^([a-fA-F0-9]{24}|[a-z0-9-]+)$/, 'Invalid product ID or slug format'),
});

export const relatedProductsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(8).default(4),
});

export const validateSelectionBodySchema = z.object({
  sku: z.string().trim().min(1).max(80),
  quantity: z.coerce.number().int().min(1).max(99),
  existingQuantity: z.coerce.number().int().min(0).max(99).default(0),
});

export const productSuggestionsQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  limit: z.coerce.number().int().min(1).max(10).default(6),
});

export const productListQuerySchema = z
  .object({
    category: z.string().trim().optional(),
    brand: z.string().trim().optional(),
    search: z.string().trim().max(120).optional(),
    flavour: z.string().trim().max(80).optional(),
    size: z.string().trim().max(80).optional(),
    minPrice: z
      .union([z.coerce.number().min(0), z.literal('')])
      .optional()
      .transform((v) => (v === '' || v === undefined ? undefined : v)),
    maxPrice: z
      .union([z.coerce.number().min(0), z.literal('')])
      .optional()
      .transform((v) => (v === '' || v === undefined ? undefined : v)),
    inStock: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
    discounted: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
    featured: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
    bestSeller: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
    sort: z
      .enum([
        'featured',
        'newest',
        'price_asc',
        'price_desc',
        'discount_desc',
        'name_asc',
        'best_rated',
      ])
      .default('featured'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: 'Minimum price cannot be greater than maximum price.',
      path: ['minPrice'],
    }
  );

export const seedImageSchema = z.object({
  url: z.string().url(),
  alt: z.string().min(1),
  angle: z.enum(['front', 'side', 'studio', 'variant', 'packaging']).default('front'),
  isPrimary: z.boolean().default(false),
  isPlaceholder: z.boolean().default(false),
  sourceType: z
    .enum(['official_brand', 'authorized_distributor', 'placeholder'])
    .default('authorized_distributor'),
  width: z.number().int().positive().default(800),
  height: z.number().int().positive().default(800),
});

export const seedVariantSchema = z.object({
  sku: z.string().min(2),
  flavour: z.string().min(1),
  sizeLabel: z.string().min(1),
  weightGrams: z.number().nonnegative().optional(),
  priceInr: z.number().nonnegative(),
  mrpInr: z.number().nonnegative(),
  stock: z.number().int().nonnegative(),
  images: z.array(seedImageSchema).min(1),
});

export const seedProductSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  brandSlug: z.string().min(2),
  categorySlug: z.string().min(2),
  formFactor: z.enum(['tub', 'pouch', 'jar', 'bottle', 'canister', 'sachet-box']),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  shortDescription: z.string().min(10),
  description: z.string().min(20),
  images: z.array(seedImageSchema).min(1),
  variants: z.array(seedVariantSchema).min(1),
});
