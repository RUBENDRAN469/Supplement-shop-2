# Project Documentation — Aurea Nutrition

## 1. Project Overview

Aurea Nutrition is a customer-facing multi-brand sports nutrition and wellness e-commerce platform serving customers across India. By design specification, the project contains **no admin dashboard, no nutrition tracking platform, and no AI nutrition assistant**; product catalog records are managed via controlled seed scripts (`server/src/seeds/seedProducts.js`).

## 2. Technology Stack

- **Frontend**: React 18, Vite 6, React Router 6, Tailwind CSS 3, Framer Motion 11, Lucide React, Recharts
- **Backend**: Node.js (>= 20), Express 4, MongoDB + Mongoose 8, Zod 3, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`, `helmet`, `compression`, `cors`, `morgan`
- **Integrations**: Razorpay SDK (Test Mode configured), Nodemailer SMTP transport, Cloudinary SDK (configured via env)

## 3. Repository Structure

```text
supplements/
├── client/
│   ├── public/               # robots.txt, static sitemap.xml fallback
│   ├── src/
│   │   ├── components/
│   │   │   ├── account/      # OrderStatusTimeline
│   │   │   ├── auth/         # ProtectedRoute, PasswordStrengthMeter
│   │   │   ├── common/       # ProductImage, Pagination
│   │   │   ├── home/         # HeroSection
│   │   │   ├── layout/       # Navbar, Footer, StoreLayout
│   │   │   ├── product/      # ProductCard, CatalogBrowser, CatalogToolbar, ProductGallery, ProductVariantSelector, ProductDetailSections, SearchAutocomplete, FilterControlsBody
│   │   │   └── ui/           # Alert, Badge, Breadcrumb, Button, Card, EmptyState, Input, Modal, PasswordInput, PriceDisplay, QuantitySelector, SectionHeader, Select, Skeleton, Textarea
│   │   ├── config/env.js     # Client runtime environment
│   │   ├── context/          # StoreContext (Cart/Wishlist), AuthContext (Session + Auth Sync)
│   │   ├── hooks/            # useAuth, useStore, useCatalogQuery, usePageSeo
│   │   ├── pages/            # Home, ShopAll, Categories, Brands, SearchResults, ProductDetails, Wishlist, Cart, Checkout, AuthPages, AccountPages, AddressesPage, OrdersPage, OrderDetailsPage, InfoPages
│   │   ├── services/         # apiClient, catalogService, cartService, authService, checkoutService
│   │   └── utils/            # cn, formatters, catalogFilters, searchHistory, passwordStrength, razorpayLoader, orderStatus, invoiceDownload
│   └── vercel.json           # SPA routing rewrite rule
├── server/
│   └── src/
│       ├── config/           # env (Zod), db, cloudinary, mailer, razorpay, logger
│       ├── controllers/      # catalog, cart, auth, account, checkout, health
│       ├── middleware/       # auth, csrf, errorHandler, notFound, rateLimiter, requestLogger, validateRequest
│       ├── models/           # Brand, Category, Product, User, Address, Cart, Wishlist, Order, Payment
│       ├── routes/           # index, catalog, cart, auth, account, checkout, health
│       ├── seeds/            # catalog.data.js, seedProducts.js
│       ├── services/         # catalog, cart, auth, account, order, email, health, devMemoryStore
│       └── validators/       # common, catalog, cart, auth, checkout
├── render.yaml               # Render backend deployment blueprint
└── package.json              # Root scripts
```

## 4. Design System

- **Primary background**: `#FFFFFF` (`bg-surface-primary`)
- **Secondary surface**: `#F5F5F5` (`bg-surface-secondary`)
- **Primary accent**: `#EAB308` (`accent-yellow`)
- **Soft yellow**: `#FDE68A` (`accent-yellowSoft`) / `#FFF6C7` (`accent-yellowLight`)
- **Primary text / Footer**: `#171717` (`ink-primary`, `bg-surface-dark`)
- **Secondary text**: `#555555` (`ink-secondary`)
- **Borders**: `#E5E5E5` (`border-line`)
- **Fonts**: `Space Grotesk` (headings), `Inter` (body)

## 5. Key Architectural & Compliance Safeguards

- **Zero Fabricated Product Claims**: Products explicitly display `Verify full label on physical packaging` notices when `isDetailsVerified` is `false`. No fabricated ratings, reviews, macros, or medical claims are displayed.
- **Honest Configuration States**: Unconfigured SMTP (`email.service.js`), unconfigured Razorpay keys (`order.service.js`), and unconfigured shipping/tax rules report accurate status without simulating fake emails, fake payment captures, or invented delivery charges.
- **Development Fallback Parity**: When `NODE_ENV !== 'production'` and no MongoDB instance is running (`readyState !== 1`), services cleanly fall back to built-in seed catalog data (`catalog.data.js`) and `devMemoryStore.js`; in `NODE_ENV === 'production'`, database absence returns HTTP `503`.
