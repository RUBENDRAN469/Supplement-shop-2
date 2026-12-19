import { z } from 'zod';

const inlineAddressSchema = z.object({
  label: z.enum(['Home', 'Work', 'Other']).default('Home'),
  fullName: z.string().trim().min(2, 'Recipient name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  street: z.string().trim().min(5, 'Enter complete street / flat / house address').max(240),
  landmark: z.string().trim().max(120).optional().default(''),
  city: z.string().trim().min(2, 'City is required').max(80),
  state: z.string().trim().min(2, 'State is required').max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, 'PIN code must be 6 digits'),
});

const checkoutItemRefSchema = z.object({
  productId: z.string().trim().max(160).optional(),
  productSlug: z.string().trim().max(160).optional(),
  sku: z.string().trim().min(1).max(80),
  quantity: z.coerce.number().int().min(1).max(99),
});

export const createCheckoutOrderSchema = z
  .object({
    addressId: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, 'Invalid saved address ID')
      .optional(),
    address: inlineAddressSchema.optional(),
    saveAddress: z.boolean().optional().default(false),
    paymentMethod: z.enum(['razorpay']).default('razorpay'),
    couponCode: z.string().trim().max(40).optional(),
    idempotencyKey: z.string().trim().min(8).max(120),
    items: z.array(checkoutItemRefSchema).max(50).optional(),
  })
  .refine((data) => Boolean(data.addressId || data.address), {
    message: 'Select a saved address or enter a complete delivery address.',
    path: ['address'],
  });

export const verifyRazorpayPaymentSchema = z.object({
  orderNumber: z.string().trim().min(4).max(80),
  razorpay_order_id: z.string().trim().min(4).max(120),
  razorpay_payment_id: z.string().trim().min(4).max(120),
  razorpay_signature: z.string().trim().min(16).max(256),
});

export const recordRazorpayFailureSchema = z.object({
  orderNumber: z.string().trim().min(4).max(80),
  reason: z.string().trim().max(300).optional().default('Payment cancelled or failed at gateway'),
});

export const orderNumberParamSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .min(4)
    .max(80)
    .regex(/^[A-Za-z0-9-]+$/, 'Invalid order number format'),
});

export const orderListQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  status: z
    .enum([
      'all',
      'pending_payment',
      'confirmed',
      'processing',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'return_requested',
      'returned',
    ])
    .optional()
    .default('all'),
  sort: z.enum(['newest', 'oldest']).optional().default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(8),
});

export const cancelOrderBodySchema = z.object({
  reason: z.string().trim().min(5, 'Please provide a brief cancellation reason').max(300),
});

export const returnOrderBodySchema = z.object({
  reason: z.string().trim().min(5, 'Please describe the reason for return').max(400),
});
