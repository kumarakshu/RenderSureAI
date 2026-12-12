# RenderSure AI — Invoice Management Guide (Phase 5)

## Invoice Lifecycle States
- `DRAFT`: Created during usage reconciliation (`issueImmediately: false`). Visible only to admins until issued.
- `OPEN`: Issued to the customer (`POST /api/admin/invoices/[id]/issue`). Immutable line items and totals.
- `OVERDUE`: Automatically flagged when `status = OPEN` and `dueAt < now()`. Triggers `WARNING` billing notification.
- `PAID`: Settled in full via offline demo payments and/or applied SLA demo credits (`amountPaidMinor + creditAppliedMinor >= totalMinor`).
- `CREDITED`: Fully covered by an applied `OFFLINE DEMO CREDIT`.
- `VOID`: Cancelled by an authorized operator (`POST /api/admin/invoices/[id]/void`) with mandatory audit reason before full settlement.

## Printable HTML Invoice View
- Implemented in `src/components/billing/PrintableInvoiceModal.tsx`.
- Accessible from `/dashboard/invoices`, `/dashboard/billing`, and `/admin/invoices`.
- Displays RenderSure AI header, invoice number, company details, issue/due dates, billing period, line items, subtotal, 0% local demo tax, SLA demo credits, offline demo payments, remaining balance, currency code, and `OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED` banner.
- Uses native browser print (`window.print()`) with zero external PDF dependencies.
