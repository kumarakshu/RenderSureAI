# RenderSure AI — Core Business Workflows (A–L)

## 1. End-to-End Rendering & Payment Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Studio as Studio Customer
    participant UI as Next.js App
    participant Sched as Scheduling / Deadline Engine
    participant Price as Pricing Engine
    participant Pay as Payment Service (Stripe / Demo)
    participant Sim as Render Simulator
    participant SLA as SLA & Compensation Engine

    Studio->>UI: Submit job specs + requestedDeadlineAt
    UI->>Sched: Evaluate deadline feasibility
    alt Infeasible Deadline
        Sched-->>UI: REJECTED_INFEASIBLE + earliest alternative ETA
        UI-->>Studio: Show rejection math & alternative lane/time
    else Feasible Deadline
        Sched->>Price: Compute deterministic line items
        Price-->>UI: Locked RenderingQuote (15m TTL) + Tentative Hold
        Studio->>Pay: Confirm & Pay (Stripe Test / Offline Demo)
        Pay->>Pay: Verify Webhook / Idempotency
        Pay->>Sched: Promote CapacityReservation -> CONFIRMED
        Sched->>Sim: Enqueue SCHEDULED job
        Sim->>Sim: Tick frames, record RenderingUsage
        Sim->>SLA: Mark COMPLETED + check actual vs promisedDeliveryAt
        alt SLA Met
            SLA-->>Studio: Invoice reconciled (actual vs quoted)
        else SLA Breached
            SLA->>SLA: Open SLACase + calculate policy credit
            SLA-->>Studio: Verified Compensation credited to Invoice
        end
    end
```

---

## 2. Detailed Workflow Specifications (A–L)

### WORKFLOW A: Customer Registration & Onboarding
- **Starting Event**: Studio submits `/register` form (`fullName`, `email`, `password`, `companyName`, `studioType`, `defaultCurrency`).
- **Validation**: Zod validates email RFC format, password strength (≥ 10 chars), unique email check, valid currency (`USD`/`EUR`/`GBP`).
- **Business Rules**: First user of a new studio receives `CUSTOMER_OWNER` role; slug generated uniquely; payment customer created lazily or immediately in active mode (`StripeCustomer`).
- **Database Changes**: Single `$transaction`: insert `Company`, insert `User`, insert `Session` (hashed token), insert `StripeCustomer` (demo or Stripe Test ID), insert welcome `Notification`, insert `AuditLog`.
- **Success State**: HttpOnly session cookie set; user redirected to `/dashboard`.
- **Failure State**: Duplicate email returns `409 Conflict` with generic safe feedback; DB rollback leaves zero orphan `Company`.
- **Audit Events**: `COMPANY_REGISTERED`, `USER_CREATED`, `SESSION_ISSUED`.

### WORKFLOW B: Rendering Job Creation
- **Starting Event**: Authenticated customer submits job configuration on `/dashboard/jobs/new` (`title`, `engine`, `resolutionWidth/Height`, `totalFrames`, `samplesPerFrame`, `lane`, `requestedDeadlineAt`, optional scene asset upload).
- **Validation**: Positive integer frame/sample bounds; asset file size ≤ 50 MB and allowlisted extension; `requestedDeadlineAt > now() + 15m`.
- **Business Rules**: Job starts as `DRAFT`; asset is stored locally in `./storage/uploads/<companyId>/<jobId>/` with SHA-256 checksum.
- **Database Changes**: Insert `RenderingJob (DRAFT)`, `RenderingAsset` (if attached), `JobEvent (CREATED)`.
- **Success State**: Job ID created and passed immediately into Workflows C, D, and E.
- **Failure State**: Invalid file or bounds rejected `400 Bad Request` before DB write.
- **Audit Events**: `JOB_CREATED`.

### WORKFLOW C: Compute Estimation
- **Starting Event**: Triggered automatically upon job draft submission or parameter change ("Re-estimate").
- **Validation**: Valid `engine`, resolution pixels, sample depth, and frame count.
- **Business Rules**: Deterministic compute model derives `complexityScore` and `estimatedGpuMinutes` from `(totalFrames × pixelFactor × sampleFactor × engineFactor)` rounded up to integer GPU-minutes.
- **Database Changes**: Updates `RenderingJob.complexityScore` and `estimatedGpuMinutes`.
- **Success State**: Deterministic compute estimate returned to Deadline Guarantee Engine.
- **Failure State**: Exceeding max platform job ceiling (e.g., > 50,000 GPU-minutes single job) returns guidance to split sequence.
- **Audit Events**: Logged inside `QUOTE_GENERATED` metadata.

### WORKFLOW D: Deadline Feasibility Validation (Deadline Guarantee Engine)
- **Starting Event**: `SchedulingService.evaluateFeasibility(job, lane)` invoked immediately after compute estimation.
- **Validation**: Verify `GPUCluster` inventory has ≥ 1 `HEALTHY` cluster supporting requested `lane` and VRAM requirements.
- **Business Rules**:
  1. Query all `GPUResource` nodes and active `CapacityReservation` windows between `now()` and `requestedDeadlineAt`.
  2. Calculate parallelizable node concurrency cap for the job + queue wait time + render duration + lane safety buffer.
  3. Compute `earliestCompletionAt`.
  4. **Gate**: If `earliestCompletionAt <= requestedDeadlineAt`, **FEASIBLE**; else **INFEASIBLE** (compute `suggestedAlternativeAt` and check if `PRIORITY`/`RUSH` lane makes original deadline feasible).
- **Database Changes**: On infeasible check, records `RenderingQuote (status = REJECTED_INFEASIBLE, isFeasible = false)` and `JobEvent (FEASIBILITY_REJECTED)` for transparency/auditability.
- **Success State**: Proceeds to Workflow E with feasible window `[windowStartAt, windowEndAt]`.
- **Failure State**: Hard rejection with clear numerical explanation; checkout button disabled.
- **Audit Events**: `DEADLINE_FEASIBILITY_CHECKED`.

### WORKFLOW E: Dynamic Quote Generation
- **Starting Event**: Feasibility passes in Workflow D.
- **Validation**: Quote price calculated strictly server-side; `PricingService` enforces minimum gross margin ≥ 18%.
- **Business Rules**: Applies deterministic lane multipliers (`STANDARD`, `PRIORITY`, `RUSH`), live cluster utilization surge factor, and complexity surcharge. Sets `expiresAt = now() + 15 minutes`. Any prior `PENDING` quotes for the same job become `SUPERSEDED`.
- **Database Changes**: `$transaction`: mark prior quotes `SUPERSEDED`, insert `RenderingQuote (PENDING, isFeasible=true)`, insert 4–5 `QuoteLineItem` rows, update `RenderingJob.status = QUOTED`, insert `JobEvent (QUOTED)`.
- **Success State**: Customer views itemized locked quote and countdown timer.
- **Failure State**: Stale capacity between feasibility and quote write triggers automatic re-evaluation.
- **Audit Events**: `QUOTE_GENERATED`.

### WORKFLOW F: Capacity Reservation
- **Starting Event**: Customer clicks **"Lock Quote & Proceed to Checkout"** on an active non-expired `RenderingQuote`.
- **Validation**: `quote.status === 'PENDING'`, `quote.expiresAt > now()`, `quote.companyId === session.companyId`, `quote.isFeasible === true`.
- **Business Rules**: Acquires short-lived `HELD` `CapacityReservation` records on specific `GPUResource` nodes for `[windowStartAt, windowEndAt]` (10-minute checkout hold) to guarantee zero double-booking while customer completes Stripe/Demo checkout.
- **Database Changes**: `$transaction`: atomic overlap check (`windowStartAt < existingEnd AND windowEndAt > existingStart`) -> insert `CapacityReservation (HELD)`, update `RenderingJob.status = AWAITING_PAYMENT`, update `RenderingQuote.status = ACCEPTED` (or lock pending payment).
- **Success State**: Capacity safely held; checkout session created.
- **Failure State**: If another studio claimed the slot in the millisecond gap, transaction aborts cleanly and prompts fresh quote.
- **Audit Events**: `CAPACITY_HELD`.

### WORKFLOW G: Payment Confirmation
- **Starting Event**: Stripe Test Webhook `checkout.session.completed` OR Offline Demo Checkout completion triggers `/api/webhooks/stripe` or `/api/webhooks/demo`.
- **Validation**: Verify cryptographic signature (`Stripe-Signature` or `LOCAL_DEMO_SECRET`); check `StripeWebhookEvent.eventId` not already `PROCESSED`.
- **Business Rules**: Idempotent reconciliation: marks `Payment = SUCCEEDED`, promotes `CapacityReservation` from `HELD -> CONFIRMED`, sets `RenderingJob.promisedDeliveryAt = quote.projectedDeliveryAt`, transitions job to `SCHEDULED`, opens `SLACase (MONITORING)`, and creates initial `Invoice (OPEN / PAID)`.
- **Database Changes**: Single atomic `$transaction` updating `StripeWebhookEvent`, `Payment`, `CapacityReservation`, `RenderingJob`, `SLACase`, `Invoice`, `JobEvent`, `Notification`, and `AuditLog`.
- **Success State**: Job enters scheduler queue with guaranteed delivery SLA.
- **Failure State**: Expired payment or `payment_intent.payment_failed` releases `HELD` reservations (`EXPIRED`), sets `Payment = FAILED`, notifies customer.
- **Audit Events**: `PAYMENT_CONFIRMED`, `RESERVATION_CONFIRMED`, `SLA_MONITORING_STARTED`.

### WORKFLOW H: Rendering Simulation
- **Starting Event**: `LocalRenderSimulator` picks up `SCHEDULED` job when `now() >= reservation.windowStartAt` (or immediately if capacity free).
- **Validation**: Verify `CapacityReservation.status === 'CONFIRMED'` and assigned `GPUResource.healthStatus !== 'OFFLINE'`.
- **Business Rules**: Transitions job `SCHEDULED -> RENDERING`, sets `CapacityReservation = ACTIVE`, updates `GPUResource = ACTIVE_RENDER`. Advances frames per simulation tick (`completedFrames`), supports `PAUSED -> RENDERING` resume, retries transient node failures up to `maxRetries`, or fails over to healthy node. Upon `completedFrames === totalFrames`, transitions job to `COMPLETED` and releases GPU nodes to `AVAILABLE`.
- **Database Changes**: Updates `RenderingJob`, `GPUResource`, `CapacityReservation (RELEASED)`, inserts `JobEvent` milestones.
- **Success State**: Job reaches `COMPLETED`; triggers Workflows I, J, and K.
- **Failure State**: Exhausted retries -> `RenderingJob.status = FAILED`, releases capacity, opens priority `SLACase` / `Notification`.
- **Audit Events**: `JOB_RENDERING_STARTED`, `JOB_COMPLETED` / `JOB_FAILED`.

### WORKFLOW I: Usage Recording
- **Starting Event**: Periodic render simulator progress ticks and final job completion.
- **Validation**: `billableMinutes >= 0`; deterministic `idempotencyKey` per usage batch (`usage_<jobId>_<batchIndex>`).
- **Business Rules**: Records exact `RenderingUsage` (`framesRendered`, `gpuMinutesConsumed`, `billableMinutes`, `computedCostMinor`). Emits `UsageMeterEvent` (`gpu_compute_minutes`) to Stripe Billing Meters (in `STRIPE_TEST` mode if enabled) or marks `SIMULATED` (in `OFFLINE_DEMO` mode).
- **Database Changes**: Insert `RenderingUsage`, insert `UsageMeterEvent`, increment `RenderingJob.actualGpuMinutes`.
- **Success State**: Real-time usage dashboard reflects compute accurately.
- **Failure State**: Stripe API rate/feature error marks `UsageMeterEvent.syncStatus = FAILED` for non-blocking retry without halting rendering.
- **Audit Events**: `USAGE_RECORDED`.

### WORKFLOW J: Invoice Reconciliation
- **Starting Event**: Job reaches `COMPLETED` (or `CANCELLED` mid-run).
- **Validation**: Sum all `RenderingUsage.computedCostMinor` for `jobId`; compare against `RenderingQuote.totalMinor` already paid/authorized.
- **Business Rules**:
  - **Under-usage** (`actual < quoted` beyond 2% tolerance): Issues transparent `USAGE_ADJUSTMENT` credit line item.
  - **Overage** (only if customer approved dynamic scope or retry variance within cap): Adds itemized `USAGE_ADJUSTMENT` line item; **locked fixed-quote guarantees protect customer from platform-caused inefficiency**.
  - Incorporates any approved `slaCreditMinor`.
- **Database Changes**: `$transaction`: update `Invoice` (`actualUsageMinor`, `adjustmentMinor`, `totalMinor`), insert `InvoiceLineItem` rows, update status (`PAID` or `CREDITED`).
- **Success State**: Final reconciled invoice ready for studio export.
- **Failure State**: Reconciliation mismatch flags `AuditLog` alert for admin review.
- **Audit Events**: `INVOICE_RECONCILED`.

### WORKFLOW K: SLA Monitoring
- **Starting Event**: Continuous check on active/completed jobs (`SLAService.evaluateActiveJobs()`) and final completion hook.
- **Validation**: Job has non-null `promisedDeliveryAt` and `SLACase (MONITORING)`.
- **Business Rules**:
  - If `completedAt <= promisedDeliveryAt + policy.graceMinutes` -> `SLACase.status = MET`.
  - If `now() > promisedDeliveryAt + policy.graceMinutes` (while still running) OR `completedAt > promisedDeliveryAt + policy.graceMinutes` -> `SLACase.status = BREACH_DETECTED`, computes `delayMinutes`, notifies Admin & Customer.
- **Database Changes**: Update `SLACase`, insert `Notification`, insert `AuditLog`.
- **Success State**: `MET` closes protection cleanly; `BREACH_DETECTED` triggers Workflow L.
- **Failure State**: Duplicate breach checks prevented by `@unique(jobId)` on `SLACase`.
- **Audit Events**: `SLA_MET` or `SLA_BREACH_DETECTED`.

### WORKFLOW L: Compensation Processing
- **Starting Event**: `SLACase` enters `BREACH_DETECTED`.
- **Validation**: **Zero automatic blind financial payouts**: requires policy tier calculation + operator/system verification step (`VERIFIED_ELIGIBLE`) verifying root cause was platform delay (not customer pause).
- **Business Rules**:
  - Evaluates `SLAPolicy` tiers (`tier1DelayMinutes` -> `tier1CreditPct`, `tier2DelayMinutes` -> `tier2CreditPct`, capped at `maxCreditPct`).
  - Calculates `amountMinor = Math.round(invoice.totalMinor * creditPct / 100)`.
  - Creates `Compensation (PENDING_VERIFICATION)`. Admin verifies and clicks **Approve & Issue Credit** on `/admin/sla` (or Demo Center verified flow).
- **Database Changes**: `$transaction`: insert/update `Compensation (ISSUED)`, update `SLACase (COMPENSATED)`, apply `slaCreditMinor` to `Invoice` + add `InvoiceLineItem (SLA_CREDIT)`, notify customer, write `AuditLog`.
- **Success State**: Customer receives transparent SLA credit on invoice.
- **Failure State**: If breach caused by customer-initiated `PAUSED` duration exceeding delay, case marked `DISMISSED` with reason logged.
- **Audit Events**: `SLA_COMPENSATION_CALCULATED`, `SLA_COMPENSATION_APPROVED`, `SLA_COMPENSATION_ISSUED`.
