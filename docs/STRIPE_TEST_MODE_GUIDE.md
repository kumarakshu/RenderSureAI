# RenderSure AI — Stripe Test Mode Configuration Guide

## Zero-Budget & Safety Policy
- RenderSure AI uses **Stripe TEST MODE (`sk_test_` / `pk_test_`)** and **Offline Demo Mode** only.
- Live Stripe keys (`sk_live_`, `pk_live_`, `rk_live_`) and `STRIPE_MODE=live` are explicitly blocked at runtime (`StripeConfigurationService.assertNoLiveStripeKeys`).
- Installed official Stripe SDK dependency: `stripe` (`^23.3.0` in `package.json`).

## Environment Variables (`.env`)
```env
PAYMENT_MODE="OFFLINE_DEMO"   # Set to STRIPE_TEST when sandbox keys are configured
STRIPE_MODE="test"            # Only "test" is allowed
# STRIPE_SECRET_KEY="sk_test_..."
# NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
# STRIPE_WEBHOOK_SECRET="whsec_..."
```

## Dual-Mode Behavior
1. **STRIPE_TEST_MODE (`READY_TEST_MODE`)**: Enabled only when valid `sk_test_...`, `pk_test_...`, and `whsec_...` exist AND `PAYMENT_MODE !== "OFFLINE_DEMO"`. UI shows `STRIPE TEST MODE — NO REAL MONEY WILL BE CHARGED.` and activates **Pay Now (Test Mode)** on eligible unpaid invoices.
2. **OFFLINE_DEMO_MODE (`OFFLINE_FALLBACK` / `INCOMPLETE`)**: Activated automatically when Stripe credentials are omitted or partial. The application continues running local SQLite billing and admin demo settlements with zero crashes or external API requirements, showing `OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED.` and hiding active Stripe checkout buttons.
