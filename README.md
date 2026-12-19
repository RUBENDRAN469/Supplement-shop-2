<<<<<<< HEAD
# Aurea Nutrition — Premium Supplement E-Commerce Platform

A production-oriented, multi-brand sports nutrition and wellness e-commerce platform built with React, Vite, Tailwind CSS, Framer Motion, Node.js, Express, and MongoDB.

## Core Capabilities

- **Customer Storefront**: Responsive White (`#FFFFFF`) + Yellow (`#EAB308`, `#FDE68A`) + Black (`#171717`) UI with `Space Grotesk` headings and `Inter` body text.
- **Authentic Multi-Brand Catalogue**: `30` products and `62` SKUs across `12` supplement categories and `10` active brands with genuine packaging photography, variant flavour/size mapping, and strict zero-fabrication compliance (`isDetailsVerified` notice on unverified digital labels).
- **Advanced Search & Filtering**: Search across product names, brands, categories, packaging types (`tub`, `pouch`, `jar`, `bottle`, `canister`), flavours, pack sizes, and SKUs with live autocomplete suggestions, persisted local search history, desktop filter sidebar, and Framer Motion mobile filter drawer.
- **Cart & Wishlist**: Server-validated cart pricing and live inventory enforcement, duplicate variant collapsing, Clear Cart confirmation, and persistent guest-to-user synchronization upon login or registration.
- **Secure Authentication & Customer Account**: `bcryptjs` (cost 12) password hashing, short-lived HttpOnly `access_token` + rotated `refresh_token` cookies, double-submit CSRF tokens, `authLimiter` rate limiting, password strength validation, email verification, password reset, saved Indian delivery addresses, and customer order management (search, status filters, timeline, cancellations, return eligibility checks, protected HTML invoices, and Buy Again).
- **Checkout & Payments (Test Mode)**: Multi-step checkout integrated with Razorpay Test Mode (`HMAC-SHA256` verification, raw-body webhook signature verification, order/payment idempotency, and live key protection).

## Documentation Index

- [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md) — Architecture, design system, modules, and limitations
- [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md) — Prerequisites, setup, and local run commands
- [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) — Complete client & server configuration reference
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md) — REST API endpoints, auth requirements, and payloads
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) — MongoDB models, indexes, and validation constraints
- [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) — Vercel (Frontend), Render (Backend), and MongoDB Atlas guide
- [TESTING_REPORT.md](TESTING_REPORT.md) — Verification matrix, dependency audit, and known limitations

## Quick Start (Local Development)

1. Install dependencies:
   ```powershell
   npm.cmd install
   npm.cmd run install:all
   ```
2. Configure environment files:
   - Copy `server/.env.example` to `server/.env`
   - Copy `client/.env.example` to `client/.env`
3. Seed MongoDB (when `MONGODB_URI` is running):
   ```powershell
   npm.cmd --prefix server run seed
   ```
4. Start both servers concurrently:
   ```powershell
   npm.cmd run dev
   ```
5. Build client bundle and run linters:
   ```powershell
   npm.cmd run lint
   npm.cmd run build
   ```
=======
# Supplement-shop-2
>>>>>>> c6da659ded7a02630d210ad108bbbd88146217b9
