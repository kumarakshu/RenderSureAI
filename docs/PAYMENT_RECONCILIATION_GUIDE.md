# RenderSure AI — Payment Reconciliation Guide (Phase 6)

## Core Guarantees
1. **Checkout URL Return Never Marks Paid**: Redirecting back to `?checkout=success` displays a verification banner and polls `GET /api/billing/invoices/[id]/payments`. Only a signature-verified webhook (`PaymentReconciliationService`) updates `Invoice.amountPaidMinor` and `Invoice.status`.
2. **Server-Derived Amounts**: `StripeCheckoutService` computes `remainingMinor = totalMinor - amountPaidMinor` strictly from SQLite. Client-tampered amounts, currencies, or `companyId` fields are rejected by strict Zod schemas and server checks.
3. **Integer Minor-Unit Accounting**:
   - `Payment.amountMinor` and `Invoice.amountPaidMinor` use integer minor units (`cents` / `pence`).
   - Partial payments update `amountPaidMinor` while retaining `Invoice.status = "OPEN"`.
   - `Invoice.status` transitions to `"PAID"` (with `paidAt` timestamp) **only** when `amountPaidMinor >= totalMinor`.
4. **Concurrency & Overpayment Guard**:
   - All reconciliations run inside `prisma.$transaction` with SQLite retry protection.
   - Concurrent duplicate settlements or `amount_total > remainingBalance` mark the conflicting `StripeWebhookEvent` as `FAILED`, write an `AuditLog` (`STRIPE_OVERPAYMENT_OR_CONFLICT_BLOCKED`), and never corrupt balances.
   - `VOID`, `CANCELLED`, `DRAFT`, and currency-mismatched invoices reject settlement.
