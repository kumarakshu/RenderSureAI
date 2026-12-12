# RenderSure AI — Hackathon Presentation & 5-Minute Live Demo Script

## 1. One-Minute Pitch
"VFX, 3D animation, and ArchViz studios constantly suffer from blind GPU render farms: unpredictable costs, overloaded FIFO queues, and missed client deadlines. **RenderSure AI** replaces guesswork with deterministic infrastructure intelligence. Before taking a cent or committing hardware, our **Deadline Guarantee Engine** simulates queue wait, node parallelism, and safety margins — returning **FEASIBLE**, **AT RISK**, or **INFEASIBLE** upfront and locking an itemized quote across `STANDARD`, `PRIORITY`, and `RUSH` lanes. When execution runs via our local GPU simulator, every GPU-minute is metered in integer minor units, reconciled atomically into invoices settled via **Stripe Test Mode** or **Offline Demo Mode**, and protected by SLA breach detection and verified credits — all running locally at **\$0 infrastructure cost**."

---

## 2. Three-Minute Presentation Structure
- **0:00–0:45 — Problem & Target Studios**: VFX, ArchViz, and 3D teams facing unpredictable costs, poor GPU utilization, and silent deadline slips.
- **0:45–1:35 — Signature Innovation (Deadline Guarantee Engine + Pricing)**: Explain deterministic queue wait + reservation atomicity (preventing double-booking) and explainable lane pricing (`18%` gross margin floor, zero AI price invention).
- **1:35–2:25 — Live Execution, Usage Billing & SLA Protection**: Walk through local simulated frame progress, metered usage reconciliation (`WHERE invoiceId IS NULL`), Stripe Test Mode / Offline Demo Mode parity, and operator-verified SLA breach credits.
- **2:25–3:00 — Architecture, Zero-Budget Honesty & Roadmap**: Next.js 16 + Prisma/SQLite WAL + Node `scrypt`/RBAC/tenant isolation + strict software-simulation transparency -> future adapter path (`IRenderExecutor`) to real Blender/cloud GPU workers.

---

## 3. Five-Minute Live Demo Script
1. **[0:00–0:50] Landing Page (`/`) — Light Mode & Interactive Feasibility**:
   - Point out clean minimal SaaS Light Mode (toggle Light/Dark in navbar to show both themes).
   - Switch `STANDARD` / `PRIORITY` / `RUSH` on the Hero scheduler preview, then test the interactive Deadline Guarantee Engine preview (`FEASIBLE` vs `NOT FEASIBLE`).
2. **[0:50–2:10] Customer Studio Flow (`/login` -> `/dashboard` -> `/dashboard/jobs/new`)**:
   - Sign in as Maya Lin (`maya@nebulavfx.demo`, see `docs/DEMO_CREDENTIALS.md`).
   - Show database-backed KPIs, pending invoices, real job table, and chart (`Estimated vs Actual GPU-Min`).
   - Create a job via `/dashboard/jobs/new`: test an impossible tight deadline first (`INFEASIBLE` rejected cleanly), then select an achievable deadline + lock quote (`Accept Quote` reserves simulated GPU atomically).
3. **[2:10–3:10] Local Rendering Simulator & Copilot (`/dashboard/jobs/[id]` -> `/dashboard/assistant`)**:
   - Advance simulator ticks, watch simulated frame progress + metered `RenderingUsage` batches record.
   - Ask RenderSure Copilot (`/dashboard/assistant`) `"Summarize my invoices and Stripe payment mode"` — show grounded SQLite facts without external paid AI APIs.
4. **[3:10–4:20] Billing, Invoices & Stripe Modes (`/dashboard/invoices` -> `/admin/demo-center` -> `/admin/sla`)**:
   - Open printable invoice statement (`PrintableInvoiceModal`) and show `OFFLINE DEMO MODE` vs `STRIPE TEST MODE` safeguard.
   - Sign in as Aria Sterling (`superadmin@rendersure.demo`), run `SLA Breach Detection & Pending Credit` in `/admin/demo-center`, inspect `/admin/sla` analytics, and approve/apply the `OFFLINE DEMO CREDIT` in `/admin/compensation`.
5. **[4:20–5:00] Audit & Security Wrap-Up (`/admin/audit-logs`, `/admin/payments`)**:
   - Show live SQLite immutable audit trail & webhook reconciliation ledger; mention 38 automated tests covering concurrency, live-key rejection, HMAC verification, and strict cross-tenant isolation.

---

## 4. Judge Q&A Prep
- **What makes this innovative?** Instead of accepting every job into a blind queue, RenderSure validates deadline feasibility mathematically upfront (`FEASIBLE` / `AT_RISK` / `INFEASIBLE`) and binds quote lock -> atomic GPU reservation -> SLA tracking -> verified compensation in one auditable loop.
- **How do deadline feasibility & scheduling work?** `DeadlineGuaranteeService` sums active reservations + queue wait across lane-eligible nodes, adds estimated GPU runtime and buffer, and `RenderingSchedulerService` locks slots atomically in SQLite `$transaction` with anti-starvation aging for `STANDARD` jobs.
- **How is pricing calculated?** 100% deterministic integer math in `PricingEngine` (base compute + resolution/sample weight + utilization multiplier + lane urgency + 18% margin floor). AI never calculates prices.
- **Is actual physical GPU rendering happening?** No — the platform honestly uses a local deterministic software simulator (`LocalRenderSimulator`) behind an extensible `IRenderExecutor` interface so real Blender/cloud workers can plug in cleanly later.
- **How does Stripe work without costing money?** Uses `OFFLINE_DEMO_MODE` by default and supports `STRIPE_TEST_MODE` (`sk_test_` / `pk_test_` / raw-body HMAC webhook verification) with a hard runtime block rejecting `sk_live_` / `pk_live_`.
- **How is tenant data protected?** `crypto.scrypt` + SHA-256 `HttpOnly` sessions + 4-role RBAC + server-derived `companyId` scoping on every query and mutation (`404`/`403` verified across tenants).
- **Current limitations & scaling path?** Single-node SQLite & software simulation are ideal for localhost zero-budget demos; scaling to production means swapping `DATABASE_URL` to managed PostgreSQL, deploying `IRenderExecutor` GPU worker queues, and enabling live Stripe keys with async background workers.
