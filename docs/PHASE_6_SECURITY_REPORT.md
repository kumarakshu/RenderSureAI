# RenderSure AI — Phase 6 Security Verification Report

## Implemented Safeguards
1. **Zero Live Credentials (`assertNoLiveStripeKeys`)**: Rejects `sk_live_`, `rk_live_`, `whsec_live_`, `pk_live_`, and `STRIPE_MODE=live`.
2. **Server-Only Secrets**: `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are read strictly in server-side modules (`src/services/stripe/stripe-config.service.ts`). UI responses return non-secret capability flags only (`stripeCheckoutEnabled`, `configurationState`, `missingFields`).
3. **Raw Body Webhook HMAC Verification**: `/api/webhooks/stripe` passes unparsed `await req.text()` directly to `stripe.webhooks.constructEvent(rawBody, signature, secret)` and rejects invalid/missing signatures with HTTP `400` and security `AuditLog` entries.
4. **No Sensitive Card Storage**: SQLite stores only session IDs, payment intent IDs, status strings, and minor-unit amounts; no card numbers, CVC, or secret keys are stored or logged.
5. **Tenant & RBAC Enforcement**:
   - Only `CUSTOMER_OWNER` (`BILLING_CHECKOUT`) can create checkout sessions (`CUSTOMER_MEMBER` receives `403`).
   - Company A cannot create checkout for or query payment history of Company B's invoice (`404 NotFoundError`).
   - Customers are blocked from `/api/admin/payments*` and `/api/admin/webhooks/stripe` (`403 Forbidden`).
   - Strict Zod `.strict()` schema rejects browser-supplied `amountMinor`, `companyId`, or `currency` tampering.
