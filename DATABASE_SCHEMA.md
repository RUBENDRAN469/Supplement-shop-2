# Database Schema Reference (MongoDB & Mongoose)

All Mongoose schemas reside in `server/src/models/`.

## 1. `Category` (`Category.model.js`)
- `name`: String, required, trim
- `slug`: String, required, unique, lowercase, indexed
- `description`: String, required
- `displayOrder`: Number, default `0`
- `image`: Structured object (`url`, `alt`, `isPlaceholder`, `sourceType`)
- `isActive`: Boolean, default `true`, indexed

## 2. `Brand` (`Brand.model.js`)
- `name`: String, required
- `slug`: String, required, unique, lowercase, indexed
- `countryOfOrigin`: String, required
- `tagline`: String
- `description`: String, required
- `isHouseBrand`: Boolean, default `false`
- `isActive`: Boolean, default `true`, indexed

## 3. `Product` (`Product.model.js`)
- `name`, `slug` (unique indexed), `brand` (ObjectId ref `Brand`), `category` (ObjectId ref `Category`)
- `formFactor`: Enum `['tub', 'pouch', 'jar', 'bottle', 'canister', 'sachet-box']`
- `shortDescription`, `description`, `complianceNotice`
- `isDetailsVerified`: Boolean (default `false`), `inventorySource`: Enum `['catalog_reference', 'live_supplier']`
- Optional verified nutrition/detail fields: `keyFeatures`, `manufacturerInfo`, `servingInfo`, `ingredients`, `nutritionFacts[]`, `reviews[]`
- `images[]`: Structured `productImageSchema`
- `variants[]`: Nested `productVariantSchema` (`sku` uppercase, `flavour`, `sizeLabel`, `weightGrams`, `priceInr`, `mrpInr`, `stock`, `images[]`)
- Indexes: `{ category: 1, isActive: 1 }`, `{ brand: 1, isActive: 1 }`, text index on `name`, `shortDescription`, `description`

## 4. `User` (`User.model.js`)
- `name`, `email` (unique lowercase indexed), `phone`
- `passwordHash`: String, required, `select: false` (bcrypt cost 12)
- `role`: Enum `['customer']`, immutable
- `isEmailVerified`: Boolean, default `false`
- Hidden token hashes (`select: false`): `emailVerificationTokenHash`, `emailVerificationExpiresAt`, `passwordResetTokenHash`, `passwordResetExpiresAt`, `refreshTokenHash`
- `lastLoginAt`, `timestamps`

## 5. `Address` (`Address.model.js`)
- `user`: ObjectId ref `User`, indexed
- `label`: Enum `['Home', 'Work', 'Other']`
- `fullName`, `phone` (`^[6-9]\d{9}$`), `street`, `landmark`, `city`, `state`, `pincode` (`^\d{6}$`), `country` (`India`), `isDefault`
- Compound Index: `{ user: 1, isDefault: -1, createdAt: -1 }`

## 6. `Cart` (`Cart.model.js`) & `Wishlist` (`Wishlist.model.js`)
- `Cart`: `user` (unique ObjectId ref `User`), `items[]` (`product` ref `Product`, `variantId`, `sku`, `flavour`, `sizeLabel`, `quantity` `1..99`)
- `Wishlist`: `user` (unique ObjectId ref `User`), `products[]` (ObjectId refs `Product`)

## 7. `Order` (`Order.model.js`) & `Payment` (`Payment.model.js`)
- `Order`:
  - `orderNumber` (unique indexed), `user` (ObjectId ref `User`), `idempotencyKey` (partial unique `{ user: 1, idempotencyKey: 1 }`)
  - Immutable `deliveryAddress` & `items[]` snapshots (`unitPriceInr`, `unitMrpInr`, `quantity`, `lineSubtotalInr`)
  - `pricing` (`subtotalInr`, `mrpTotalInr`, `discountTotalInr`, `shippingChargeInr`, `shippingConfigured`, `taxAmountInr`, `taxConfigured`, `totalAmountInr`, `currency: 'INR'`)
  - `paymentMethod`: `'razorpay'`, `gatewayMode`: `'test'`, `paymentStatus`, `orderStatus` (`pending_payment`, `confirmed`, `processing`, `shipped`, `out_for_delivery`, `delivered`, `cancelled`, `return_requested`, `returned`)
  - `trackingInfo`, `statusHistory[]`, `cancellationInfo`, `returnInfo`, `deliveredAt`, `paidAt`
- `Payment`:
  - `order` (ObjectId ref `Order`), `orderNumber`, `user`, `gateway`, `mode`, `amountInr`, `amountPaise`, `razorpayOrderId` (sparse unique), `razorpayPaymentId` (sparse unique), `signatureVerified`, `webhookEventId`, `status`, `verifiedAt`
