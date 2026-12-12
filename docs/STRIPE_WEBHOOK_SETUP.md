# RenderSure AI — Stripe Webhook Setup & Local Testing

## Endpoint
- `POST /api/webhooks/stripe` (`src/app/api/webhooks/stripe/route.ts`)
- Reads **raw text body** (`await req.text()`) prior to any JSON parsing and verifies the `Stripe-Signature` header via `stripe.webhooks.constructEvent(rawBody, signature, STRIPE_WEBHOOK_SECRET)`.
- Rejects missing/invalid signatures (`400 Bad Request`) and logs `STRIPE_WEBHOOK_SIGNATURE_INVALID` without logging secrets.
- Enforces `event.livemode === false` and idempotently stores `StripeWebhookEvent` (`eventId @unique`).

## Supported Events
1. `checkout.session.completed` (`payment_status === "paid"` confirms settlement; `"unpaid"` keeps payment `PENDING`).
2. `checkout.session.async_payment_succeeded` (settles pending async test payment).
3. `checkout.session.async_payment_failed` (marks payment `FAILED`, preserves invoice balance).
4. `checkout.session.expired` (marks payment `EXPIRED`, preserves invoice balance).
5. `payment_intent.payment_failed` (marks payment `FAILED`, preserves invoice balance).

## Optional Local Stripe CLI Testing (Free)
1. Install Stripe CLI locally and log in to your Stripe **Test Mode** sandbox.
2. Forward test events directly to localhost:
   ```powershell
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
3. Copy the printed `whsec_...` signing secret into `STRIPE_WEBHOOK_SECRET` in `.env`.
4. Note: **Stripe CLI is completely optional**. All automated tests verify HMAC webhook signatures offline using `stripe.webhooks.generateTestHeaderString(...)`.
