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

### PHASE 4: Pricing, GPU Simulation & Scheduling Engine
- **Dependencies**: Phase 3 (`PRICING_ENGINE.md`, `SCHEDULING_ENGINE.md`).
- **Scope**:
  - Implement `PricingService` (deterministic compute estimator, 5-item quote math, 18% margin floor, `STANDARD`/`PRIORITY`/`RUSH` lanes).
  - Implement `GPUInfrastructureService`, `CapacityReservationService` (atomic overlap-free `$transaction`), and `SchedulingService` (**Deadline Guarantee Engine**).
  - Implement `LocalRenderSimulator` worker (`IRenderExecutor` contract + frame progress ticks + pause/resume/retry + resource release).
  - Wire `/capacity`, `/pricing` estimator, `/admin/gpu-clusters`, `/admin/infrastructure`, and `/admin/queue` to real DB state.
- **Exit Gate**: Unit tests verify pricing determinism & infeasible deadline rejection; integration test confirms zero double-booking under concurrent reservations.

### PHASE 5: Job Management, SLA & Billing Workflows
- **Dependencies**: Phase 4 (`BUSINESS_WORKFLOWS.md`).
- **Scope**:
  - Build `/dashboard/jobs/new` wizard (local asset upload validation, live feasibility check, locked quote preview).
  - Build `/dashboard/jobs/[id]` live telemetry, frame progress stream/polling, pause/resume/cancel controls, `JobEvent` timeline.
  - Implement `UsageMeteringService`, `InvoiceService` (post-render usage reconciliation), `SLAService` (breach detection), and `CompensationService` (verified credit approval flow).
  - Wire `/dashboard/quotes`, `/dashboard/usage`, `/dashboard/invoices`, `/dashboard/sla`, `/admin/sla`, `/admin/invoices`, `/admin/audit-logs`.
- **Exit Gate**: Full job lifecycle (Create -> Quote -> Reserve -> Simulate -> Meter -> Reconcile Invoice -> SLA Check) works end-to-end.

### PHASE 6: Stripe Integration & RenderSure Copilot
- **Dependencies**: Phase 5 (`STRIPE_ARCHITECTURE.md`, `SOFTWARE_ARCHITECTURE.md`).
- **Scope**:
  - Implement `StripeService` (Test Mode Checkout Sessions, `StripeCustomer`, `/api/webhooks/stripe` signature verification & idempotency, graceful Billing Meters).
  - Implement `OfflineDemoGateway` + `/dashboard/billing/demo-checkout/[sessionId]` + `/api/webhooks/demo` so full checkout & webhook flows work without any API keys.
  - Implement `CopilotService` (local rule-based deterministic assistant with grounded read-only context fetchers) and wire `/dashboard/assistant` + quick drawer.
- **Exit Gate**: Both Offline Demo checkout and Stripe Test Mode checkout (when test keys provided) cleanly confirm jobs and reconcile invoices; Copilot accurately explains live quotes, deadlines, and invoices.

### PHASE 7: Testing, Demo Center & Final Polish
- **Dependencies**: Phase 6.
- **Scope**:
  - Implement `DemoControlService` and `/admin/demo-center` scenarios (`Peak Surge`, `GPU Node Crash & Failover`, `Impossible Deadline Demo`, `SLA Breach & Credit`, `Idempotency Replay`, `Reset Demo Data`).
  - Write comprehensive unit tests (pricing, scheduling, SLA math, Copilot), integration tests (transactions, webhooks, RBAC isolation), and E2E walkthrough checks.
  - Accessibility audit (keyboard nav, contrast, `prefers-reduced-motion`), performance profiling, and final README / runbook verification.
- **Exit Gate**: Full test suite passes; fresh `npm run dev` + seed works cleanly on localhost at \$0 cost.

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
