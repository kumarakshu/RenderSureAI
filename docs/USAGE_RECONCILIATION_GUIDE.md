# RenderSure AI — Usage Reconciliation Guide (Phase 5)

## Purpose
`BillingReconciliationService` converts unbilled local GPU usage rows (`RenderingUsage` where `invoiceId IS NULL`) into immutable `Invoice` + `InvoiceLineItem` records inside a single SQLite transaction.

## Transaction & Race-Condition Safety
1. Reads candidate `RenderingUsage` rows for `companyId` (optionally bounded to a `YYYY-MM` UTC billing window via `BillingPeriodService.resolvePeriod`).
2. Computes integer minor totals deterministically via `BillingCalculationService.calculateFromUsages`.
3. Inside `prisma.$transaction`, creates the `Invoice` + `InvoiceLineItem` rows and runs:
   `tx.renderingUsage.updateMany({ where: { id: { in: usageIds }, invoiceId: null }, data: { invoiceId: invoice.id } })`.
4. Asserts `locked.count === usageIds.length`; any concurrent request that already claimed a row triggers a `ConflictError` rollback so zero usage batches can ever be billed twice.
5. Emits `AuditLog` (`BILLING_USAGE_RECONCILED`) and optional `NotificationService` invoice alerts inside the same transaction.
