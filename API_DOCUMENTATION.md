# API Documentation — Aurea Nutrition (`/api/v1`)

All endpoints return consistent JSON wrappers via `ApiResponse`:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "...",
  "data": {},
  "meta": {}
}
```
Mutation endpoints protected by `verifyCsrf` require both the `csrf_token` cookie and a matching `X-CSRF-Token` request header. Private endpoints marked **Auth** require the `access_token` HttpOnly cookie.

## 1. Health & Metadata

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Server uptime, database status, Cloudinary/Razorpay/SMTP readiness |
| `GET` | `/sitemap.xml` | Public | Dynamic XML sitemap including categories, active brands, and active products |

## 2. Catalogue & Search (`catalog.routes.js`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/categories` | Public | List active categories sorted by `displayOrder` with `productCount` |
| `GET` | `/api/v1/categories/:slug` | Public | Single category detail (`404` if missing) |
| `GET` | `/api/v1/brands` | Public | List active brands having `productCount > 0` |
| `GET` | `/api/v1/brands/:slug` | Public | Single brand detail (`404` if missing) |
| `GET` | `/api/v1/products` | Public | Filtered & paginated products (`search`, `category`, `brand`, `flavour`, `size`, `minPrice`, `maxPrice`, `inStock`, `discounted`, `sort`, `page`, `limit`). Validates `minPrice <= maxPrice` |
| `GET` | `/api/v1/products/suggestions?q=&limit=5` | Public | Live suggestions across products, brands, categories, flavours, and `formFactor` product types |
| `GET` | `/api/v1/products/:slug` | Public | Single product detail resolving either slug or 24-hex MongoDB ObjectId |
| `GET` | `/api/v1/products/:slug/related?limit=4` | Public | Up to 4 genuine related catalog items prioritized by category & brand |
| `POST` | `/api/v1/products/:slug/validate-selection` | Public | Validates `{ sku, quantity, existingQuantity }` against live variant stock |

## 3. Cart & Wishlist (`cart.routes.js`)

| Method | Endpoint | Auth / CSRF | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/cart/validate` | Public | Recomputes authoritative prices, savings, and live stock availability for guest/client items |
| `POST` | `/api/v1/wishlist/validate` | Public | Deduplicates wishlist slugs and removes discontinued products |
| `GET` | `/api/v1/cart` | Auth | Fetch customer's server-validated persisted cart |
| `PUT` | `/api/v1/cart` | Auth + CSRF | Save full validated customer cart |
| `POST` | `/api/v1/cart/sync` | Auth + CSRF | Merge guest cart items into authenticated cart without duplicating variants |
| `GET` | `/api/v1/wishlist` | Auth | Fetch customer's persisted wishlist |
| `PUT` | `/api/v1/wishlist` | Auth + CSRF | Overwrite authenticated customer wishlist |
| `POST` | `/api/v1/wishlist/sync` | Auth + CSRF | Merge guest wishlist slugs into customer wishlist |

## 4. Authentication (`auth.routes.js`)

| Method | Endpoint | Auth / CSRF / Limit | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/auth/csrf-token` | Public | Issue `csrf_token` cookie & return token |
| `POST` | `/api/v1/auth/register` | `authLimiter` | Register customer, merge `guestCart` & `guestWishlist`, set HttpOnly cookies |
| `POST` | `/api/v1/auth/login` | `authLimiter` | Authenticate customer, merge `guestCart` & `guestWishlist`, set HttpOnly cookies |
| `POST` | `/api/v1/auth/refresh` | `refresh_token` cookie | Verify and rotate `refresh_token` & `access_token` cookies |
| `POST` | `/api/v1/auth/logout` | CSRF | Revoke refresh session & clear auth cookies |
| `GET` | `/api/v1/auth/me` | Auth | Retrieve current customer profile, synced cart & wishlist |
| `POST` | `/api/v1/auth/verify-email` | `authLimiter` | Verify account email via SHA-256 matched `{ token }` |
| `POST` | `/api/v1/auth/resend-verification` | Auth + CSRF + `authLimiter` | Dispatch verification email (reports if SMTP unconfigured) |
| `POST` | `/api/v1/auth/forgot-password` | `authLimiter` | Generate 1-hour password reset token (neutral anti-enumeration response) |
| `POST` | `/api/v1/auth/reset-password` | `authLimiter` | Set new strong password via `{ token, newPassword }` and revoke active sessions |

## 5. Customer Account & Addresses (`account.routes.js`)

| Method | Endpoint | Auth / CSRF | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/account/profile` | Auth | Retrieve authenticated customer profile |
| `PATCH` | `/api/v1/account/profile` | Auth + CSRF | Update customer `name` and optional 10-digit Indian `phone` |
| `PUT` | `/api/v1/account/password` | Auth + CSRF | Change password after verifying `currentPassword` |
| `GET` | `/api/v1/account/addresses` | Auth | List saved delivery addresses sorted by `isDefault` |
| `POST` | `/api/v1/account/addresses` | Auth + CSRF | Create new validated Indian delivery address |
| `PATCH` | `/api/v1/account/addresses/:addressId` | Auth + CSRF | Update own saved address or switch default |
| `DELETE` | `/api/v1/account/addresses/:addressId` | Auth + CSRF | Delete own saved address |

## 6. Checkout, Payments & Orders (`checkout.routes.js`)

| Method | Endpoint | Auth / CSRF | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/checkout/summary` | Auth | Return validated cart summary, saved addresses, and Razorpay test-mode readiness |
| `POST` | `/api/v1/checkout/orders` | Auth + CSRF | Create idempotent order & Razorpay test order (or `pending_payment` when keys absent) |
| `POST` | `/api/v1/payments/razorpay/verify` | Auth + CSRF | Verify HMAC-SHA256 payment signature, decrement stock, clear cart |
| `POST` | `/api/v1/payments/razorpay/failure` | Auth + CSRF | Record cancelled/failed gateway attempt safely |
| `POST` | `/api/v1/webhooks/razorpay` | `x-razorpay-signature` | Verify raw-body HMAC signature and handle `payment.captured`, `order.paid`, `payment.failed` |
| `GET` | `/api/v1/orders` | Auth | Paginated, searchable, status-filtered customer order history |
| `GET` | `/api/v1/orders/:orderNumber` | Auth | Customer order detail + backend-computed cancellation/return eligibility |
| `GET` | `/api/v1/orders/:orderNumber/invoice` | Auth | Ownership-protected structured invoice payload (`INV-<orderNumber>`) |
| `POST` | `/api/v1/orders/:orderNumber/cancel` | Auth + CSRF | Cancel eligible pre-shipment orders and restore paid stock |
| `POST` | `/api/v1/orders/:orderNumber/return-request` | Auth + CSRF | Request return on eligible delivered orders (within 7 days) |
| `POST` | `/api/v1/orders/:orderNumber/buy-again` | Auth + CSRF | Validate historical order SKUs against live stock & merge into active cart |
