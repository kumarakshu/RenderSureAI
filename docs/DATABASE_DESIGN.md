# RenderSure AI — Database Architecture (Prisma + SQLite)

## 1. Design Principles & SQLite Hardening

1. **Normalized Relational Schema**: 26 models structured in 3NF with explicit foreign keys and `onDelete` integrity rules.
2. **Integer Minor Units for All Monetary Values**: Every price, fee, tax, credit, and payment is stored as an integer in the currency's smallest minor unit (e.g., `amountMinor: Int` where `$145.50` USD = `14550`) paired with an ISO 4217 `currency: String` (`"USD"`, `"EUR"`, `"GBP"`). **Floating-point numbers are strictly forbidden for money.**
3. **Transaction Safety & Concurrency**:
   - SQLite runs with `PRAGMA journal_mode = WAL;`, `PRAGMA busy_timeout = 5000;`, and `PRAGMA foreign_keys = ON;`.
   - Capacity reservations, quote acceptance, payment confirmation, and invoice reconciliation execute inside `prisma.$transaction(async (tx) => { ... })` interactive transactions.
   - Optimistic concurrency (`version: Int` or atomic `updateMany` with state preconditions) prevents double-booking or duplicate state transitions.
4. **Customer-Level Data Isolation**: Tenant-owned tables carry a non-null `companyId` FK. All customer service queries enforce `where: { companyId: session.companyId }`.

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    Company ||--o{ User : employs
    Company ||--o| StripeCustomer : maps_to
    Company ||--o{ RenderingJob : owns
    Company ||--o{ Invoice : billed_by
    Company ||--o{ Payment : pays
    Company ||--o{ SLACase : protected_by

    User ||--o{ Session : authenticates
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : triggers

    RenderingJob ||--o{ RenderingAsset : attaches
    RenderingJob ||--o{ RenderingQuote : priced_by
    RenderingJob ||--o{ CapacityReservation : locks
    RenderingJob ||--o{ JobEvent : logs
    RenderingJob ||--o{ RenderingUsage : meters
    RenderingJob ||--o| SLACase : monitors

    RenderingQuote ||--o{ QuoteLineItem : details
    RenderingQuote ||--o{ Payment : settles

    GPUCluster ||--o{ GPUResource : contains
    GPUCluster ||--o{ GPUCapacitySnapshot : records
    GPUResource ||--o{ CapacityReservation : allocates

    Invoice ||--o{ InvoiceLineItem : itemizes
    Invoice ||--o{ Payment : paid_via
    Invoice ||--o{ Compensation : credited_by

    SLAPolicy ||--o{ SLACase : governs
    SLACase ||--o| Compensation : resolves_with

    RenderingUsage ||--o{ UsageMeterEvent : emits
```

---

## 3. Complete Model Specifications (26 Models)

> **Conventions**: Primary keys use `id: String @id @default(cuid())`. Timestamps use `createdAt: DateTime @default(now())` and `updatedAt: DateTime @updatedAt`.

### 3.1 Identity & Multi-Tenancy

#### 1. `Company`
- **Fields**: `id` (PK), `name` (`String`), `slug` (`String @unique`), `studioType` (`String`: `VFX` | `ANIMATION` | `ARCHVIZ` | `CREATIVE` | `ENTERPRISE`), `billingEmail` (`String`), `defaultCurrency` (`String @default("USD")`), `countryCode` (`String @default("US")`), `status` (`String @default("ACTIVE")`: `ACTIVE` | `SUSPENDED`), `createdAt`, `updatedAt`.
- **Relationships**: `users: User[]`, `stripeCustomer: StripeCustomer?`, `jobs: RenderingJob[]`, `invoices: Invoice[]`, `payments: Payment[]`, `slaCases: SLACase[]`.
- **Indexes / Constraints**: `@unique(slug)`, `@@index([status])`.
- **Validation**: `defaultCurrency` must be 3-letter ISO code (`USD`, `EUR`, `GBP`); `slug` lowercase alphanumeric + hyphen.

#### 2. `User`
- **Fields**: `id` (PK), `companyId` (FK -> `Company.id`, nullable only for platform admins if unassigned, else required), `email` (`String @unique`), `passwordHash` (`String`), `fullName` (`String`), `role` (`String`: `CUSTOMER_OWNER` | `CUSTOMER_MEMBER` | `ADMIN_OPERATOR` | `SUPER_ADMIN`), `isActive` (`Boolean @default(true)`), `lastLoginAt` (`DateTime?`), `createdAt`, `updatedAt`.
- **Relationships**: `company: Company?`, `sessions: Session[]`, `notifications: Notification[]`, `auditLogs: AuditLog[]`.
- **Indexes / Constraints**: `@unique(email)`, `@@index([companyId, role])`.
- **Validation**: Email normalized lowercase; password hashed via `scrypt` with random 16-byte salt.

#### 3. `Session`
- **Fields**: `id` (PK), `userId` (FK -> `User.id`, `onDelete: Cascade`), `tokenHash` (`String @unique`), `userAgent` (`String?`), `ipAddress` (`String?`), `expiresAt` (`DateTime`), `revokedAt` (`DateTime?`), `createdAt`.
- **Relationships**: `user: User`.
- **Indexes / Constraints**: `@unique(tokenHash)`, `@@index([userId, expiresAt])`.
- **Validation**: Raw cookie token is never persisted; only SHA-256 `tokenHash` is stored.

---

### 3.2 Rendering Jobs, Assets & Quotes

#### 4. `RenderingJob`
- **Fields**: `id` (PK), `companyId` (FK -> `Company.id`), `createdById` (FK -> `User.id`), `jobCode` (`String @unique`, e.g., `RS-2026-0042`), `title` (`String`), `engine` (`String`: `CYCLES` | `ARNOLD` | `REDSHIFT` | `UNREAL`), `resolutionWidth` (`Int`), `resolutionHeight` (`Int`), `totalFrames` (`Int`), `completedFrames` (`Int @default(0)`), `samplesPerFrame` (`Int`), `complexityScore` (`Float`), `lane` (`String`: `STANDARD` | `PRIORITY` | `RUSH`), `status` (`String`: `DRAFT` | `QUOTED` | `AWAITING_PAYMENT` | `SCHEDULED` | `QUEUED` | `RENDERING` | `PAUSED` | `COMPLETED` | `FAILED` | `CANCELLED`), `requestedDeadlineAt` (`DateTime`), `promisedDeliveryAt` (`DateTime?`), `estimatedGpuMinutes` (`Int`), `actualGpuMinutes` (`Int @default(0)`), `retryCount` (`Int @default(0)`), `maxRetries` (`Int @default(2)`), `version` (`Int @default(1)`), `startedAt` (`DateTime?`), `completedAt` (`DateTime?`), `createdAt`, `updatedAt`.
- **Relationships**: `company`, `createdBy`, `assets: RenderingAsset[]`, `quotes: RenderingQuote[]`, `reservations: CapacityReservation[]`, `events: JobEvent[]`, `usages: RenderingUsage[]`, `slaCase: SLACase?`.
- **Indexes / Constraints**: `@unique(jobCode)`, `@@index([companyId, status])`, `@@index([status, lane, promisedDeliveryAt])`.
- **Validation**: `totalFrames >= 1 && <= 100000`, `samplesPerFrame >= 16 && <= 8192`, `requestedDeadlineAt > now()`.

#### 5. `RenderingAsset`
- **Fields**: `id` (PK), `jobId` (FK -> `RenderingJob.id`, `onDelete: Cascade`), `companyId` (FK -> `Company.id`), `fileName` (`String`), `storedPath` (`String`), `mimeType` (`String`), `sizeBytes` (`Int`), `checksumSha256` (`String`), `assetType` (`String`: `SCENE` | `TEXTURE_ARCHIVE` | `OUTPUT_PREVIEW`), `createdAt`.
- **Relationships**: `job: RenderingJob`, `company: Company`.
- **Indexes / Constraints**: `@@index([jobId])`, `@@index([companyId])`.
- **Validation**: Max local upload size enforced (e.g., 50 MB in dev), extension allowlist (`.blend`, `.zip`, `.exr`, `.png`, `.json`), sanitized relative path inside `./storage/`.

#### 6. `RenderingQuote`
- **Fields**: `id` (PK), `jobId` (FK -> `RenderingJob.id`, `onDelete: Cascade`), `companyId` (FK -> `Company.id`), `quoteCode` (`String @unique`), `lane` (`String`: `STANDARD` | `PRIORITY` | `RUSH`), `status` (`String`: `PENDING` | `ACCEPTED` | `EXPIRED` | `REJECTED_INFEASIBLE` | `SUPERSEDED`), `isFeasible` (`Boolean`), `rejectionReason` (`String?`), `suggestedAlternativeAt` (`DateTime?`), `estimatedGpuMinutes` (`Int`), `estimatedQueueWaitMinutes` (`Int`), `estimatedRenderMinutes` (`Int`), `projectedDeliveryAt` (`DateTime?`), `utilizationAtQuotePct` (`Float`), `subtotalMinor` (`Int`), `marginMinor` (`Int`), `totalMinor` (`Int`), `currency` (`String @default("USD")`), `pricingFormulaVersion` (`String @default("v1.0")`), `expiresAt` (`DateTime`), `acceptedAt` (`DateTime?`), `createdAt`, `updatedAt`.
- **Relationships**: `job`, `company`, `lineItems: QuoteLineItem[]`, `payments: Payment[]`.
- **Indexes / Constraints**: `@unique(quoteCode)`, `@@index([jobId, status])`, `@@index([companyId, createdAt])`.
- **Validation**: `totalMinor >= 0`, `totalMinor == sum(lineItems.amountMinor)`. If `isFeasible == false`, `status` must be `REJECTED_INFEASIBLE` and checkout is blocked.

#### 7. `QuoteLineItem`
- **Fields**: `id` (PK), `quoteId` (FK -> `RenderingQuote.id`, `onDelete: Cascade`), `code` (`String`: `BASE_COMPUTE` | `COMPLEXITY_SURCHARGE` | `UTILIZATION_SURGE` | `LANE_URGENCY` | `CAPACITY_RESERVATION`), `label` (`String`), `description` (`String`), `quantity` (`Float`), `unit` (`String`), `unitPriceMinor` (`Int`), `amountMinor` (`Int`), `sortOrder` (`Int`).
- **Relationships**: `quote: RenderingQuote`.
- **Indexes / Constraints**: `@@index([quoteId, sortOrder])`.

---

### 3.3 GPU Infrastructure & Scheduling

#### 8. `GPUCluster`
- **Fields**: `id` (PK), `code` (`String @unique`, e.g., `US-EAST-VFX`), `name` (`String`), `region` (`String`), `gpuModel` (`String`, e.g., `NVIDIA RTX 6000 Ada`), `vramGbPerNode` (`Int`), `totalNodes` (`Int`), `speedMultiplier` (`Float @default(1.0)`), `supportedLanes` (`String`, JSON/CSV e.g. `STANDARD,PRIORITY,RUSH`), `healthStatus` (`String @default("HEALTHY")`: `HEALTHY` | `DEGRADED` | `MAINTENANCE` | `OFFLINE`), `createdAt`, `updatedAt`.
- **Relationships**: `resources: GPUResource[]`, `snapshots: GPUCapacitySnapshot[]`.
- **Indexes / Constraints**: `@unique(code)`, `@@index([healthStatus, region])`.

#### 9. `GPUResource`
- **Fields**: `id` (PK), `clusterId` (FK -> `GPUCluster.id`, `onDelete: Cascade`), `nodeCode` (`String @unique`, e.g., `US-EAST-GPU-01`), `vramGb` (`Int`), `computeUnits` (`Int @default(100)`), `status` (`String @default("AVAILABLE")`: `AVAILABLE` | `ACTIVE_RENDER` | `RESERVED` | `DEGRADED` | `MAINTENANCE` | `OFFLINE`), `currentJobId` (`String?`), `simulatedTempC` (`Int @default(42)`), `simulatedLoadPct` (`Int @default(0)`), `createdAt`, `updatedAt`.
- **Relationships**: `cluster: GPUCluster`, `reservations: CapacityReservation[]`.
- **Indexes / Constraints**: `@unique(nodeCode)`, `@@index([clusterId, status])`.

#### 10. `GPUCapacitySnapshot`
- **Fields**: `id` (PK), `clusterId` (FK -> `GPUCluster.id`, `onDelete: Cascade`), `totalNodes` (`Int`), `availableNodes` (`Int`), `activeNodes` (`Int`), `reservedNodes` (`Int`), `offlineNodes` (`Int`), `utilizationPct` (`Float`), `queueDepthJobs` (`Int`), `capturedAt` (`DateTime @default(now())`).
- **Relationships**: `cluster: GPUCluster`.
- **Indexes / Constraints**: `@@index([clusterId, capturedAt])`, `@@index([capturedAt])`.

#### 11. `CapacityReservation`
- **Fields**: `id` (PK), `jobId` (FK -> `RenderingJob.id`), `quoteId` (FK -> `RenderingQuote.id`), `gpuResourceId` (FK -> `GPUResource.id`), `companyId` (FK -> `Company.id`), `status` (`String`: `HELD` | `CONFIRMED` | `ACTIVE` | `RELEASED` | `EXPIRED` | `CANCELLED`), `windowStartAt` (`DateTime`), `windowEndAt` (`DateTime`), `reservedMinutes` (`Int`), `releasedAt` (`DateTime?`), `createdAt`, `updatedAt`.
- **Relationships**: `job`, `gpuResource`, `company`.
- **Indexes / Constraints**: `@@index([gpuResourceId, status, windowStartAt, windowEndAt])`, `@@index([jobId, status])`.
- **Validation**: `windowEndAt > windowStartAt`. Before inserting `HELD` or `CONFIRMED`, transaction verifies zero overlapping `HELD | CONFIRMED | ACTIVE` reservations exist for `gpuResourceId` in `[windowStartAt, windowEndAt)`.

#### 12. `JobEvent`
- **Fields**: `id` (PK), `jobId` (FK -> `RenderingJob.id`, `onDelete: Cascade`), `companyId` (FK -> `Company.id`), `eventType` (`String`: `CREATED` | `QUOTED` | `FEASIBILITY_REJECTED` | `PAYMENT_CONFIRMED` | `RESERVED` | `STARTED` | `PROGRESS` | `PAUSED` | `RESUMED` | `RETRY` | `FAILED` | `COMPLETED` | `CANCELLED`), `message` (`String`), `metadataJson` (`String?`), `createdAt` (`DateTime @default(now())`).
- **Relationships**: `job`, `company`.
- **Indexes / Constraints**: `@@index([jobId, createdAt])`.

---

### 3.4 Usage, Payments, Stripe & Invoicing

#### 13. `RenderingUsage`
- **Fields**: `id` (PK), `jobId` (FK -> `RenderingJob.id`), `companyId` (FK -> `Company.id`), `gpuResourceId` (FK -> `GPUResource.id`), `framesRendered` (`Int`), `gpuMinutesConsumed` (`Float`), `billableMinutes` (`Int`), `unitRateMinor` (`Int`), `computedCostMinor` (`Int`), `currency` (`String @default("USD")`), `recordedAt` (`DateTime @default(now())`).
- **Relationships**: `job`, `company`, `meterEvents: UsageMeterEvent[]`.
- **Indexes / Constraints**: `@@index([companyId, recordedAt])`, `@@index([jobId])`.

#### 14. `StripeCustomer`
- **Fields**: `id` (PK), `companyId` (FK -> `Company.id`, `@unique`), `stripeCustomerId` (`String @unique`), `mode` (`String`: `STRIPE_TEST` | `OFFLINE_DEMO`), `defaultPaymentMethod` (`String?`), `createdAt`, `updatedAt`.
- **Relationships**: `company`.
- **Indexes / Constraints**: `@unique(companyId)`, `@unique(stripeCustomerId)`.

#### 15. `Payment`
- **Fields**: `id` (PK), `companyId` (FK -> `Company.id`), `quoteId` (FK -> `RenderingQuote.id`, nullable), `invoiceId` (FK -> `Invoice.id`, nullable), `mode` (`String`: `STRIPE_TEST` | `OFFLINE_DEMO`), `providerSessionId` (`String @unique`), `providerPaymentIntentId` (`String?`), `idempotencyKey` (`String @unique`), `status` (`String`: `INITIATED` | `PENDING` | `SUCCEEDED` | `FAILED` | `REFUNDED`), `amountMinor` (`Int`), `currency` (`String @default("USD")`), `paidAt` (`DateTime?`), `failureReason` (`String?`), `createdAt`, `updatedAt`.
- **Relationships**: `company`, `quote`, `invoice`.
- **Indexes / Constraints**: `@unique(providerSessionId)`, `@unique(idempotencyKey)`, `@@index([companyId, status])`.

#### 16. `Invoice`
- **Fields**: `id` (PK), `companyId` (FK -> `Company.id`), `jobId` (FK -> `RenderingJob.id`, nullable), `invoiceNumber` (`String @unique`, e.g., `INV-2026-0018`), `stripeInvoiceId` (`String? @unique`), `status` (`String`: `DRAFT` | `OPEN` | `PAID` | `CREDITED` | `VOID`), `quotedMinor` (`Int`), `actualUsageMinor` (`Int`), `adjustmentMinor` (`Int` — negative = refund/credit, positive = overage), `slaCreditMinor` (`Int @default(0)`), `totalMinor` (`Int`), `currency` (`String @default("USD")`), `issuedAt` (`DateTime`), `paidAt` (`DateTime?`), `createdAt`, `updatedAt`.
- **Relationships**: `company`, `lineItems: InvoiceLineItem[]`, `payments: Payment[]`, `compensations: Compensation[]`.
- **Indexes / Constraints**: `@unique(invoiceNumber)`, `@@index([companyId, status])`.

#### 17. `InvoiceLineItem`
- **Fields**: `id` (PK), `invoiceId` (FK -> `Invoice.id`, `onDelete: Cascade`), `itemType` (`String`: `RESERVED_COMPUTE` | `USAGE_ADJUSTMENT` | `SLA_CREDIT` | `RUSH_SURCHARGE`), `description` (`String`), `quantity` (`Float`), `unitMinor` (`Int`), `amountMinor` (`Int`), `sortOrder` (`Int`).
- **Relationships**: `invoice`.
- **Indexes / Constraints**: `@@index([invoiceId, sortOrder])`.

#### 18. `StripeWebhookEvent`
- **Fields**: `id` (PK), `eventId` (`String @unique`), `eventType` (`String`), `mode` (`String`: `STRIPE_TEST` | `OFFLINE_DEMO`), `signatureVerified` (`Boolean`), `processingStatus` (`String`: `RECEIVED` | `PROCESSED` | `IGNORED` | `FAILED`), `payloadJson` (`String`), `errorMessage` (`String?`), `processedAt` (`DateTime?`), `createdAt`.
- **Indexes / Constraints**: `@unique(eventId)`, `@@index([processingStatus, createdAt])`.
- **Validation**: `eventId` uniqueness enforces strict webhook idempotency against Stripe retries.

#### 19. `UsageMeterEvent`
- **Fields**: `id` (PK), `renderingUsageId` (FK -> `RenderingUsage.id`), `companyId` (FK -> `Company.id`), `idempotencyKey` (`String @unique`), `meterName` (`String @default("gpu_compute_minutes")`), `quantity` (`Int`), `mode` (`String`: `STRIPE_TEST` | `OFFLINE_DEMO`), `syncStatus` (`String`: `PENDING` | `SYNCED` | `SIMULATED` | `FAILED`), `providerEventId` (`String?`), `errorMessage` (`String?`), `createdAt`, `updatedAt`.
- **Relationships**: `renderingUsage`.
- **Indexes / Constraints**: `@unique(idempotencyKey)`, `@@index([syncStatus, createdAt])`.

---

### 3.5 SLA, Governance, Notifications & Demo Controls

#### 20. `SLAPolicy`
- **Fields**: `id` (PK), `lane` (`String @unique`: `STANDARD` | `PRIORITY` | `RUSH`), `name` (`String`), `graceMinutes` (`Int`), `tier1DelayMinutes` (`Int`), `tier1CreditPct` (`Int`), `tier2DelayMinutes` (`Int`), `tier2CreditPct` (`Int`), `maxCreditPct` (`Int`), `isActive` (`Boolean @default(true)`), `createdAt`, `updatedAt`.
- **Relationships**: `cases: SLACase[]`.
- **Indexes / Constraints**: `@unique(lane)`.

#### 21. `SLACase`
- **Fields**: `id` (PK), `jobId` (FK -> `RenderingJob.id`, `@unique`), `companyId` (FK -> `Company.id`), `policyId` (FK -> `SLAPolicy.id`), `promisedDeliveryAt` (`DateTime`), `actualDeliveryAt` (`DateTime?`), `delayMinutes` (`Int @default(0)`), `status` (`String`: `MONITORING` | `MET` | `BREACH_DETECTED` | `VERIFIED_ELIGIBLE` | `COMPENSATED` | `DISMISSED`), `rootCause` (`String?`), `detectedAt` (`DateTime?`), `verifiedById` (`String?`), `createdAt`, `updatedAt`.
- **Relationships**: `job`, `company`, `policy`, `compensation: Compensation?`.
- **Indexes / Constraints**: `@unique(jobId)`, `@@index([companyId, status])`.

#### 22. `Compensation`
- **Fields**: `id` (PK), `slaCaseId` (FK -> `SLACase.id`, `@unique`), `companyId` (FK -> `Company.id`), `invoiceId` (FK -> `Invoice.id`, nullable), `compensationType` (`String`: `INVOICE_CREDIT` | `ACCOUNT_CREDIT` | `DEMO_REFUND`), `creditPctApplied` (`Int`), `amountMinor` (`Int`), `currency` (`String @default("USD")`), `status` (`String`: `PENDING_VERIFICATION` | `APPROVED` | `ISSUED` | `REJECTED`), `approvedById` (`String?`), `issuedAt` (`DateTime?`), `notes` (`String?`), `createdAt`, `updatedAt`.
- **Relationships**: `slaCase`, `invoice`.
- **Indexes / Constraints**: `@unique(slaCaseId)`, `@@index([companyId, status])`.

#### 23. `AuditLog`
- **Fields**: `id` (PK), `actorUserId` (`String?`, FK -> `User.id`), `companyId` (`String?`), `action` (`String`, e.g. `QUOTE_ACCEPTED`, `RESERVATION_CREATED`, `SLA_COMPENSATION_APPROVED`, `PRICING_RULE_UPDATED`), `entityType` (`String`), `entityId` (`String`), `metadataJson` (`String`), `ipAddress` (`String?`), `createdAt` (`DateTime @default(now())`).
- **Relationships**: `actor: User?`.
- **Indexes / Constraints**: `@@index([entityType, entityId])`, `@@index([companyId, createdAt])`, `@@index([createdAt])`.
- **Rule**: Append-only. No `UPDATE` or `DELETE` paths exposed in services.

#### 24. `Notification`
- **Fields**: `id` (PK), `userId` (FK -> `User.id`, `onDelete: Cascade`), `companyId` (FK -> `Company.id`), `category` (`String`: `JOB` | `QUOTE` | `BILLING` | `SLA` | `SYSTEM`), `severity` (`String`: `INFO` | `SUCCESS` | `WARNING` | `CRITICAL`), `title` (`String`), `message` (`String`), `actionUrl` (`String?`), `isRead` (`Boolean @default(false)`), `readAt` (`DateTime?`), `createdAt` (`DateTime @default(now())`).
- **Relationships**: `user`.
- **Indexes / Constraints**: `@@index([userId, isRead, createdAt])`.

#### 25. `SystemSetting`
- **Fields**: `id` (PK), `key` (`String @unique`), `valueJson` (`String`), `category` (`String`: `PAYMENT` | `PRICING` | `SIMULATOR` | `GENERAL`), `description` (`String`), `updatedById` (`String?`), `updatedAt`.
- **Indexes / Constraints**: `@unique(key)`.

#### 26. `DemoScenario`
- **Fields**: `id` (PK), `code` (`String @unique`, e.g., `PEAK_SURGE_TEST`, `GPU_FAILURE_RECOVERY`, `SLA_BREACH_CREDIT`), `name` (`String`), `description` (`String`), `configJson` (`String`), `lastTriggeredAt` (`DateTime?`), `triggerCount` (`Int @default(0)`), `createdAt`, `updatedAt`.
- **Indexes / Constraints**: `@unique(code)`.
