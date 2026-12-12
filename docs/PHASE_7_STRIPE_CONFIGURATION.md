# RenderSure AI — Phase 7 Stripe Configuration & Honest Status

## Current Configuration Status
| Component | Status | Notes |
|---|---|---|
| Stripe Config & Live-Key Blocker | **VERIFIED** | Rejects `sk_live_`, `pk_live_`, `rk_live_`, `STRIPE_MODE=live` cleanly |
| Offline Demo Mode Fallback | **VERIFIED** | Active automatically when keys absent (`OFFLINE_DEMO_MODE`) |
| Server-Derived Checkout Session API | **VERIFIED (Mocked SDK)** | Rejects client amount tampering, enforces ownership & `CUSTOMER_OWNER` RBAC |
| Webhook HMAC Verification & Idempotency | **VERIFIED (SDK HMAC & Live HTTP)** | Raw body verification (`generateTestHeaderString`), dedupes duplicate `eventId` |
| Partial / Failed / Expired / Overpayment Guards | **VERIFIED** | Integer minor-unit reconciliation inside SQLite transactions |
| External Stripe Hosted Checkout (`checkout.stripe.com`) | **NOT CONFIGURED / NOT VERIFIED** | `.env` uses Offline Demo defaults; external Stripe sandbox keys absent |

## Local Stripe Test Mode Setup (Optional, \$0 Cost)
1. Obtain sandbox keys from your free Stripe Dashboard in **Test Mode** (`sk_test_...`, `pk_test_...`).
2. Add them to local `.env` (never commit `.env`):
   ```env
   PAYMENT_MODE="STRIPE_TEST"
   STRIPE_MODE="test"
   STRIPE_SECRET_KEY="sk_test_..."
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
   STRIPE_WEBHOOK_SECRET="whsec_..."
   ```
3. Run Stripe CLI webhook forwarding locally:
   ```powershell
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
4. Without these keys, RenderSure AI stays in **Offline Demo Mode** with full invoice settlement and simulation capability.
