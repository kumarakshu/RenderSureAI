# RenderSure AI — Phase 6 Automated & Live HTTP Test Report

## 1. Automated Test Suite (`npm test`)
Executed cleanly against an isolated migrated SQLite database (`file:../data/test-phase6.db`, removed after completion) using `tsx --test --test-concurrency=1`:

- **Total Tests**: 35
- **Passed**: 35
- **Failed**: 0
- **Skipped**: 0

### Phase 6 Test Coverage (`tests/phase6/`)
1. `tests/phase6/stripe-config.test.ts` (5 tests):
   - Absent credentials -> `OFFLINE_DEMO_MODE` (`OFFLINE_FALLBACK`).
   - Explicit `PAYMENT_MODE=OFFLINE_DEMO` override preserves local fallback even with test keys.
   - Valid `sk_test_`, `pk_test_`, `whsec_` accepted cleanly with zero secret leakage in capability payload.
   - Partial credentials report `INCOMPLETE` and fall back without crashing.
   - Live credentials (`sk_live_`, `pk_live_`) and `STRIPE_MODE=live` rejected immediately.
2. `tests/phase6/stripe-checkout.test.ts` (1 test, 6 assertions):
   - Mocked Stripe SDK checkout creation derives `unit_amount` and `currency` strictly from server SQLite `Invoice`.
   - Duplicate checkout request reuses existing `PENDING` session.
   - `CUSTOMER_MEMBER` blocked (`ForbiddenError`); cross-company checkout & payment status blocked (`NotFoundError`).
   - Strict schema rejects client `amountMinor` and `companyId` tampering.
   - `VOID` and `PAID` invoices reject checkout (`ConflictError`).
3. `tests/phase6/stripe-webhook-reconciliation.test.ts` (1 test, 10 scenarios):
   - Invalid HMAC signature rejected (`400`); `livemode: true` event rejected (`400`).
   - Real Stripe SDK `generateTestHeaderString` signed webhook verifies cleanly and processes partial payment (`OPEN` status retained) -> duplicate webhook delivery safely deduplicated (`deduplicated: true`).
   - Failed payment (`payment_intent.payment_failed`) & expired checkout (`checkout.session.expired`) leave invoice balance untouched.
   - Overpayment, currency mismatch, voided invoice webhook, and concurrent final settlement race guard (`1` processed, `1` safely rejected) preserve exact balances.
   - Customer blocked (`ForbiddenError`) from admin payment & webhook APIs.

### Regression Coverage
- **Phase 3 (12 tests)**, **Phase 4 (10 tests)**, and **Phase 5 (6 tests)** — all 28 passed cleanly alongside Phase 6.

## 2. Build, Static Analysis & Live HTTP Verification
- `npx prisma validate` — schema valid.
- `npx prisma migrate dev --name phase6_stripe_test_mode` — applied cleanly.
- `npm run db:seed` (two consecutive runs) — idempotent (`journalMode: wal`, `foreignKeys: 1`, `busyTimeout: 5000`).
- `npm run typecheck` (`tsc --noEmit`) — exit code 0.
- `npm run lint` (`eslint`) — exit code 0 (0 errors, 0 warnings).
- `npm run build` (`next build --webpack`) — exit code 0 across all 49 static/dynamic route entries.
- **Live HTTP Verification (`node next start` on isolated `data/live-http-phase6.db`, removed after check)**:
  - Offline Demo Fallback Server (`:3018`): `GET /api/billing/mode` -> `OFFLINE_DEMO_MODE`; `POST /api/billing/checkout` -> `503` (missing keys), `400` (client `amountMinor` tampering), `403` (`CUSTOMER_MEMBER`); cross-tenant `/api/billing/invoices/[id]/payments` -> `404`; customer on `/api/admin/payments` -> `403`; admin payment endpoints -> `200`.
  - Stripe Test Webhook Server (`:3019` with test env): `GET /api/billing/mode` -> `STRIPE_TEST_MODE`; invalid `Stripe-Signature` -> `400`; signed webhook -> `200`; duplicate replay -> `200` (`deduplicated: true`).
