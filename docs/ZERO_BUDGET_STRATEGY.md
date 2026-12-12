# RenderSure AI — Zero-Budget Strategy

## 1. Philosophy & Hard Constraints

RenderSure AI is architected to deliver **enterprise-grade SaaS engineering, motion design, financial accuracy, and operational depth at literally \$0 infrastructure cost**. Every runtime component runs locally on a standard developer laptop without cloud hosting bills, paid SaaS APIs, managed databases, or external AI subscriptions.

### Non-Negotiable Constraints
- **\$0 Hosting**: Runs on `localhost` via Next.js (`next dev` / `next start`).
- **\$0 Database**: Embedded local SQLite database managed via Prisma ORM (`prisma/dev.db`) with Write-Ahead Logging (WAL) enabled.
- **\$0 Payments**: Official Stripe Node SDK configured exclusively for **Stripe Test Mode** (free developer account, optional) paired with a full-parity **Local Offline Demo Mode** fallback that requires zero API keys.
- **\$0 AI**: Deterministic rule-based local assistant (`RenderSure Copilot`) backed by structured SQL/Prisma queries and template synthesis, with an optional adapter interface for future LLM providers.
- **\$0 Storage**: Local filesystem storage (`./storage/uploads` and `./storage/renders`) with strict path-traversal sanitization and file validation.
- **\$0 External Telemetry / Cron**: In-process Node/Next background worker loops, SQLite-backed `AuditLog`, and React + Recharts UI dashboards.

---

## 2. Technology Stack Justification

| Layer | Choice | Zero-Budget Rationale |
| :--- | :--- | :--- |
| **Framework** | **Next.js App Router (TypeScript)** | Full-stack monorepo in one process: SSR, React Server Components, Route Handlers, and Server Actions eliminate separate backend hosting. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui + Lucide React** | Open-source, zero-runtime-license design primitives compiled locally with full design-token control. |
| **Motion** | **Motion for React (`motion/react`) + CSS + SVG + Canvas** | Open-source MIT motion library paired with hardware-accelerated CSS transitions and lightweight 2D Canvas/SVG visualizations. |
| **Validation** | **Zod** | Zero-dependency schema validation shared across client forms, API routes, and service layers. |
| **Database & ORM** | **SQLite + Prisma ORM** | File-based relational ACID database; zero server setup, zero network latency, full transactional locking via `$transaction`. |
| **Charts** | **Recharts** | Open-source composable React charting library customized to match RenderSure AI dark telemetry tokens. |
| **Payments** | **Official `stripe` SDK + Local Payment Simulator** | Works seamlessly with free Stripe Test Mode keys (`sk_test_...`) OR completely offline with simulated Checkout & Webhook dispatchers. |
| **Password Hashing** | **Node.js `crypto.scrypt` + timingSafeEqual** | Built directly into Node.js standard library; zero native C++ compilation issues on Windows and zero external auth SaaS fees. |

---

## 3. Dual-Mode Payment Architecture: Stripe Test Mode vs. Offline Demo Mode

A core zero-budget requirement is that evaluators, judges, and developers can run the entire platform **without even creating a Stripe account**, while still supporting authentic Stripe Test Mode integration when test keys are provided.

| Capability | Real Stripe Test Mode (`STRIPE_TEST`) | Local Offline Demo Mode (`OFFLINE_DEMO`) |
| :--- | :--- | :--- |
| **Credentials Required** | `STRIPE_SECRET_KEY=sk_test_...`, `STRIPE_WEBHOOK_SECRET=whsec_...` | None (Active automatically when Stripe keys are absent or Demo Mode is toggled) |
| **Checkout Flow** | Redirects to hosted Stripe Test Checkout URL (`checkout.stripe.com`) | Redirects to `/dashboard/billing/demo-checkout/[sessionId]` interactive simulator mimicking Stripe Checkout |
| **Customer Mapping** | Creates real `cus_...` in Stripe Test sandbox + stores in `StripeCustomer` | Creates deterministic `demo_cus_...` record in `StripeCustomer` |
| **Webhook Verification** | Verifies `Stripe-Signature` header via `stripe.webhooks.constructEvent()` | Signs internal payload with local HMAC (`LOCAL_DEMO_SECRET`) and routes through the **exact same reconciliation pipeline** |
| **Usage Metering** | Attempts Stripe Billing Meter Event API if enabled; gracefully records locally if disabled | Persists `UsageMeterEvent` locally and marks sync status as `SIMULATED` |
| **Invoices & Receipts** | Links to Stripe hosted invoice/payment intent metadata | Generates deterministic local invoice view & PDF-printable receipt |
| **UI Transparency** | Displays `Stripe Test Mode` badge on billing screens | Displays `Offline Demo Mode (Simulated)` badge so mode is never ambiguous |

> **Architectural Rule**: Both modes share the exact same `PaymentService`, `InvoiceService`, and `Idempotency` guarantees. Only the transport adapter (`StripeTestGateway` vs `OfflineDemoGateway`) differs.

---

## 4. Simulated Rendering vs. Real Hardware Rendering

Running Blender/Cycles GPU farms on a developer laptop is impractical and unnecessary for platform verification. RenderSure AI draws a clean architectural boundary:

1. **Local Rendering Simulator Worker (`LocalRenderSimulator`)**:
   - Deterministic, configurable state-machine worker running in-process or via local CLI worker script.
   - Simulates multi-GPU cluster slot allocation, frame-by-frame progress ticks, realistic compute variance (±3–8%), pause/resume, injected failure/retry scenarios, and resource release.
   - Explicitly labeled in telemetry and admin logs as `SIMULATION_ENGINE`.
2. **Future Hardware Adapter Interface (`IRenderBackendAdapter`)**:
   - Defines `submitJob()`, `pollProgress()`, `pauseJob()`, `cancelJob()`, and `collectUsage()` contracts.
   - A future Phase (post-Phase 7) can plug in a `BlenderCyclesLocalAdapter` or `KubernetesRenderAdapter` without modifying scheduling, pricing, or billing services.

---

## 5. Local Deterministic AI (`RenderSure Copilot`)

Instead of calling OpenAI, Anthropic, or Gemini APIs (which require paid keys or rate-limited external calls):
- **Engine**: Local intent router + context assembler + deterministic rule-based explanation engine.
- **Data Access**: Queries live Prisma read models scoped strictly to the authenticated user's `companyId` (or global view for Admins).
- **Capabilities**:
  - Explains quote line items (`QuoteLineItem` math in plain English).
  - Explains deadline rejections and suggests exact feasible slots.
  - Summarizes GPU cluster utilization and job bottlenecks.
  - Reconciles invoice charges against `RenderingUsage` logs.
- **Future Adapter**: `ICopilotProvider` interface allows optionally plugging in a local Ollama model or cloud LLM in the future while keeping deterministic data grounding mandatory.

---

## 6. Local Environment & Portability Guarantees

- **Zero Docker Requirement**: Runs directly on Windows, macOS, or Linux with Node.js ≥ 20 and npm.
- **Single-Command Boot**: Future setup requires only `npm install`, `npx prisma migrate dev`, `npx prisma db seed`, and `npm run dev`.
- **Reproducible Demo State**: `DemoScenario` seeds and Admin Demo Center allow instant reset or triggering of realistic studio workloads, surge utilization, Stripe webhooks, and SLA breach recoveries offline.
