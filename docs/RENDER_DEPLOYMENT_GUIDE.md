# RenderSure AI — Render Production Deployment Guide

This guide describes how to deploy **RenderSure AI** as a full **Next.js Node.js Web Service** backed by **Render Managed PostgreSQL** — with zero automatic external actions and strict Test Mode / Offline Demo billing boundaries.

---

## 1. Prerequisites

1. Source code pushed by **you** to your Git repository (never commit `.env` or `data/*.db`).
2. Render account (`render.com`).
3. Optional: Stripe Sandbox Test keys (`sk_test_...`, `pk_test_...`, `whsec_...`) if using `PAYMENT_MODE="STRIPE_TEST"`. Leave omitted to run in `PAYMENT_MODE="OFFLINE_DEMO"`.

---

## 2. Exact Render Service Settings

You can either deploy using the repository Blueprint (`render.yaml`) or configure a Web Service + PostgreSQL database manually in the Render Dashboard:

| Setting | Value |
| :--- | :--- |
| **Service Type** | Web Service (Node.js) |
| **Database** | Render Managed PostgreSQL (`rendersure-postgres`) |
| **Root Directory** | `.` (repo root) |
| **Build Command** | `npm ci --include=dev && npm run build:render` |
| **Start Command** | `npm run start:render` |
| **Health Check Path** | `/api/health` |

### What `build:render` and `start:render` Do
- `build:render` runs `prisma generate --schema=prisma/postgres/schema.prisma && next build --webpack` (matching the webpack production build already verified for Next.js 16 + Prisma; `--include=dev` ensures `prisma`, `typescript`, and `tailwindcss` install even when `NODE_ENV=production`).
- `start:render` runs `prisma migrate deploy --schema=prisma/postgres/schema.prisma && next start -H 0.0.0.0`, applying pending PostgreSQL migrations from `prisma/postgres/migrations/` safely and binding to `0.0.0.0` on Render's injected `$PORT`.
- `GET /api/health` runs a `SELECT 1` database check and returns safe `StripeConfigurationService` status without exposing secrets (`200 OK` when connected, `503` if database is unreachable).

---

## 3. Required & Optional Environment Variables

Reference `.env.production.example` (never paste real secrets into committed files):

| Variable | Required | Value / Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | Yes | `production` |
| `DATABASE_URL` | Yes | Internal connection string from Render PostgreSQL |
| `APP_URL` | Yes | Public service URL, e.g. `https://rendersure-ai.onrender.com` |
| `SESSION_SECRET` | Yes | Auto-generated 32+ byte secret (`generateValue: true` in `render.yaml`) |
| `LOCAL_DEMO_SECRET` | Yes | Auto-generated 32+ byte secret (`generateValue: true` in `render.yaml`) |
| `PAYMENT_MODE` | Yes | `OFFLINE_DEMO` (default, zero Stripe keys needed) or `STRIPE_TEST` |
| `STRIPE_MODE` | Yes | Must stay `test` (runtime rejects `live` / `production`) |
| `STRIPE_SECRET_KEY` | Optional | Only for `STRIPE_TEST`; must start with `sk_test_` or `rk_test_` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Optional | Only for `STRIPE_TEST`; must start with `pk_test_` (rebuild required if changed) |
| `STRIPE_WEBHOOK_SECRET` | Optional | Webhook signing secret (`whsec_...`) from Stripe Dashboard |

> **Security Guardrails**:
> - Live keys (`sk_live_`, `pk_live_`, `rk_live_`, `whsec_live_`) and `STRIPE_MODE=live` are rejected at runtime.
> - Session cookies (`rendersure_session`) automatically enforce `HttpOnly`, `SameSite=Lax`, and `Secure` in `production` (`NODE_ENV=production`).
> - `next.config.ts` sets `Strict-Transport-Security` in production alongside `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.

---

## 4. Stripe Test Mode Webhook Setup (Optional)

If enabling `PAYMENT_MODE="STRIPE_TEST"` after deployment:

1. In Stripe Dashboard (**Test Mode** -> Developers -> Webhooks), add endpoint:
   `https://<your-render-service>.onrender.com/api/webhooks/stripe`
2. Subscribe to Checkout events:
   - `checkout.session.completed`
   - `checkout.session.expired`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `payment_intent.payment_failed`
3. Copy the endpoint signing secret (`whsec_...`) into Render Environment Variables as `STRIPE_WEBHOOK_SECRET`.
4. Ensure `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY` (`pk_test_...`, `sk_test_...`) are set, then trigger a Render manual deploy/rebuild so `NEXT_PUBLIC_*` build config stays synchronized.

---

## 5. Manual Post-Deploy Checklist

1. Verify Render build and deploy logs show `prisma migrate deploy --schema=prisma/postgres/schema.prisma` succeeding.
2. Open `https://<your-render-service>.onrender.com/api/health` and confirm HTTP `200` with `"status": "ok"`, `"database": "connected"`, `"dialect": "postgresql"`.
3. Optionally seed demo accounts once via Render Shell (`npm run db:seed`) or register a fresh studio account via `/register`.
4. Confirm login/logout persists across refreshes (`HttpOnly` secure cookie over HTTPS).
5. Create a test rendering request (`/dashboard/jobs/new`), check Deadline Guarantee Engine feasibility, generate an invoice, and verify payment mode banner (`OFFLINE DEMO MODE` or `STRIPE TEST MODE`).
