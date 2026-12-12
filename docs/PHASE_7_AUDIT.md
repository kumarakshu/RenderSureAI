# RenderSure AI — Phase 7 Complete Project Audit

## 1. Existing Architecture & Inventory
- **Framework**: Next.js 16.5.1 App Router, React 19, TypeScript, Tailwind CSS v4, `motion/react`, Lucide React, Recharts, Zod.
- **Database**: SQLite (`WAL` mode + `foreign_keys = ON` + `busy_timeout = 5000`) via Prisma ORM v6.19.3 across 26 normalized models and 4 forward-only migrations (`init`, `phase4_rendering_engine`, `phase5_billing_sla_ops`, `phase6_stripe_test_mode`).
- **Authentication & RBAC**: `crypto.scrypt` password hashing, SHA-256 `HttpOnly` session cookies, 4-role RBAC (`CUSTOMER_OWNER`, `CUSTOMER_MEMBER`, `ADMIN_OPERATOR`, `SUPER_ADMIN`), and strict `companyId` server-derived tenant isolation.
- **Domain Engines**:
  - Phase 4: Deterministic `PricingEngine` (18% margin floor, `STANDARD`/`PRIORITY`/`RUSH`), `DeadlineGuaranteeService` (`FEASIBLE`/`AT_RISK`/`INFEASIBLE`), `RenderingSchedulerService` (atomic `$transaction` reservation), `LocalRenderSimulator` (`IRenderExecutor`), `UsageMeteringService`.
  - Phase 5: `BillingService`, `BillingReconciliationService`, `InvoiceService`, `PaymentService` (`OFFLINE_DEMO`), `SLAMonitoringService`, `SLAReportingService`, `CompensationService` (`OFFLINE DEMO CREDIT`).
  - Phase 6: Official `stripe` SDK (`^23.3.0`), `StripeConfigurationService` (rejects live keys, falls back cleanly to `OFFLINE_DEMO_MODE`), `StripeCheckoutService`, `StripeWebhookService` (raw body HMAC verification + `StripeWebhookEvent` idempotency), `PaymentReconciliationService`.

## 2. Audit Findings: Incomplete, Static, or UX Gaps
1. **Dark-Only Hardcoded Theme (`globals.css`, `layout.tsx`, UI components)**:
   - `:root` only defines dark tokens (`#060913`) and `<html className="dark">` forces dark mode everywhere.
   - Dozens of pages use hardcoded `text-white`, `text-cyan-300`, `text-emerald-300`, `text-amber-200`, `bg-white/5`, and hardcoded `#141C32` Recharts tooltips, which become unreadable or jarring if switched to Light Mode (`#F7F8FA` / `#FFFFFF`).
   - No `Light / Dark / System` theme switcher exists in navigation/settings.
2. **Static Demo Leftovers Inside Authenticated Pages**:
   - `/admin/audit-logs` (`src/app/admin/audit-logs/page.tsx`) reads static `DEMO_AUDIT_LOGS` from `src/lib/demo/mock-data.ts` instead of querying real SQLite `AuditLog` records via an authenticated admin API.
   - `/admin/demo-center` (`src/app/admin/demo-center/page.tsx`) displays a placeholder toast (`"Full database mutation connects via DemoControlService in Phase 7."`) instead of executing real SQLite scenario mutations.
   - `/dashboard` (`src/app/dashboard/page.tsx`) renders static `DEMO_USAGE_TIMESERIES` via `<UsageAreaChart>` instead of live database job/usage metrics, and omits quick links to pending invoices/usage.
   - `/dashboard/assistant` (`src/app/dashboard/assistant/page.tsx`) renders static `<CopilotPreviewWidget>` instead of a grounded rule-based assistant inspecting the signed-in studio's real SQLite jobs, quotes, invoices, usage, and SLA status.
   - `/admin/gpu-clusters` aliases `/admin/clusters`, `/admin/overview` aliases `/admin/page.tsx`, while `/admin/pricing`, `/admin/jobs`, `/dashboard/jobs/[id]` need functional verification of all buttons and contrast in Light/Dark modes.
3. **Marketing & Landing Page Polish**:
   - Landing page and marketing pages use dark-first surface assumptions (`bg-[#060913]` gradients, glowing effects, `text-white` without theme-aware contrast) and need clean, minimal enterprise SaaS polish with crisp Light-first surfaces and honest "Simulated" labelling.
4. **Stripe Test Mode Status**:
   - **IMPLEMENTED & UNIT/HTTP VERIFIED (Mocked SDK + SDK HMAC)**: `StripeConfigurationService`, `StripeCheckoutService`, `StripeWebhookService`, `PaymentReconciliationService`, `StripeEventService`, `/api/billing/mode`, `/api/billing/checkout`, `/api/billing/invoices/[id]/payments`, `/api/webhooks/stripe`, `/api/admin/payments*`, `/api/admin/webhooks/stripe`.
   - **NOT CONFIGURED / EXTERNAL CHECKOUT NOT VERIFIED**: No live/sandbox Stripe credentials (`sk_test_...`, `pk_test_...`, `whsec_...`) are present in `.env`; therefore `OFFLINE_DEMO_MODE` is active by default and external `checkout.stripe.com` browser redirection has not been executed against Stripe servers.
5. **Security Review**:
   - Auth, RBAC, tenant isolation, strict Zod `.strict()` checkout validation, live-key blocking (`sk_live_`/`pk_live_`), and raw-body HMAC webhook checks all passed automated tests (35/35).
   - Need to ensure any newly added `/api/admin/audit-logs`, `/api/admin/demo-center`, and `/api/assistant` endpoints enforce strict server-side RBAC, Zod validation, and `companyId` tenant scoping without ever letting AI mutate financial/scheduling state.
6. **Onboarding & Fresh-Run Script**:
   - Missing `scripts/start-rendersure.ps1` startup helper checking Node/npm, `.env`, dependencies, Prisma generation/migrations/seed safely without deleting existing data.

## 3. Prioritized Phase 7 Plan
1. **Minimal SaaS Design System & Theme Switcher**: Implement exact Light (`#F7F8FA` / `#FFFFFF` / `#172033` / `#6D5CE8` / `#0EA5B7`) default tokens and Dark (`#111318` / `#191D25` / `#F1F3F7` / `#9A8AFF` / `#48C8D8`) tokens, `ThemeProvider` (`light` | `dark` | `system`, hydration-safe head script, default `light`), accessible theme toggle in both `MarketingNavbar` and `WorkspaceShell`, and clean theme-safe styling across components/pages.
2. **Replace All Remaining Static/Fake UI Controls**:
   - Build `AuditLogService.listRecentForAdmin` + `GET /api/admin/audit-logs` and connect `/admin/audit-logs`.
   - Build `DemoControlService` + `POST /api/admin/demo-center` (`PEAK_SURGE_TEST`, `GPU_FAILURE_RECOVERY`, `SLA_BREACH_CREDIT`, `RESET_DEMO_STATE`) and connect `/admin/demo-center`.
   - Build deterministic `CopilotService` + `POST /api/assistant` reading real tenant SQLite records and wire `/dashboard/assistant`.
   - Upgrade `/dashboard` chart (`RealUsageComparisonChart`) and pending invoice visibility from live SQLite records.
3. **Polish Marketing Landing Page, Customer Dashboard & Admin Console**: Minimal SaaS clarity, restrained motion, honest "Simulated GPU / Local Simulator" labels, responsive layout verification (`1440px`, `1280px`, `768px`, `390px`, `360px`).
4. **Startup Script & Verification**: Create `scripts/start-rendersure.ps1`, add Phase 7 tests (`demo-control`, `copilot`, `audit-logs`), run complete verification suite (`prisma validate`, seed idempotency, `npm test`, `typecheck`, `lint`, `build`, browser inspection across Light & Dark modes & viewports), and publish all 8 Phase 7 docs + hackathon pitch & demo script.
