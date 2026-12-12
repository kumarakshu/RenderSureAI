# RenderSure AI — Deployment Readiness Audit

## 1. Current Architecture & Runtime Profile
- **Runtime**: Full Next.js 16.5.1 Node.js web service (`App Router`, dynamic SSR pages, API Route Handlers, Prisma ORM `^6.19.3`, Stripe SDK `^23.3.0`). Cannot be deployed as a static export.
- **Build & Start**: Uses `next build --webpack` (`package.json` `"build"`) and `next start`. Automatically honors `process.env.PORT` when started with `next start -H 0.0.0.0`.
- **Next.js Config (`next.config.ts`)**: `reactStrictMode: true`, `serverExternalPackages: ["@prisma/client", "prisma"]`, `images: { unoptimized: true }`, plus baseline HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
- **Filesystem Storage Check**: Audited `src/` — zero runtime `fs.writeFileSync` / disk uploads exist inside request handlers. Sessions, jobs, quotes, invoices, SLA cases, payments, and audit logs persist exclusively through Prisma.

## 2. Database Compatibility Findings (SQLite vs PostgreSQL on Render)
1. **Ephemeral Render Disk Risk**: Deploying SQLite (`file:../data/rendersure.db`) onto Render's standard ephemeral container filesystem causes complete data loss on every deploy, restart, or idle spin-down.
2. **Existing SQLite Migrations Cannot Run on PostgreSQL Unchanged**:
   - `prisma/migrations/migration_lock.toml` is locked to `provider = "sqlite"`.
   - `prisma/migrations/20261212054611_init/migration.sql` uses SQLite `DATETIME` columns and inline SQLite constraints, which fail on PostgreSQL (`TIMESTAMP(3)` required).
3. **26 Prisma Models Compatibility Check**:
   - Inspected all 26 models in `prisma/schema.prisma`. Every field uses standard Prisma scalar types (`String`, `Int`, `Float`, `Boolean`, `DateTime`, `@id @default(cuid())`) with zero SQLite-only types or `@db.*` modifiers.
4. **Runtime `PRAGMA` Compatibility Issue Found in `src/lib/db.ts`**:
   - `ensureSqliteHardened()` and `verifySqlitePragmas()` executed SQLite `PRAGMA` statements unconditionally. Calling `PRAGMA journal_mode = WAL` against PostgreSQL would fail every request and seed execution.
5. **Recommended Resolution**:
   - Make `src/lib/db.ts` dialect-aware (`isSqliteDatabaseUrl()` checks `file:` prefix) so PostgreSQL skips `PRAGMA` statements while SQLite continues hardening WAL + foreign keys.
   - Maintain `prisma/schema.prisma` (`sqlite`) and existing 4 SQLite migrations untouched for local Windows dev/tests, while adding synchronized `prisma/postgres/schema.prisma` + clean PostgreSQL baseline migration (`prisma/postgres/migrations/`) in an isolated folder for Render PostgreSQL deployment.

## 3. Authentication, Security & Environment Audit
- **Cookies & Sessions (`src/lib/security/session-crypto.ts`)**: `HttpOnly`, `SameSite=Lax`, `Path=/`, `secure: process.env.NODE_ENV === "production"`, SHA-256 hashed tokens in `Session` table, 7-day expiry with 24h renewal. Production HTTPS termination on Render (`https://*.onrender.com`) works cleanly with `secure: true`.
- **Stripe Safety (`src/services/stripe/stripe-config.service.ts`)**: Blocks `sk_live_`, `pk_live_`, `rk_live_`, `whsec_live_`, and `STRIPE_MODE=live`. Defaults gracefully to `OFFLINE_DEMO_MODE` when keys are absent. Requires setting `APP_URL` to the deployed `https://` origin so Stripe Checkout callbacks return accurately.
- **Health Check Gap Found**: No `/api/health` endpoint existed for Render readiness probing — must add `GET /api/health` verifying server & database connectivity without exposing secrets.
- **Demo Accounts Note**: Seeded accounts in `prisma/seed.ts` are intended for demonstration/evaluation. Seed only if desired for demo environments, and restrict/disable public demo hints before onboarding real customer studios.
- **Rate Limiting Note**: `src/lib/security/rate-limit.ts` uses an in-memory `Map`, suitable for a single Render web service instance. Horizontal multi-instance scaling would later require Redis-backed rate limiting.
