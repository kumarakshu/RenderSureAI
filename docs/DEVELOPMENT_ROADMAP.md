# RenderSure AI — Phase-Wise Development Roadmap

## 1. Phase Dependency Graph

```mermaid
flowchart LR
    P1["Phase 1: Architecture & Blueprint (Current)"] --> P2["Phase 2: Setup, Design System, UI & Motion"]
    P2 --> P3["Phase 3: Database, Auth & Backend Foundation"]
    P3 --> P4["Phase 4: Pricing, GPU Sim & Scheduling Engine"]
    P4 --> P5["Phase 5: Jobs, SLA & Billing Workflows"]
    P5 --> P6["Phase 6: Stripe Integration & RenderSure Copilot"]
    P6 --> P7["Phase 7: Testing, Demo Center & Final Polish"]
```

---

## 2. Detailed Phase Breakdown (Phases 1–7)

### PHASE 1: Architecture & Design Blueprint *(Current Phase)*
- **Objective**: Establish complete zero-budget technical, visual, database, pricing, scheduling, Stripe, security, and roadmap specifications.
- **Deliverables**: All 13 specification files in `docs/`.
- **Exit Gate**: Consistent canonical naming, ERD, routes, formulas, and acceptance checklist verified.

### PHASE 2: Project Setup, Design System, Premium Frontend & Animations
- **Dependencies**: Phase 1 (`UI_UX_DESIGN_SYSTEM.md`, `MOTION_DESIGN.md`, `ROUTE_MAP.md`).
- **Scope**:
  - Initialize Next.js App Router + TypeScript + Tailwind CSS + shadcn/ui + Lucide + Motion for React (`motion/react`) + Recharts.
  - Implement CSS design tokens (`--bg-canvas`, `--accent-violet`, `--accent-cyan`, `Plus Jakarta Sans`, `JetBrains Mono`).
  - Build `src/components/motion/presets.ts` and `<MotionConfig reducedMotion="user">`.
  - Build flagship Landing Page (`/`) with Hero GPU Infrastructure Visualizer, interactive lane preview, and all 11 below-hero sections + public routes (`/how-it-works`, `/pricing`, `/capacity`, `/sla-protection`, `/about`).
  - Build responsive Customer Dashboard shell (`/dashboard`) and Admin Console shell (`/admin`) with polished UI states (using typed placeholder view models until Phase 3 wires live DB).
- **Exit Gate**: Zero TypeScript/lint errors; 60fps smooth animations; responsive on 375px & 1280px viewports.

### PHASE 3: Database, Authentication & Backend Foundation
- **Dependencies**: Phase 2 + Phase 1 (`DATABASE_DESIGN.md`, `SECURITY_PLAN.md`, `SOFTWARE_ARCHITECTURE.md`).
- **Scope**:
  - Implement `prisma/schema.prisma` (all 26 models) on SQLite with WAL mode enabled in `src/lib/db.ts`.
  - Create comprehensive `prisma/seed.ts` (4 GPU clusters, 32+ GPU nodes, demo studios, SLA policies, historical jobs/invoices, demo scenarios).
  - Implement `AuthService`, `UserService`, `CompanyService`, `AuditLogService`, `NotificationService`, `SystemSettingService`.
  - Build `/login`, `/register`, session cookie middleware, and RBAC guards (`requireAuth`, `requireRole`, strict `companyId` isolation).
- **Exit Gate**: `npx prisma migrate dev` & `npx prisma db seed` succeed cleanly; auth + RBAC isolation verified.

### PHASE 4: Pricing, GPU Simulation & Scheduling Engine *(Complete)*
- **Dependencies**: Phase 3 (`PRICING_ENGINE.md`, `SCHEDULING_ENGINE.md`).
- **Scope**:
  - Implemented `PricingEngine` (deterministic compute estimator, 5-item quote math, 18% margin floor, `STANDARD`/`PRIORITY`/`RUSH` lanes).
  - Implemented `GPUClusterService`, `GPUResourceService`, `GPUCapacityService`, `CapacityReservationService`, `DeadlineGuaranteeService`, and `RenderingSchedulerService`.
  - Implemented `RenderingJobService`, `RenderingQuoteService`, `UsageMeteringService`, and `LocalRenderSimulator` (`IRenderExecutor`).
  - Wired `/dashboard/*` and `/admin/*` rendering, queue, cluster, quote, and usage views to real API routes.
- **Exit Gate**: Verified via 22 passing automated tests, `tsc --noEmit`, `eslint`, `next build --webpack`, and live HTTP verification.

### PHASE 5: Billing, Invoicing, SLA Protection & Admin Operations *(Complete)*
- **Dependencies**: Phase 4 (`BUSINESS_WORKFLOWS.md`, `SECURITY_PLAN.md`).
- **Scope**:
  - Implemented `BillingService`, `BillingCalculationService`, `BillingPeriodService`, `BillingReconciliationService`, `InvoiceService`, and local-only `PaymentService` (`OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED`).
  - Implemented `SLAMonitoringService`, `SLACalculationService`, `SLABreachDetectionService`, `SLAReportingService`, and `CompensationService` (`PENDING_REVIEW` -> `APPROVED`/`REJECTED` -> `APPLIED` as `OFFLINE DEMO CREDIT`).
  - Connected customer (`/dashboard/billing`, `/dashboard/invoices`, `/dashboard/usage`, `/dashboard/sla`, `/dashboard/notifications`) and admin (`/admin/billing`, `/admin/invoices`, `/admin/payments`, `/admin/usage`, `/admin/sla`, `/admin/compensation`, `/admin/customers`) pages with printable HTML invoice views and real DB SLA Recharts analytics.
- **Exit Gate**: Verified via isolated SQLite Phase 3 + Phase 4 + Phase 5 test suites, `tsc --noEmit`, `eslint`, `next build --webpack`, and live HTTP verification.

### PHASE 6: Stripe Test Mode Integration *(Complete)*
- **Dependencies**: Phase 5 (`STRIPE_ARCHITECTURE.md`, `SECURITY_PLAN.md`).
- **Scope**:
  - Installed official `stripe` SDK (`^23.3.0`) and implemented `StripeConfigurationService`, `StripePaymentService`, `StripeCheckoutService`, `StripeWebhookService`, `StripeEventService`, and `PaymentReconciliationService` with strict live-key (`sk_live_`/`pk_live_`) blocking and seamless `OFFLINE_DEMO_MODE` fallback.
  - Added `/api/billing/mode`, `/api/billing/checkout`, `/api/billing/invoices/[id]/payments`, `/api/webhooks/stripe` (raw body HMAC verification), and `/api/admin/payments*` + `/api/admin/webhooks/stripe`.
  - Updated Customer (`/dashboard/invoices`, `/dashboard/billing`) and Admin (`/admin/payments`, `/admin/billing`) UIs with clear Test Mode / Offline Demo notices, Pay Now checkout actions when configured, transaction status modals, and webhook reconciliation logs.
- **Exit Gate**: Verified via 35/35 isolated SQLite automated tests across Phases 3–6, `tsc --noEmit`, `eslint`, `next build --webpack`, and live HTTP checks.

### PHASE 7: Final Product Polish, Quality Assurance & Hackathon Readiness *(Complete)*
- **Dependencies**: Phase 6.
- **Scope**:
  - Completed full project audit (`docs/PHASE_7_AUDIT.md`), implemented default Light Mode (`#F7F8FA`/`#FFFFFF`) + Dark Mode (`#111318`/`#191D25`) + System theme switcher (`ThemeProvider`, `ThemeToggle`, zero hydration mismatch).
  - Replaced remaining static mock data and placeholder buttons with real SQLite services (`AuditLogService` + `/admin/audit-logs`, `DemoControlService` + `/admin/demo-center`, deterministic `CopilotService` + `/dashboard/assistant`, real job usage charts & pending invoices on `/dashboard`).
  - Added safe Windows startup script (`scripts/start-rendersure.ps1`), hackathon pitch & 5-minute demo script (`docs/PHASE_7_DEMO_SCRIPT.md`), and Phase 7 QA reports.
- **Exit Gate**: Verified via 37/37 isolated automated tests (Phases 3–7), `tsc --noEmit`, `eslint`, `next build --webpack`, and live HTTP & responsive QA.

---

## 3. Technical Risks & Mitigations

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **SQLite Write Contention (`SQLITE_BUSY`)** | Simulator ticks colliding with checkout reservations | Enable `PRAGMA journal_mode = WAL` and `busy_timeout = 5000`; keep `$transaction` scopes tight and fast; retry transient lock errors. |
| **Double-Booking Under Concurrent Checkouts** | Violates core scheduling guarantee | Perform overlap count inside atomic `$transaction` immediately before `HELD` insert; auto-re-quote cleanly on conflict. |
| **Stripe Billing Meters Unavailable in Test Account** | Checkout or usage sync throws 404/feature error | Treat Stripe Meter API sync as non-blocking with explicit capability flag (`STRIPE_BILLING_METER_ENABLED`) and graceful `SIMULATED` fallback. |
| **Windows Native Build Failures (e.g., `bcrypt` / `argon2`)** | Blocks local setup on Windows laptops | Use Node.js built-in `crypto.scrypt` exclusively — zero native C++ addons. |
| **Heavy Animations Dropping Frame Rate** | Laggy laptop UX on hero/cluster visualizer | Animate `transform`/`opacity` only, cap canvas particle count (`<= 40`), pause offscreen animations, honor `prefers-reduced-motion`. |

---

## 4. Instructions for Phase 2 Execution

When beginning **Phase 2**, the implementation agent must:
1. Read `docs/UI_UX_DESIGN_SYSTEM.md`, `docs/MOTION_DESIGN.md`, `docs/ROUTE_MAP.md`, and `docs/ZERO_BUDGET_STRATEGY.md` before writing code.
2. Scaffold Next.js App Router (`src/` directory layout matching `docs/SOFTWARE_ARCHITECTURE.md`) with `lucide-react`, `motion`, `recharts`, `zod`, and Tailwind CSS.
3. Implement exact design tokens in `src/app/globals.css` and reusable motion presets in `src/components/motion/presets.ts`.
4. Build the visual frontend shell and Landing Page to production-grade polish using typed mock/demo view-models cleanly separated in `src/lib/mock-data/` so Phase 3 can swap in Prisma services without rewriting UI components.
