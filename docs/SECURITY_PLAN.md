# RenderSure AI — Security & Performance Blueprint

## 1. Authentication & Session Security

- **Password Hashing**: Uses Node.js built-in `crypto.scrypt` (`N=16384, r=8, p=1`, 64-byte derived key) with a cryptographically random 16-byte salt (`crypto.randomBytes(16)`), verified with `crypto.timingSafeEqual()`. Zero native C++ dependency risk on Windows.
- **Session Tokens**:
  - Generates 32-byte random opaque token (`crypto.randomBytes(32).toString('hex')`).
  - Stores only `SHA-256(token)` in `Session.tokenHash` — raw token never hits the database.
  - Stored in `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (in HTTPS) cookie with 7-day rolling expiration.
  - Logout & password change immediately set `Session.revokedAt = now()`.

---

## 2. Authorization, RBAC & Tenant Isolation

### 2.1 Role Matrix

| Role | Scope | Permissions |
| :--- | :--- | :--- |
| **`CUSTOMER_OWNER`** | Own `companyId` only | Full studio control: jobs, quotes, billing/checkout, invoices, SLA view, company settings, team invite/profile. |
| **`CUSTOMER_MEMBER`** | Own `companyId` only | Submit/manage jobs, view quotes/usage/SLA/Copilot; read-only on company billing settings. |
| **`ADMIN_OPERATOR`** | Global platform | Monitor GPU clusters/queue, view all jobs/customers/invoices, verify & approve `SLACase` compensation, use Demo Center. |
| **`SUPER_ADMIN`** | Global platform | All `ADMIN_OPERATOR` capabilities + mutate `Pricing` rules, `SLAPolicy`, `SystemSetting`, and suspend/activate companies. |

### 2.2 Mandatory Enforcement Rules
1. **Middleware + Service-Layer Defense in Depth**: Next.js route/layout guards redirect unauthorized browsers, AND every Server Action / API Route calls `requireAuth()` / `requireRole()` before touching any service.
2. **Strict `companyId` Scoping**: Customer services accept `actor: { userId, companyId, role }` and include `companyId: actor.companyId` in **every** Prisma `where` clause (e.g., `findFirst({ where: { id: jobId, companyId: actor.companyId } })`). Never trust a `companyId` passed from client form state.

---

## 3. Input Validation, Upload Hardening & Webhook Security

- **Server-Side Zod Validation**: Every Server Action and Route Handler parses raw input through a strict `zod` schema before invoking any domain service.
- **Local File Upload Validation**:
  - Enforces file size limit (`<= 50 MB`).
  - Checks allowlisted extensions (`.blend`, `.zip`, `.exr`, `.png`, `.json`) and validates file magic bytes where applicable (e.g., PNG header, ZIP PK header, Blender `BLENDER` magic bytes).
  - Generates UUID filenames (`${jobId}/${crypto.randomUUID()}.${ext}`), computes SHA-256 checksum, and resolves canonical paths via `path.resolve()` asserting `resolvedPath.startsWith(UPLOAD_ROOT)` to prevent path traversal (`../`).
- **Stripe & Demo Webhook Verification**:
  - `/api/webhooks/stripe` verifies `Stripe-Signature` using `stripe.webhooks.constructEvent()` against raw body bytes.
  - `/api/webhooks/demo` verifies `X-RenderSure-Demo-Sig` HMAC-SHA256 using server-only `LOCAL_DEMO_SECRET` (auto-generated ephemeral or env secret) and refuses calls if `OFFLINE_DEMO` mode is disabled.
- **Idempotency Keys**: Checkout creation, Stripe webhook processing (`StripeWebhookEvent.eventId`), and usage meter events (`UsageMeterEvent.idempotencyKey`) enforce database unique constraints so retries never duplicate charges or reservations.

---

## 4. Database Transactions, Audit Logging & Error Handling

- **Atomic Transactions**: Quote acceptance, capacity reservation (`HELD` -> `CONFIRMED`), payment settlement, and SLA compensation credits run inside `prisma.$transaction()` with optimistic state checks (`where: { id, status: expectedStatus }`).
- **Immutable Audit Logging**: `AuditLogService.record()` captures `actorUserId`, `companyId`, `action`, `entityType`, `entityId`, `metadataJson`, and `createdAt` for all auth, financial, scheduling, SLA, and pricing rule events.
- **Safe Error Handling**:
  - Domain errors map to structured codes (`INFEASIBLE_DEADLINE`, `SLOT_CONFLICT`, `QUOTE_EXPIRED`, `FORBIDDEN`).
  - Unexpected exceptions log full stack traces server-side via structured logger and return sanitized user-safe messages (zero raw SQLite errors, stack traces, or env secrets leaked to UI).

---

## 5. Performance & Accessibility Blueprint (Standard Laptop Target)

### 5.1 Performance Targets
- **RSC-First Data Fetching**: Fetch initial page state in Next.js Server Components to minimize client bundle size and avoid client waterfalls.
- **Dynamic Client Code Splitting**: Lazy-load Recharts visualizations and complex Modals/Copilot drawers where appropriate.
- **SQLite Query Hygiene**: All dashboard list queries use composite indexes (`@@index([companyId, status])`, `@@index([gpuResourceId, status, windowStartAt, windowEndAt])`) and explicit `select`/`take` pagination.
- **Animation Budget**: Canvas particle layer capped at `<= 40` nodes and paused when tab is hidden (`document.visibilityState`) or off-viewport. All progress bars use GPU `scaleX`.

### 5.2 Accessibility (WCAG 2.1 AA)
- **Keyboard Navigation**: Full `Tab` order, visible focus rings (`--border-focus`), `Esc` closing for modals/drawers, `⌘K` / `Ctrl+K` quick command palette.
- **Contrast & Semantics**: Primary white (`#F8FAFC`) on midnight (`#060913`) exceeds `17:1` contrast; muted slate (`#94A3B8`) exceeds `7:1`. Status indicators always pair color with icon + text label (never color-only).
- **Motion Sensitivity**: Respects `prefers-reduced-motion: reduce` globally via `<MotionConfig reducedMotion="user">`.
- **Responsive Breakpoints**: Designed cleanly across `375px` (mobile), `768px` (tablet), `1280px` (standard laptop), and `1536px+` (wide studio monitor).
