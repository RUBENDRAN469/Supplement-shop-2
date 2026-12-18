# Environment Variables Reference

All runtime environment variables are validated at startup via Zod in `server/src/config/env.js` and exposed selectively via `client/src/config/env.js`. **Never commit `.env` files containing real secrets.**

## Backend (`server/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Recommended | `development` | `development`, `test`, or `production` |
| `PORT` | Optional | `5000` | Express server HTTP port |
| `CLIENT_URL` | Required | `http://localhost:5173` | Allowed frontend origin(s) for CORS (supports comma-separated list for Vercel domains) |
| `API_PREFIX` | Optional | `/api/v1` | REST API base route prefix |
| `MONGODB_URI` | **Required in prod** | `""` in dev | MongoDB Atlas / local connection string |
| `JWT_ACCESS_SECRET` | **Required in prod** | Dev fallback string | Min 32-char secret for 15m access JWT signing |
| `JWT_REFRESH_SECRET` | **Required in prod** | Dev fallback string | Min 32-char secret for 7d refresh JWT signing |
| `JWT_ACCESS_EXPIRES_IN` | Optional | `15m` | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | Optional | `7d` | Refresh token TTL |
| `COOKIE_SECURE` | Optional | `true` in prod, `false` in dev | Sets `Secure` attribute on auth & CSRF cookies (`true` required over HTTPS) |
| `CLOUDINARY_CLOUD_NAME` | Optional | `""` | Cloudinary cloud name for image media storage |
| `CLOUDINARY_API_KEY` | Optional | `""` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | `""` | Cloudinary API secret |
| `RAZORPAY_KEY_ID` | Optional (for Checkout capture) | `""` | **Must be `rzp_test_...`** during test mode (`rzp_live_` is blocked) |
| `RAZORPAY_KEY_SECRET` | Optional (for Checkout capture) | `""` | Razorpay test secret key (server-side only; never sent to browser) |
| `RAZORPAY_WEBHOOK_SECRET` | Optional (for webhooks) | `""` | Webhook HMAC-SHA256 verification secret |
| `SMTP_HOST` | Optional (for email) | `""` | SMTP server hostname for verification, password reset & order confirmation emails |
| `SMTP_PORT` | Optional | `587` | SMTP server port |
| `SMTP_SECURE` | Optional | `false` | Set `"true"` for TLS port 465 |
| `SMTP_USER` | Optional (for email) | `""` | SMTP username |
| `SMTP_PASS` | Optional (for email) | `""` | SMTP password / app password |
| `EMAIL_FROM` | Optional | `Aurea Nutrition <noreply@example.com>` | Sender display header for outgoing emails |

## Frontend (`client/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | **Required in prod** | `/api/v1` | Full backend API URL in separated deployments (e.g. `https://aurea-nutrition-api.onrender.com/api/v1`) |
| `VITE_APP_NAME` | Optional | `Aurea Nutrition` | Storefront display name |
| `VITE_APP_URL` | Optional | `window.location.origin` | Canonical public URL of the frontend deployment |
