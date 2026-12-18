import { z } from 'zod';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

const optionalIndianPhoneSchema = z
  .union([
    z.literal(''),
    z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  ])
  .optional()
  .default('');

const guestCartItemSchema = z.object({
  productId: z.string().trim().max(160).optional(),
  productSlug: z.string().trim().max(160).optional(),
  sku: z.string().trim().min(1).max(80),
  quantity: z.coerce.number().int().min(1).max(99),
});

const guestWishlistItemSchema = z.object({
  productId: z.string().trim().max(160).optional(),
  slug: z.string().trim().min(1).max(160),
});

export const registerBodySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').max(160).toLowerCase(),
  phone: optionalIndianPhoneSchema,
  password: strongPasswordSchema,
  guestCart: z.array(guestCartItemSchema).max(50).optional().default([]),
  guestWishlist: z.array(guestWishlistItemSchema).max(100).optional().default([]),
});

export const loginBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160).toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
  guestCart: z.array(guestCartItemSchema).max(50).optional().default([]),
  guestWishlist: z.array(guestWishlistItemSchema).max(100).optional().default([]),
});

export const forgotPasswordBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160).toLowerCase(),
});

export const resetPasswordBodySchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required').max(256),
  newPassword: strongPasswordSchema,
});

export const verifyEmailBodySchema = z.object({
  token: z.string().trim().min(10, 'Verification token is required').max(256),
});

export const updateProfileBodySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: optionalIndianPhoneSchema,
});

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: strongPasswordSchema,
});

export const addressBodySchema = z.object({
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
  isDefault: z.boolean().optional().default(false),
});

export const addressIdParamSchema = z.object({
  addressId: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{24}$/, 'Invalid address ID'),
});

export const syncCartBodySchema = z.object({
  items: z.array(guestCartItemSchema).max(50),
});

export const syncWishlistBodySchema = z.object({
  items: z.array(guestWishlistItemSchema).max(100),
});
