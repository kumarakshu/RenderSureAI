# RenderSure AI — Usage Reconciliation & Phase 5 API Reference

## Atomic Usage-to-Invoice Reconciliation
`BillingReconciliationService.reconcileCompanyUsage` prevents double-billing under concurrent requests using:
1. Interactive SQLite transaction (`prisma.$transaction`) with retry wrapper.
2. Conditional update `tx.renderingUsage.updateMany({ where: { id: { in: usageIds }, invoiceId: null }, data: { invoiceId: createdInvoice.id } })`.
3. Strict count verification (`locked.count !== usageIds.length` throws `ConflictError` and rolls back the entire transaction).

## Customer Endpoints (`BILLING_READ`, tenant-isolated)
| Method & Path | Description |
|---|---|
| `GET /api/billing/summary?period=YYYY-MM` | Studio billing summary, unbilled total, recent invoices/payments |
| `GET /api/billing/invoices` | List issued company invoices (`DRAFT` excluded) |
| `GET /api/billing/invoices/[id]` | Single tenant invoice detail with line items |
| `GET /api/billing/payments` | Company offline demo settlement history |
| `GET /api/billing/usage` | Metered simulated GPU usage summary |
| `GET /api/billing/sla` | Company SLA cases & compliance report |
| `GET /api/billing/compensation` | Company SLA demo credit ledger |

## Admin Operations Endpoints (`ADMIN_BILLING_OPERATIONS` / `SLA_REVIEW` / `COMPENSATION_APPROVE`)
| Method & Path | Permission | Description |
|---|---|---|
| `GET /api/admin/billing/summary` | `ADMIN_BILLING_OPERATIONS` | Global billing & studio metrics |
| `POST /api/admin/billing/reconcile` | `ADMIN_BILLING_OPERATIONS` | Atomically reconcile unbilled usage into an invoice |
| `GET /api/admin/invoices` | `ADMIN_BILLING_OPERATIONS` | List all invoices |
| `POST /api/admin/invoices` | `ADMIN_BILLING_OPERATIONS` | Create invoice from unbilled usage |
| `GET /api/admin/invoices/[id]` | `ADMIN_BILLING_OPERATIONS` | Full invoice detail |
| `POST /api/admin/invoices/[id]/issue` | `ADMIN_BILLING_OPERATIONS` | Issue `DRAFT` invoice (`OPEN`) |
| `POST /api/admin/invoices/[id]/void` | `ADMIN_BILLING_OPERATIONS` | Void unpaid invoice with audit reason |
| `POST /api/admin/invoices/[id]/settle` | `ADMIN_BILLING_OPERATIONS` | Record offline demo settlement |
| `GET /api/admin/payments` | `ADMIN_BILLING_OPERATIONS` | Global offline demo payment ledger |
| `GET /api/admin/usage/reconciliation` | `ADMIN_BILLING_OPERATIONS` | Unbilled usage rollup per customer |
| `GET /api/admin/sla/summary` | `SLA_REVIEW` | Global SLA analytics report |
| `GET /api/admin/sla/cases` | `SLA_REVIEW` | List all SLA cases |
| `POST /api/admin/sla/evaluate` | `SLA_REVIEW` | Run deterministic SLA sweep (`jobId` or all eligible) |
| `GET /api/admin/sla/cases/[id]` | `SLA_REVIEW` | Inspect single SLA case |
| `GET /api/admin/compensation` | `SLA_REVIEW` | List compensation review queue |
| `POST /api/admin/compensation/[id]/approve` | `COMPENSATION_APPROVE` | Approve `PENDING_REVIEW` credit |
| `POST /api/admin/compensation/[id]/reject` | `COMPENSATION_APPROVE` | Reject `PENDING_REVIEW` credit with reason |
| `POST /api/admin/compensation/[id]/apply` | `COMPENSATION_APPROVE` | Apply `APPROVED` credit to linked invoice |
