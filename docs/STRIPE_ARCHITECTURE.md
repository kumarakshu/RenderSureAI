# RenderSure AI — Stripe Architecture & Offline Demo Mode

## 1. Dual-Mode Payment Strategy

RenderSure AI supports two clean, strictly separated payment execution modes behind a unified `IPaymentGateway` interface:

1. **Stripe Test Mode (`STRIPE_TEST`)**: Uses the official `stripe` Node SDK with sandbox test keys (`sk_test_...`, `whsec_...`). Never uses live keys (`sk_live_...` is explicitly rejected at startup as a safety guardrail).
2. **Local Offline Demo Mode (`OFFLINE_DEMO`)**: Activated automatically when Stripe keys are not configured, or when an Admin toggles Offline Demo Mode in `/admin/demo-center` or `/admin/settings`. Simulates Checkout, Webhook delivery, Billing Meters, and Invoices locally with zero network calls.

> **Invariant**: Business logic (`PaymentService`, `InvoiceService`, `CapacityReservationService`) runs identically in both modes. UI banners always indicate clearly whether a transaction is **Stripe Test Mode** or **Offline Demo Simulation**.

---

## 2. Payment & Webhook Reconciliation Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Studio Customer
    participant App as PaymentService
    participant Mode as Gateway Router
    participant Stripe as Stripe Test API
    participant Demo as Offline Demo Checkout
    participant Hook as /api/webhooks/[stripe|demo]
    participant DB as SQLite (Prisma $transaction)

    Customer->>App: Confirm Locked Quote
    App->>DB: Hold CapacityReservation + Create Payment (INITIATED)
    App->>Mode: Check active mode & credentials
    alt STRIPE_TEST Mode
        Mode->>Stripe: checkout.sessions.create (idempotencyKey)
        Stripe-->>Customer: Redirect to checkout.stripe.com
        Stripe->>Hook: POST /api/webhooks/stripe (Stripe-Signature)
    else OFFLINE_DEMO Mode
        Mode-->>Customer: Redirect to /dashboard/billing/demo-checkout/[sessionId]
        Customer->>Demo: Click "Simulate Successful Payment" (or "Simulate Failure")
        Demo->>Hook: POST /api/webhooks/demo (X-RenderSure-Demo-Sig)
    end
    Hook->>Hook: Verify cryptographic signature
    Hook->>DB: Check StripeWebhookEvent.eventId uniqueness
    Hook->>DB: Atomic update: Payment=SUCCEEDED, Reservation=CONFIRMED, Job=SCHEDULED, Invoice=PAID/OPEN
```

---

## 3. Stripe Integration Components (Test Mode)

### 3.1 Customer Mapping (`StripeCustomer`)
- On company registration (or first checkout), `StripeService.ensureCustomer(company)` checks `StripeCustomer` table.
- In `STRIPE_TEST`: calls `stripe.customers.create({ name, email, metadata: { companyId } })` using idempotency key `cust_<companyId>`.
- In `OFFLINE_DEMO`: creates `demo_cus_<companyId>` locally.

### 3.2 Checkout Sessions
- `stripe.checkout.sessions.create()` runs in `mode: "payment"` for the upfront locked quote (`totalMinor`, `currency`) with `client_reference_id: jobId` and `metadata: { companyId, quoteId, jobId, paymentId }`.
- Uses deterministic `idempotencyKey: "chk_" + quoteId + "_" + attemptNumber`.
- Sets `expires_at` aligned with the `CapacityReservation` hold window (minimum Stripe allows is 30 min; local hold validates against `quote.expiresAt`).

### 3.3 Verified Webhooks (`/api/webhooks/stripe`)
- Reads **raw request body** (`await req.text()`) — never parsed JSON — before calling `stripe.webhooks.constructEvent(rawBody, signature, STRIPE_WEBHOOK_SECRET)`.
- Rejects missing or invalid signatures with `400 Bad Request` and writes a security `AuditLog`.
- Persists `StripeWebhookEvent` (`eventId @unique`) before processing; if `eventId` already exists with `PROCESSED`, returns `200 OK` immediately (strict idempotency).
- Handled events:
  - `checkout.session.completed` -> confirms payment, reserves capacity, schedules job, opens SLA monitor.
  - `checkout.session.expired` / `payment_intent.payment_failed` -> releases `HELD` capacity reservation, notifies customer.
  - `invoice.paid` / `invoice.payment_failed` -> reconciles metered/post-render invoices.
  - `charge.refunded` -> syncs refund status onto `Payment` & `Compensation`.

### 3.4 Billing Meters & Usage-Based Prices (Graceful Capability Detection)
- RenderSure AI tracks granular compute via `RenderingUsage` and emits `UsageMeterEvent` records (`meterName: "gpu_compute_minutes"`, `quantity: billableMinutes`, `idempotencyKey`).
- **Capability Guardrail**: Not every Stripe Test account has Billing Meters v2 (`stripe.billing.meterEvents.create`) pre-configured with a matching `event_name` and metered price.
  - At dispatch time, `StripeService.recordMeterEvent()` checks `STRIPE_BILLING_METER_ENABLED === "true"` and `STRIPE_METER_EVENT_NAME`.
  - If enabled: dispatches `stripe.billing.meterEvents.create({ event_name, payload: { stripe_customer_id, value }, identifier: idempotencyKey })`.
  - If disabled or if Stripe returns a configuration error (`resource_missing` / feature unavailable): safely records `UsageMeterEvent.syncStatus = "SIMULATED"` (with diagnostic message) so rendering and local invoicing **never break**.

### 3.5 Invoice Creation & Post-Render Reconciliation
- Every paid job creates a structured `Invoice` + `InvoiceLineItem` ledger in SQLite.
- Upon job completion, `InvoiceService.reconcileJobInvoice(jobId)`:
  1. Compares `quotedMinor` against summed `RenderingUsage.computedCostMinor`.
  2. If actual compute used is lower than reserved beyond tolerance, appends a transparent negative `USAGE_ADJUSTMENT` line item (`adjustmentMinor < 0`).
  3. If an approved SLA `Compensation` exists, appends `SLA_CREDIT` (`slaCreditMinor`).
  4. Optionally creates a Stripe Test Invoice item/credit note if `STRIPE_TEST` invoicing is active, or settles cleanly in local ledger.

---

## 4. Offline Demo Mode Specification

Designed so evaluators can test 100% of billing, webhook, retry, and refund flows with zero internet or Stripe credentials:

1. **Interactive Demo Checkout Page (`/dashboard/billing/demo-checkout/[sessionId]`)**:
   - Displays quote summary, line items, guaranteed ETA, and explicit **"OFFLINE DEMO MODE — NO REAL MONEY CHARGED"** banner.
   - Provides three deterministic test triggers:
     - **Simulate Payment Success** -> dispatches local HMAC-signed `checkout.session.completed` event to `/api/webhooks/demo`.
     - **Simulate Card Declined** -> dispatches `payment_intent.payment_failed` event, releasing capacity hold cleanly.
     - **Simulate Checkout Timeout** -> expires hold and tests slot release.
2. **Idempotency Replay Tester (Admin Demo Center)**:
   - Allows admins/judges to click **"Replay Duplicate Webhook"** to prove `StripeWebhookEvent.eventId` deduplication prevents double-scheduling or double-charging.

---

## 5. Safety & Credential Rules (Verified Phase 6 Implementation)
- Installed official `stripe` Node SDK (`^23.3.0`) in server-only modules (`src/lib/stripe.ts`, `src/services/stripe/*`).
- Never store Stripe keys in SQLite or client bundles (`NEXT_PUBLIC_STRIPE_SECRET_KEY` is forbidden).
- Startup and configuration guard (`StripeConfigurationService.assertNoLiveStripeKeys`) rejects `sk_live_`, `rk_live_`, `whsec_live_`, `pk_live_`, and `STRIPE_MODE=live`.
- `StripeConfigurationService.getSafeCapabilityStatus` cleanly activates `OFFLINE_DEMO_MODE` whenever Stripe Test credentials are missing or incomplete, without crashing or disabling Offline Demo billing.
