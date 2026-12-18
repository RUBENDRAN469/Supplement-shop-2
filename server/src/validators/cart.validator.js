import { z } from 'zod';

const identifierString = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^([a-fA-F0-9]{24}|[a-z0-9-]+)$/, 'Invalid product identifier');

export const validateCartBodySchema = z.object({
  items: z
    .array(
      z.object({
        productId: identifierString.optional(),
        productSlug: identifierString.optional(),
        variantId: z.string().trim().max(80).optional(),
        sku: z.string().trim().min(1).max(80),
        quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(99),
        clientPriceInr: z.coerce.number().min(0).optional(),
      }).refine((item) => Boolean(item.productSlug || item.productId), {
        message: 'Either productSlug or productId is required.',
      })
    )
    .max(50, 'Maximum 50 line items allowed per cart'),
});

export const validateWishlistBodySchema = z.object({
  items: z
    .array(
      z.object({
        productId: identifierString.optional(),
        slug: identifierString.optional(),
      })
    )
    .max(100, 'Maximum 100 items allowed in wishlist'),
});
