import { URL } from 'node:url';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const isVercel = Boolean(process.env.VERCEL);
const requireStrictProdSecrets = isProduction && !isVercel;

const vercelFallbackSecret = (label) => {
  const seed = process.env.VERCEL_PROJECT_ID || process.env.VERCEL_URL || 'aurea-nutrition-vercel';
  return crypto.createHash('sha256').update(`${label}:${seed}`).digest('hex');
};

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z
    .string()
    .default('http://localhost:5173')
    .refine(
      (val) =>
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .every((item) => {
            try {
              const u = new URL(item);
              return u.protocol === 'http:' || u.protocol === 'https:';
            } catch {
              return false;
            }
          }),
      'CLIENT_URL must contain valid http(s) URLs'
    ),
  API_PREFIX: z.string().startsWith('/').default('/api/v1'),

  MONGODB_URI: requireStrictProdSecrets
    ? z.string().min(1, 'MONGODB_URI is required in production')
    : z.string().optional().default(''),

  JWT_ACCESS_SECRET: requireStrictProdSecrets
    ? z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters in production')
    : z
        .string()
        .optional()
        .transform((v) =>
          v && v.length >= 32
            ? v
            : isVercel
              ? vercelFallbackSecret('access')
              : 'dev_only_access_secret_change_before_production_32ch'
        ),
  JWT_REFRESH_SECRET: requireStrictProdSecrets
    ? z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters in production')
    : z
        .string()
        .optional()
        .transform((v) =>
          v && v.length >= 32
            ? v
            : isVercel
              ? vercelFallbackSecret('refresh')
              : 'dev_only_refresh_secret_change_before_production_32ch'
        ),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? isProduction : val === 'true')),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),

  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),

  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('Aurea Nutrition <noreply@example.com>'),

  ADMIN_EMAIL: z.string().optional().default(''),
  ADMIN_PASSWORD: z.string().optional().default(''),
  ADMIN_NAME: z.string().optional().default('Store Administrator'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = Object.freeze(parsed.data);

const normalizeOrigin = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withProtocol).origin;
  } catch {
    return '';
  }
};

export const getAllowedClientOrigins = () => {
  const configured = env.CLIENT_URL.split(',')
    .map((item) => normalizeOrigin(item))
    .filter(Boolean);

  const runtimeCandidates = [
    process.env.CLIENT_SERVICE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ]
    .map((item) => normalizeOrigin(item))
    .filter(Boolean);

  return [...new Set([...configured, ...runtimeCandidates])];
};

export const getPrimaryClientUrl = () => {
  const explicitConfigured = process.env.CLIENT_URL
    ? normalizeOrigin(process.env.CLIENT_URL.split(',')[0])
    : '';
  if (explicitConfigured) {
    return explicitConfigured;
  }

  return (
    normalizeOrigin(process.env.CLIENT_SERVICE_URL) ||
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeOrigin(process.env.VERCEL_URL) ||
    normalizeOrigin(env.CLIENT_URL.split(',')[0])
  );
};
