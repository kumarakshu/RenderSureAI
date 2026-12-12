# RenderSure AI — Software Architecture

## 1. Architectural Style & Core Principles

RenderSure AI follows a **Modular Monolith** architecture built on Next.js App Router and TypeScript. A modular monolith gives us strict domain boundaries, clean dependency inversion, and zero network/deployment overhead for a zero-budget local deployment.

### Foundational Engineering Rules
1. **Zero Business Logic in UI**: React components (`app/` and `components/`) handle presentation, motion, and user input only. All calculations, scheduling, pricing, and state mutations live in `src/services/`.
2. **Server-Controlled Financial & Scheduling Truth**: Client requests pass intent (e.g., job parameters, requested deadline, selected lane); the server computes compute estimates, feasibility, prices (`amountMinor`), reservations, and invoices.
3. **Strict Tenant Isolation**: Every customer-facing query and mutation requires a verified `Session` and scopes data access by `companyId`.
4. **Adapter Boundaries for External Concerns**: Payments (`IPaymentGateway`), Rendering (`IRenderExecutor`), and AI (`ICopilotEngine`) sit behind TypeScript interfaces so local/offline implementations and real/future integrations share identical business workflows.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Presentation Layer (Next.js Client + RSC)"]
        PUB["Public Marketing & Capacity Explorer"]
        CUST["Customer Studio Portal (/dashboard)"]
        ADMIN["Enterprise Ops Console (/admin)"]
        COPILOT_UI["RenderSure Copilot UI"]
    end

    subgraph Edge["Application Boundary (Next.js App Router)"]
        SA["Server Actions (Validated via Zod)"]
        RH["API Route Handlers (/api/webhooks, /api/stream, /api/health)"]
        MW["Auth & RBAC Guard Layer"]
    end

    subgraph Services["Domain Service Layer (src/services/)"]
        AUTH["Auth / User / Company Services"]
        SCHED["Scheduling & Deadline Guarantee Engine"]
        PRICE["Deterministic Pricing & Quote Services"]
        JOB["Job & Rendering Simulator Services"]
        BILL["Payment / Stripe / Usage / Invoicing Services"]
        SLA["SLA Monitoring & Compensation Services"]
        AI["RenderSure Copilot Rule Engine"]
        OPS["Audit / Notification / Analytics / Demo Services"]
    end

    subgraph Adapters["Infrastructure Adapters"]
        PG_S["Stripe Test Gateway"]
        PG_D["Offline Demo Payment Gateway"]
        RW_S["Local Render Simulator Worker"]
        RW_B["Future Blender Worker Interface"]
        FS["Local File Storage (./storage)"]
    end

    subgraph Data["Persistence Layer"]
        DB[("SQLite (WAL Mode) via Prisma ORM")]
    end

    Client --> Edge
    Edge --> Services
    Services --> Adapters
    Services --> DB
    PG_S -.->|"Signed Webhook"| RH
    PG_D -.->|"Local Signed Webhook"| RH
```

---

## 3. Complete Backend Service Module Catalog (22 Services)

Every module resides under `src/services/<domain>/` with explicit input/output DTOs and Zod schemas.

| # | Service Module | Core Responsibilities | Primary Dependencies |
| :--- | :--- | :--- | :--- |
| **1** | `AuthService` | Login, registration, password hashing (`scrypt`), session issuance/rotation, token hashing, logout. | `UserService`, `CompanyService`, `Session` model, `AuditLogService` |
| **2** | `UserService` | User profile retrieval/update, role assignment, password change, user lookup. | `Prisma`, `AuditLogService` |
| **3** | `CompanyService` | Studio organization creation, billing profile, currency preferences, tenant isolation verification. | `Prisma`, `StripeService`, `AuditLogService` |
| **4** | `JobService` | Job creation (`DRAFT`), asset attachment, status state machine transitions, cancellation, listing/filtering. | `PricingService`, `SchedulingService`, `QuoteService`, `NotificationService` |
| **5** | `QuoteService` | Quote generation, TTL expiration management (`15 min`), line item persistence, acceptance locking. | `PricingService`, `SchedulingService`, `JobService` |
| **6** | `PricingService` | Deterministic compute cost calculation across `STANDARD`, `PRIORITY`, `RUSH` lanes; margin enforcement. | `GPUInfrastructureService`, `SystemSettingService` |
| **7** | `GPUInfrastructureService` | Manage `GPUCluster` and `GPUResource` inventory, health states, VRAM/speed profiles, utilization snapshots. | `Prisma`, `AuditLogService` |
| **8** | `CapacityReservationService` | Atomic creation, extension, release, and conflict checking of time-slotted `CapacityReservation` records. | `GPUInfrastructureService`, `Prisma.$transaction` |
| **9** | `SchedulingService` | **Deadline Guarantee Engine**: feasibility evaluation, queue wait modeling, ETA prediction, alternative slot generation. | `GPUInfrastructureService`, `CapacityReservationService`, `JobService` |
| **10** | `RenderingSimulationService` | Simulates frame execution, compute tick consumption, pause/resume, failure injection, and GPU release. | `JobService`, `UsageMeteringService`, `SLAService`, `CapacityReservationService` |
| **11** | `PaymentService` | Gateway-agnostic checkout initiation, payment status tracking, idempotent reconciliation, refund triggers. | `StripeService`, `OfflineDemoGateway`, `QuoteService`, `InvoiceService` |
| **12** | `StripeService` | Official Stripe SDK wrapper: Checkout Sessions, `StripeCustomer` sync, webhook signature verification, Billing Meters. | `stripe` SDK, `SystemSettingService`, `AuditLogService` |
| **13** | `UsageMeteringService` | Records granular `RenderingUsage` per job tick/completion and emits `UsageMeterEvent` (Stripe or simulated). | `StripeService`, `JobService`, `Prisma` |
| **14** | `InvoiceService` | Generates itemized `Invoice` + `InvoiceLineItem`, reconciles reserved vs. actual compute overage/credit, status updates. | `UsageMeteringService`, `PaymentService`, `CompensationService` |
| **15** | `SLAService` | Evaluates active `SLAPolicy`, monitors running/completed jobs against `promisedDeliveryAt`, opens `SLACase` on breach. | `JobService`, `NotificationService`, `AuditLogService` |
| **16** | `CompensationService` | Calculates SLA credit/refund amounts per policy tier, enforces approval/verification gates, posts credits to `Invoice`/ledger. | `SLAService`, `PaymentService`, `AuditLogService` |
| **17** | `CopilotService` | **RenderSure Copilot**: intent classification, read-only context hydration, deterministic rule-based explanations & recommendations. | `QuoteService`, `SchedulingService`, `GPUInfrastructureService`, `InvoiceService`, `SLAService` |
| **18** | `NotificationService` | Creates and marks read in-app `Notification` records (quote expiring, job complete, SLA alert, payment confirmed). | `Prisma` |
| **19** | `AuditLogService` | Immutable append-only audit trail for financial, scheduling, auth, SLA, and admin configuration actions. | `Prisma` |
| **20** | `AnalyticsService` | Aggregates studio & platform KPIs (GPU minutes, expenditure, cluster utilization curves, SLA success rates). | `Prisma` |
| **21** | `DemoControlService` | Executes `DemoScenario` presets: surge load, GPU node failure, SLA breach simulation, offline webhook trigger, workspace reset. | `GPUInfrastructureService`, `RenderingSimulationService`, `SLAService`, `PaymentService` |
| **22** | `SystemSettingService` | Reads/updates operational settings (payment mode override, base GPU rate, minimum margin, simulation speed multiplier). | `Prisma`, `AuditLogService` |

---

## 4. Rendering Simulator Blueprint

### 4.1 Architectural Separation
The rendering subsystem uses an explicit `IRenderExecutor` interface:
- `LocalRenderSimulator` (active in Phases 1–7): Deterministic software state machine driven by a lightweight server worker loop (`src/workers/render-simulator.worker.ts`) and triggerable via API/Demo Center.
- `BlenderCyclesAdapter` (future interface contract): Designed to invoke headless `blender -b scene.blend -E CYCLES -f <range>` via child process or remote agent queue.

### 4.2 Simulator Capabilities & Lifecycle
1. **Scheduling Pickup**: Polls `RenderingJob` records in `SCHEDULED` or `QUEUED` state whose `CapacityReservation` window has started.
2. **GPU Assignment**: Binds job to assigned `GPUResource` nodes and marks job `RENDERING`.
3. **Frame Processing**: Advances `completedFrames / totalFrames` in realistic batches based on node throughput factor (`speedMultiplier`) and scene complexity.
4. **Compute Consumption**: Emits `RenderingUsage` increments (`gpuMinutesConsumed`, `vramPeakGb`, `frameBatch`).
5. **Progress Updates**: Writes `JobEvent` milestones (`25%`, `50%`, `75%`, `100%`) and pushes lightweight state snapshots consumed by polling/SSE endpoints.
6. **Pause & Resume**: Honors operator/customer pause requests, releasing active execution locks while preserving frame checkpoints (`lastCompletedFrame`).
7. **Failure & Retry**: Supports deterministic or demo-injected transient frame failures (e.g., node OOM simulation), automatic retry up to `maxRetries`, or GPU node failover.
8. **Completion & Resource Release**: Transitions job to `COMPLETED`, finalizes `CapacityReservation` (`RELEASED`), triggers `UsageMeteringService` finalization, `InvoiceService` reconciliation, and `SLAService` delivery verification.

---

## 5. RenderSure Copilot (AI Assistant Blueprint)

### 5.1 Design Principles
- **100% Local & Deterministic**: Zero external paid API calls. Uses structured intent matching + domain-specific explanation rules + verified database snapshots.
- **Strictly Read-Only / Advisory**: Copilot **cannot** alter prices, force-accept infeasible deadlines, issue refunds, or modify capacity reservations.

### 5.2 Supported Intents & Grounded Data Sources

| Intent Category | Trigger Examples | Grounded Data Queries | Deterministic Output |
| :--- | :--- | :--- | :--- |
| `EXPLAIN_QUOTE` | *"Why is quote #Q-104 \$420?"* | `RenderingQuote` + `QuoteLineItem` + `GPUCapacitySnapshot` | Exact math breakdown of base compute, complexity factor, utilization surcharge, and lane multiplier. |
| `DEADLINE_ADVICE` | *"Can I deliver 800 frames by 6 PM?"* | `SchedulingService.evaluateFeasibility()` (dry-run) | Clear feasible/infeasible verdict, bottleneck explanation, and top 2 alternative lane/deadline options. |
| `JOB_STATUS` | *"What is happening with Shot_042?"* | `RenderingJob` + `JobEvent` + `GPUResource` | Current frame progress, assigned GPU cluster, live ETA vs. `promisedDeliveryAt` buffer. |
| `INVOICE_RECONCILE` | *"Why was my invoice \$18 less than the quote?"* | `Invoice` + `InvoiceLineItem` + `RenderingUsage` | Compares reserved vs. actual GPU-minutes consumed and explains post-render credit/overage. |
| `SLA_EXPLANATION` | *"Am I eligible for an SLA credit?"* | `SLACase` + `SLAPolicy` + `Compensation` | Delay duration, policy tier threshold, verification status, and compensation status. |
| `USAGE_SUMMARY` | *"Summarize our GPU spend this month."* | `AnalyticsService.getCompanySummary()` | Total GPU-minutes, spend by lane, average cluster utilization, on-time delivery rate. |

### 5.3 Future AI Adapter Contract
```typescript
export interface ICopilotEngine {
  answer(input: {
    userId: string;
    companyId: string;
    role: UserRole;
    query: string;
    contextEntity?: { type: 'JOB' | 'QUOTE' | 'INVOICE' | 'SLA'; id: string };
  }): Promise<CopilotResponse>;
}
```
A future external LLM adapter can wrap the deterministic facts object returned by the local `ContextHydrator` to rephrase prose while preserving exact numbers and citations.

---

## 6. Proposed Project Directory Structure

```text
rendersure-ai/
├── docs/                               # Phase 1+ architecture & engineering specs
├── prisma/
│   ├── schema.prisma                   # Normalized SQLite schema (26 models)
│   ├── migrations/                     # Versioned SQL migrations
│   └── seed.ts                         # Rich zero-budget studio & GPU cluster seed
├── storage/                            # Local dev asset & render artifact store (gitignored)
│   ├── uploads/
│   └── renders/
├── public/
│   └── brand/                          # SVG logos, favicon, subtle grid masks
├── src/
│   ├── app/                            # Next.js App Router pages & layouts
│   │   ├── (public)/                   # /, /how-it-works, /pricing, /capacity, /sla-protection, /about
│   │   ├── (auth)/                     # /login, /register
│   │   ├── (customer)/dashboard/       # All /dashboard/* customer routes
│   │   ├── (admin)/admin/              # All /admin/* enterprise ops routes
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── webhooks/stripe/route.ts
│   │       ├── webhooks/demo/route.ts
│   │       ├── jobs/[id]/stream/route.ts
│   │       └── upload/route.ts
│   ├── components/
│   │   ├── ui/                         # Customized shadcn/ui primitives
│   │   ├── motion/                     # Reusable Motion presets & animated containers
│   │   ├── brand/                      # RenderSure logo, GPU cluster visualizer, hero canvas
│   │   ├── charts/                     # Recharts wrappers with design-token themes
│   │   ├── layout/                     # PublicHeader, DashboardSidebar, AdminSidebar, Topbar
│   │   ├── dashboard/                  # Customer KPIs, job table, quote builder, copilot drawer
│   │   └── admin/                      # Cluster heatmaps, queue monitor, demo center controls
│   ├── hooks/                          # Client hooks (useReducedMotion, useJobPolling, useToast)
│   ├── services/                       # Domain business logic (22 modular services)
│   │   ├── auth/
│   │   ├── billing/
│   │   ├── copilot/
│   │   ├── demo/
│   │   ├── gpu/
│   │   ├── jobs/
│   │   ├── pricing/
│   │   ├── scheduling/
│   │   ├── sla/
│   │   └── system/
│   ├── workers/                        # Local rendering simulator & SLA monitor loops
│   ├── lib/
│   │   ├── db.ts                       # Singleton PrismaClient + SQLite WAL pragma
│   │   ├── stripe.ts                   # Stripe SDK initialization (graceful when keys missing)
│   │   ├── money.ts                    # Integer minor-unit formatting & rounding helpers
│   │   ├── storage.ts                  # Sanitized local file I/O
│   │   └── logger.ts                   # Structured JSON logger
│   ├── validators/                     # Shared Zod schemas (auth, jobs, pricing, admin)
│   └── types/                          # Domain DTOs, enums, state machine types
└── tests/
    ├── unit/                           # Pricing, scheduling, SLA math, copilot rules
    ├── integration/                    # DB transactions, double-booking prevention, webhooks
    └── e2e/                            # Critical user & admin journeys
```

### Why This Structure Is Maintainable
- **Co-located Domain Services**: Pricing formulas, scheduling feasibility, and SLA calculations are pure TypeScript modules easily unit-tested without booting Next.js.
- **Route Group Isolation**: `(public)`, `(auth)`, `(customer)`, and `(admin)` route groups allow independent layouts, navigation shells, and middleware/layout RBAC checks without polluting URLs.
- **Shared Validation**: `src/validators/` ensures forms and Server Actions validate identical contracts.
