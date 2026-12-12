# RenderSure AI — Billing Engine Guide (Phase 5)

## Overview
Phase 5 converts simulated GPU rendering usage (`RenderingUsage` records created in Phase 4) into tenant-scoped invoices, offline demo settlements, and SLA adjustments using local SQLite transactions.

## Core Principles
1. **Zero-Budget Offline Demo Mode**: All financial records operate locally in SQLite and display `OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED`. No Stripe SDK checkout or real payment processing runs in Phase 5.
2. **Integer Minor Currency Units**: Every calculation uses integer minor units (`totalMinor`, `subtotalMinor`, `taxMinor`, `amountPaidMinor`, `creditAppliedMinor`, `computedCostMinor`). Floating-point currency persistence is forbidden.
3. **Immutable Pricing & Invoice Snapshots**: `BillingCalculationService.calculateFromUsages` reads recorded `RenderingUsage` rows (`unitRateMinor`, `billableMinutes`, `computedCostMinor`) linked to accepted quotes. Updating admin pricing rules later never alters past invoices.
4. **Strict Multi-Tenant Isolation**: Every summary query derives `companyId` from `requireTenantCompanyId(actor)`. Client-supplied `companyId` or invoice totals are rejected/ignored.

## Services
- `BillingPeriodService` (`src/services/billing/billing-period.service.ts`): Resolves `YYYY-MM` UTC billing windows safely (`start <= recordedAt < end`).
- `BillingCalculationService` (`src/services/billing/billing-calculation.service.ts`): Computes subtotal, zero local demo tax, total, and line items from unbilled `RenderingUsage` rows.
- `BillingReconciliationService` (`src/services/billing/billing-reconciliation.service.ts`): Atomically locks unbilled usage (`invoiceId IS NULL`) inside a single `prisma.$transaction` with SQLite retry support.
- `BillingService` (`src/services/billing/billing.service.ts`): Refreshes overdue invoices (`OPEN` past `dueAt` -> `OVERDUE`) and aggregates customer & admin billing rollups.
