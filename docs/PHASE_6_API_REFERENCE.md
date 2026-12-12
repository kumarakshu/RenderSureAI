# RenderSure AI — Phase 6 API Reference

## Customer Payment Endpoints
| Method & Path | Permission | Description |
|---|---|---|
| `GET /api/billing/mode` | `BILLING_READ` | Safe non-secret Stripe Test Mode / Offline Demo capability state |
| `POST /api/billing/checkout` | `BILLING_CHECKOUT` (`CUSTOMER_OWNER`) | Creates or reuses an active Stripe Test Checkout Session (`{ invoiceId }` strict schema) |
| `GET /api/billing/invoices/[id]/payments` | `BILLING_READ` | Tenant-isolated invoice balance, payment attempts, and mode capability |

## Stripe Webhook Receiver
| Method & Path | Auth | Description |
|---|---|---|
| `POST /api/webhooks/stripe` | `Stripe-Signature` HMAC over raw body | Verifies signature, checks `StripeWebhookEvent.eventId` idempotency, reconciles payments transactionally |

## Admin Payment & Webhook Inspection Endpoints (`ADMIN_BILLING_OPERATIONS`)
| Method & Path | Description |
|---|---|
| `GET /api/admin/payments?status=&mode=` | Filterable payment ledger across `STRIPE_TEST` and `OFFLINE_DEMO` with reconciliation metrics |
| `GET /api/admin/payments/[id]` | Safe single payment detail + linked webhook events |
| `GET /api/admin/payments/reconciliation` | Payment counts by mode/status and webhook processing summary |
| `GET /api/admin/webhooks/stripe` | Safe `StripeWebhookEvent` processing log (secrets and raw payload omitted) |
