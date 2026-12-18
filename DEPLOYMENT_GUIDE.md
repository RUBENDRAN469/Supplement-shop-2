# Production Deployment Guide (Vercel + Render + MongoDB Atlas)

This project is pre-configured for separated frontend hosting on **Vercel**, backend REST API hosting on **Render**, and managed MongoDB on **MongoDB Atlas**.

> **Important Payment Note**: Payment verification explicitly rejects live keys (`rzp_live_*`) and runs strictly in **Razorpay Test Mode** (`rzp_test_*`) until you explicitly authorize switching to live payments.

---

## Step 1: Database Setup (MongoDB Atlas)

1. Create a MongoDB Atlas M0/dedicated cluster and database user with read/write access to your chosen database (e.g. `aurea_supplements`).
2. Allow network access from Render outbound IPs (or `0.0.0.0/0` with strong credentials if dynamic IPs are used).
3. Copy your `MONGODB_URI` connection string (`mongodb+srv://...`).
4. Seed the initial verified supplement catalogue from a local or CI shell connected to Atlas:
   ```powershell
   $env:MONGODB_URI="mongodb+srv://..."
   npm.cmd --prefix server run seed
   ```

---

## Step 2: Backend Deployment (Render)

A blueprint file is included at `render.yaml` (`rootDir: server`, `healthCheckPath: /api/v1/health`).

1. Connect your repository on Render (`Blueprint` or `Web Service` with Root Directory = `server`).
2. Build Command: `npm install` | Start Command: `npm start`.
3. Configure **Environment Variables** in Render (see [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)):
   - `NODE_ENV=production`
   - `MONGODB_URI=<atlas-connection-string>`
   - `JWT_ACCESS_SECRET=<random-32+-char-string>`
   - `JWT_REFRESH_SECRET=<random-32+-char-string>`
   - `COOKIE_SECURE=true`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app` *(comma-separate multiple Vercel origins if needed)*
   - `RAZORPAY_KEY_ID=rzp_test_...`
   - `RAZORPAY_KEY_SECRET=<test-secret>`
   - `RAZORPAY_WEBHOOK_SECRET=<webhook-secret>`
   - Optional SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`)
4. Verify deployment health at `https://<your-render-service>.onrender.com/api/v1/health`.
5. In the Razorpay Dashboard (**Test Mode -> Webhooks**), register `https://<your-render-service>.onrender.com/api/v1/webhooks/razorpay` for events `payment.captured`, `order.paid`, and `payment.failed`.

---

## Step 3: Frontend Deployment (Vercel)

A SPA rewrite configuration is included at `client/vercel.json`.

1. Import the repository into Vercel and set the **Root Directory** to `client`.
2. Framework Preset: **Vite** | Build Command: `npm run build` | Output Directory: `dist`.
3. Set Vercel **Environment Variables**:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1`
   - `VITE_APP_NAME=Aurea Nutrition`
   - `VITE_APP_URL=https://<your-vercel-domain>.vercel.app`
4. Redeploy so Vite bakes `VITE_API_BASE_URL` into the static production bundle, and verify `CLIENT_URL` on Render matches your live Vercel origin exactly so HttpOnly cookies (`SameSite=Lax` / cross-origin considerations) and CORS operate cleanly.

> **Cookie Note for Cross-Site Vercel + Render Domains**: If Vercel (`*.vercel.app`) and Render (`*.onrender.com`) sit on distinct top-level domains, modern browsers block `SameSite=Lax` cookies across XHR requests unless you proxy `/api/v1/*` via a Vercel rewrite to Render (same-site on Vercel domain) OR put the API under a subdomain of your custom domain (`api.yourdomain.com` + `yourdomain.com`). Using a custom domain or Vercel API rewrite is strongly recommended for production cookies.
