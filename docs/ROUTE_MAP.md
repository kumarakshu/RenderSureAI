# RenderSure AI — Complete Application Route Map

## 1. Navigation Architecture Diagram

```mermaid
flowchart TB
    subgraph Public["Public Marketing & Auth"]
        HOME["/ (Landing)"]
        HOW["/how-it-works"]
        PRICE["/pricing"]
        CAP["/capacity"]
        SLA_P["/sla-protection"]
        ABOUT["/about"]
        LOGIN["/login"]
        REG["/register"]
    end

    subgraph Customer["Customer Studio Portal (/dashboard)"]
        D_OV["/dashboard"]
        D_JOBS["/dashboard/jobs"]
        D_NEW["/dashboard/jobs/new"]
        D_DET["/dashboard/jobs/[id]"]
        D_QUOTES["/dashboard/quotes"]
        D_BILL["/dashboard/billing"]
        D_INV["/dashboard/invoices"]
        D_USE["/dashboard/usage"]
        D_SLA["/dashboard/sla"]
        D_AI["/dashboard/assistant"]
        D_NOTIF["/dashboard/notifications"]
        D_SET["/dashboard/settings"]
        D_PROF["/dashboard/profile"]
    end

    subgraph Admin["Enterprise Operations Console (/admin)"]
        A_ROOT["/admin -> /admin/overview"]
        A_OV["/admin/overview"]
        A_INFRA["/admin/infrastructure"]
        A_CLUST["/admin/gpu-clusters"]
        A_QUEUE["/admin/queue"]
        A_JOBS["/admin/jobs"]
        A_CUST["/admin/customers"]
        A_PRICE["/admin/pricing"]
        A_BILL["/admin/billing"]
        A_INV["/admin/invoices"]
        A_USE["/admin/usage"]
        A_SLA["/admin/sla"]
        A_AUD["/admin/audit-logs"]
        A_DEMO["/admin/demo-center"]
        A_SET["/admin/settings"]
    end

    HOME --> REG
    HOME --> CAP
    LOGIN --> D_OV
    LOGIN --> A_OV
    REG --> D_OV
    D_OV --> D_NEW
    D_NEW --> D_QUOTES
    D_QUOTES --> D_BILL
    D_JOBS --> D_DET
    A_ROOT --> A_OV
```

---

## 2. Public Routes

| Route | Purpose | Layout & Key Components | Data Requirements | Actions & Permissions | Responsive Behavior |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`/`** | Flagship landing page communicating value prop, Deadline Guarantee Engine, and live infra. | `PublicLayout` (sticky glass header + footer). Hero Rig, 11 narrative sections, interactive lane simulator, FAQ accordion. | Public aggregate `GPUCluster` utilization snapshot, sample pricing formula preview. | Navigate to `/register`, toggle demo lane preview, inspect live capacity. **Access: Public**. | Single-column stack <768px; hero rig scales cleanly; 2-col grids collapse to 1-col. |
| **`/how-it-works`** | Deep dive into job submission, Deadline Guarantee Engine, capacity reservation, and billing. | `PublicLayout`. Interactive 4-stage pipeline diagram, feasibility rejection vs. acceptance simulator. | Static/seeded pipeline explanation + live cluster latency stats. | Interactive dry-run deadline checker widget. **Access: Public**. | Vertical timeline on mobile; interactive diagram scrollable/stacked. |
| **`/pricing`** | Transparent breakdown of `STANDARD`, `PRIORITY`, and `RUSH` pricing lanes & calculator. | `PublicLayout`. Interactive Pricing Estimator Card, Lane Comparison Matrix, Formula Explainer. | `SystemSetting` base rates & lane multipliers (read-only public projection). | Adjust frames/res/samples/lane to preview deterministic quote breakdown. **Access: Public**. | Comparison table converts to stacked lane cards on mobile. |
| **`/capacity`** | Live public telemetry view of simulated global GPU clusters and queue wait horizons. | `PublicLayout`. `GPUClusterVisualizer` grid, region filter pills, queue wait forecast chart (Recharts). | Public anonymized `GPUCluster` & `GPUCapacitySnapshot` metrics. | Filter by region/VRAM tier, switch timeframe (`1h`, `6h`, `24h`). **Access: Public**. | Cluster grid 3-col -> 2-col -> 1-col; node tiles wrap fluidly. |
| **`/sla-protection`** | Explains deadline guarantees, automated breach detection, and compensation tiers. | `PublicLayout`. SLA Policy Tier Cards, Compensation Flow Diagram, Historical On-Time Badge. | Active `SLAPolicy` tiers + aggregate historical SLA compliance %. | Inspect SLA tier rules and compensation formulas. **Access: Public**. | Stacked policy cards on mobile. |
| **`/about`** | Brand mission, zero-guesswork infrastructure thesis, and global studio focus. | `PublicLayout`. Editorial story, architectural pillars, security & billing transparency highlights. | Static brand content + platform uptime/reliability KPIs. | Navigate to `/register` or `/login`. **Access: Public**. | Single-column editorial width on mobile. |
| **`/login`** | Authenticate studio customers or platform operators. | `AuthLayout` (centered card + subtle ambient grid + Quick Demo Account switcher for dev/judges). | None (unauthenticated). | Submit email/password via `AuthService`; one-click demo credential autofill (dev/demo mode). **Access: Public (redirects if logged in)**. | Full-width centered card with `16px` horizontal padding on mobile. |
| **`/register`** | Onboard a new studio company and primary owner account. | `AuthLayout`. Multi-field studio registration form (Name, Email, Password, Company Name, Studio Type, Currency). | Supported currencies & studio verticals. | Creates `Company` + `User (CUSTOMER_OWNER)` + `StripeCustomer` (or demo mapping) + `Session`. **Access: Public**. | Single-column form on mobile. |

---

## 3. Customer Routes (`/dashboard/*`)

All customer routes use `CustomerDashboardLayout` (Left Sidebar + Top Bar + Quick Copilot Drawer) and enforce authenticated `CUSTOMER_OWNER` or `CUSTOMER_MEMBER` roles scoped strictly to `session.companyId`.

| Route | Purpose | Layout & Key Components | Data Requirements | Actions & Permissions | Responsive Behavior |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`/dashboard`** | Studio command center for active renders, spend, deadlines, and SLA health. | 5 KPI cards + 8/4 split (Active Jobs Table & Cluster/Deadlines) + 6/6 split (Usage Chart & Billing/Activity). | Company KPIs, active `RenderingJob[]`, `GPUCluster[]` summary, recent `Invoice[]`, `JobEvent[]`. | Pause/resume job, jump to `/dashboard/jobs/new`, open Copilot. **Perm: Customer**. | KPIs 5 -> 2 -> 1 col; tables convert to job summary cards on `<768px`. |
| **`/dashboard/jobs`** | Searchable, filterable directory of all studio rendering jobs. | Toolbar (Search, Status Tabs, Lane Filter, `+ New Job` CTA) + Paginated `JobsTable`. | Company `RenderingJob[]` with quote & SLA status joins. | Filter, search, pause/resume/cancel eligible jobs, click row -> `[id]`. **Perm: Customer**. | Horizontal filter chips scroll; table switches to mobile card list. |
| **`/dashboard/jobs/new`** | Guided job creation, compute estimation, **Deadline Guarantee** check, and quote generation. | 2-column Wizard: Left = Job Config + Asset Upload + Deadline Picker; Right = Live Feasibility Verdict & Itemized Quote Preview. | Active `GPUCluster` capacity, `SLAPolicy`, pricing engine rates. | Upload `.blend`/asset metadata, run feasibility check, generate locked `RenderingQuote`, proceed to Checkout. **Perm: Customer**. | Right quote panel becomes sticky bottom summary drawer on mobile. |
| **`/dashboard/jobs/[id]`** | Live job telemetry, frame progress, assigned GPU nodes, events, usage, and SLA status. | Header with live progress bar + 3 tabs (`Telemetry & Frames`, `Quote & Billing`, `Event Audit`). | Single `RenderingJob` (verified `companyId`), `RenderingAsset[]`, `CapacityReservation`, `JobEvent[]`, `RenderingUsage[]`, `SLACase?`. | Pause/Resume/Cancel job, Retry failed job, Ask Copilot about this job. **Perm: Customer (Owner/Member of company)**. | Tabs scroll; 2-col telemetry stacks vertically on mobile. |
| **`/dashboard/quotes`** | Manage generated quotes, inspect pricing breakdowns, accept or re-quote expired ones. | Status tabs (`Pending`, `Accepted`, `Rejected/Infeasible`, `Expired`) + Quote Cards / Drawer. | Company `RenderingQuote[]` + `QuoteLineItem[]`. | View itemized math, accept & pay active quote, re-evaluate expired quote. **Perm: Customer**. | Cards stack 1-col on mobile; breakdown opens bottom sheet. |
| **`/dashboard/billing`** | Manage payment methods, active payment mode (`Stripe Test` / `Offline Demo`), and checkout flows. | Mode Banner + Payment History Table + Billing Profile Card + Offline Demo Checkout handler. | `StripeCustomer`, `Payment[]`, company billing config, active `SystemSetting` payment mode. | Launch Stripe Test Checkout / Offline Demo Checkout, retry failed payment. **Perm: Customer (Owner for billing changes; Member read)**. | Stacked billing summary cards on mobile. |
| **`/dashboard/invoices`** | View and inspect itemized reconciled invoices (reserved vs. actual usage + SLA credits). | Filterable Invoices Table + Printable Invoice Detail Modal/View. | Company `Invoice[]` + `InvoiceLineItem[]` + linked `Payment[]`. | Inspect reconciliation math, print/export invoice view, pay open invoice. **Perm: Customer**. | Card list on mobile; modal becomes full-screen sheet. |
| **`/dashboard/usage`** | Deep usage analytics by project, lane, resolution, and GPU cluster over time. | Date-range picker + Recharts (Daily GPU-Minutes stacked area, Spend by Lane donut, Meter Events table). | `RenderingUsage[]`, `UsageMeterEvent[]`, `AnalyticsService` aggregations. | Change date range (`7d`, `30d`, `90d`), export CSV summary. **Perm: Customer**. | Charts resize responsively via `ResponsiveContainer`. |
| **`/dashboard/sla`** | Monitor SLA guarantees, active protection status, breach cases, and compensation credits. | SLA Compliance Gauge + Active Guarantees Table + `SLACase` & `Compensation` Ledger. | `SLAPolicy[]`, company `SLACase[]`, `Compensation[]`. | Inspect breach timeline, request review/view credit status. **Perm: Customer**. | Stacked SLA cards on mobile. |
| **`/dashboard/assistant`** | Full-page workspace for **RenderSure Copilot** (rule-based grounded assistant). | Split view: Left = Suggested Prompt Chips & Context Selector (Job/Quote/Invoice); Right = Conversational Citation Thread. | Grounded read-only context from `CopilotService`. | Submit natural-language query, click deep links to cited jobs/quotes/invoices. **Perm: Customer**. | Context selector collapses into top dropdown on mobile. |
| **`/dashboard/notifications`** | Inbox for deadline alerts, quote expirations, render completions, and SLA notices. | Filter (`All`, `Unread`) + Chronological Notification Feed. | Company/User `Notification[]`. | Mark single/all as read, navigate to target entity. **Perm: Customer**. | Full-width feed. |
| **`/dashboard/settings`** | Studio company settings (company name, currency, default lane, notification preferences). | Clean sectioned form (`Company Profile`, `Billing Preferences`, `Notifications`). | `Company` record, user preferences. | Save settings via validated Server Action. **Perm: `CUSTOMER_OWNER` (edit), `CUSTOMER_MEMBER` (read-only)**. | Single-column form. |
| **`/dashboard/profile`** | Personal user account details, password update, active sessions list. | Profile Form + Password Change Card + Active Sessions Table. | Current `User`, active `Session[]`. | Update name, rotate password, revoke other sessions. **Perm: Customer**. | Single-column stack. |

---

## 4. Enterprise Admin Routes (`/admin/*`)

All admin routes use `AdminConsoleLayout` and strictly enforce `ADMIN_OPERATOR` or `SUPER_ADMIN` roles.

| Route | Purpose | Layout & Key Components | Data Requirements | Actions & Permissions | Responsive Behavior |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`/admin`** | Entry redirector to `/admin/overview`. | Redirect wrapper. | Session role verification. | Server-side redirect to `/admin/overview`. **Perm: Admin**. | N/A |
| **`/admin/overview`** | Real-time global NOC (Network Operations Center) for GPUs, queue, revenue, and SLA. | 8 Telemetry KPIs + Cluster Health Heatmap + Queue Pressure Radar + Revenue/SLA Sparklines. | Global `AnalyticsService`, `GPUCluster[]`, `RenderingJob[]` (active), `SLACase[]`. | Jump to cluster/queue/SLA alerts. **Perm: Admin**. | 8 KPIs wrap `4 -> 2 -> 1` col; heatmap scrolls smoothly. |
| **`/admin/infrastructure`** | Hardware topology, capacity utilization curves, and reservation slot timeline. | Capacity Timeline Gantt/Heatmap + `GPUCapacitySnapshot` Recharts trend + Bottleneck alerts. | `GPUCluster[]`, `GPUResource[]`, `CapacityReservation[]`, `GPUCapacitySnapshot[]`. | Capture manual snapshot, inspect reservation conflicts (should be 0). **Perm: Admin**. | Stacked charts & scrollable timeline on mobile. |
| **`/admin/gpu-clusters`** | CRUD & operational control for clusters and individual simulated GPU nodes. | Cluster Accordion/Grid + Node Inspector Drawer + Add Cluster/Node Modal. | `GPUCluster[]` with `GPUResource[]` children. | Toggle node health (`HEALTHY` / `MAINTENANCE` / `OFFLINE`), adjust cluster capacity/speed. **Perm: Admin**. | Single-col cluster cards on mobile. |
| **`/admin/queue`** | Live scheduling queue ordered by lane (`RUSH` > `PRIORITY` > `STANDARD`) and `promisedDeliveryAt`. | Lane-grouped Queue Table + SLA Risk Indicator + Simulator Tick Controls. | `RenderingJob[]` in `SCHEDULED` / `QUEUED` / `RENDERING`. | Reprioritize eligible non-locked jobs, trigger manual simulator tick, pause/drain node. **Perm: Admin**. | Stacked queue cards on mobile. |
| **`/admin/jobs`** | Global cross-tenant rendering job explorer for troubleshooting & support. | Search + Customer Filter + Status Filter + Job Detail Drawer. | All `RenderingJob[]` joined with `Company`. | Inspect job events, trigger failure/retry test, jump to SLA case. **Perm: Admin**. | Mobile card view. |
| **`/admin/customers`** | Manage onboarded studio companies, credit status, and tenant usage summaries. | Studio Directory Table + Tenant Inspector Drawer. | `Company[]`, `User[]` counts, `StripeCustomer`, MTD spend & SLA stats. | Inspect studio jobs/invoices, suspend/reactivate account (`SUPER_ADMIN`). **Perm: Admin**. | Mobile card view. |
| **`/admin/pricing`** | Govern deterministic pricing parameters (base rate, lane multipliers, utilization surge, floor margin). | Parameter Form + Live "Impact Simulator" (preview how new rates affect sample jobs). | `SystemSetting` pricing config. | Update pricing parameters with mandatory reason logged to `AuditLog`. **Perm: `SUPER_ADMIN` (edit), `ADMIN_OPERATOR` (read)**. | Form + simulator stack vertically. |
| **`/admin/billing`** | Monitor all Stripe Test & Offline Demo payments, checkout sessions, and webhook events. | Payment Mode Status Card + Payments Table + `StripeWebhookEvent` Inspector. | `Payment[]`, `StripeWebhookEvent[]`, `SystemSetting`. | Reconcile stuck payment, inspect webhook payload & signature status. **Perm: Admin**. | Stacked tables/cards. |
| **`/admin/invoices`** | Cross-tenant invoice ledger, overage/credit reconciliation review. | Invoices Table + Line Item Reconciliation Modal. | All `Invoice[]` + `InvoiceLineItem[]` + `Company`. | Verify reconciliation, mark manual/demo settlement, export ledger. **Perm: Admin**. | Mobile card list. |
| **`/admin/usage`** | Global compute consumption analytics and `UsageMeterEvent` sync health. | Recharts utilization vs. metered GPU minutes + `UsageMeterEvent` retry table. | `RenderingUsage[]`, `UsageMeterEvent[]`. | Retry failed Stripe meter sync events. **Perm: Admin**. | Responsive charts + card list. |
| **`/admin/sla`** | Monitor SLA policies, breach alerts, and approve/verify `Compensation` payouts. | Active `SLAPolicy` Editor + `SLACase` Triage Queue + Compensation Approval Modal. | `SLAPolicy[]`, `SLACase[]`, `Compensation[]`. | Verify breach root cause, approve/reject `Compensation` credit (never automatic without policy/verification). **Perm: Admin**. | Stacked triage cards on mobile. |
| **`/admin/audit-logs`** | Immutable security, financial, and operational audit trail. | Filterable Log Table (Actor, Action, Entity, Timestamp) + JSON Diff Inspector. | `AuditLog[]`. | Search & filter by actor/entity/date, inspect before/after metadata. **Perm: Admin (Read-only, immutable)**. | Compact timeline cards on mobile. |
| **`/admin/demo-center`** | Interactive showcase control panel to demonstrate platform intelligence offline. | Scenario Launch Cards (`Peak Surge`, `Node Failure & Recovery`, `Impossible Deadline Demo`, `SLA Breach & Credit`, `Reset Seed`). | `DemoScenario[]`, live cluster/job counts. | Execute deterministic scenarios, switch `STRIPE_TEST` / `OFFLINE_DEMO` mode, advance simulator clock. **Perm: Admin**. | 1-col scenario cards on mobile. |
| **`/admin/settings`** | Global system configuration (payment mode, simulation tick rate, maintenance banner). | Categorized Settings Tabs (`General`, `Payment Gateway`, `Simulator`, `Security`). | `SystemSetting[]`. | Update global settings with `AuditLog` tracking. **Perm: `SUPER_ADMIN`**. | Vertical sections on mobile. |
