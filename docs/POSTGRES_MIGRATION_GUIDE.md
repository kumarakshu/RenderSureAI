# RenderSure AI — PostgreSQL Migration Guide

## Why Migration to PostgreSQL Is Recommended for Render

Render web service filesystems are ephemeral: on free/standard web services without a paid persistent disk, any local SQLite file (`data/rendersure.db`) is reset whenever Render restarts, scales, or redeploys the container. Moving production persistence to **Render Managed PostgreSQL** preserves all companies, users, sessions, rendering jobs, quotes, usage metering, invoices, payments, SLA cases, compensations, and audit logs across deployments.

## Dual-Schema Architecture (Non-Destructive)

To avoid breaking existing local Windows development or deleting the local SQLite database and its four existing migrations:

| Target | Prisma Schema | Migrations Folder | Use Case |
| :--- | :--- | :--- | :--- |
| Local SQLite (unchanged) | `prisma/schema.prisma` | `prisma/migrations/` (4 SQLite migrations) | Local dev (`npm run dev`, `npm test`, `npm run db:seed`) |
| Production PostgreSQL | `prisma/postgres/schema.prisma` | `prisma/postgres/migrations/20261212073000_init_postgres/` | Render deployment (`build:render`, `start:render`) |

### Key Design Decisions
1. **Identical 26 Models**: `prisma/postgres/schema.prisma` preserves all 26 models, relations, indexes, unique constraints, and minor-unit integer currency fields identically to `prisma/schema.prisma`, changing only `datasource db { provider = "postgresql" }`.
2. **Dialect-Safe Database Helper**: `src/lib/db.ts` checks `isSqliteDatabaseUrl()` before issuing SQLite `PRAGMA` statements (`journal_mode = WAL`, `busy_timeout = 5000`, `foreign_keys = ON`). When `DATABASE_URL` begins with `postgresql://` or `postgres://`, `ensureSqliteHardened()` and `verifySqlitePragmas()` skip SQLite `PRAGMA` queries safely.
3. **Why Existing SQLite Migrations Cannot Be Reused Directly**:
   - `prisma/migrations/migration_lock.toml` specifies `provider = "sqlite"`.
   - `prisma/migrations/20261212054611_init/migration.sql` contains SQLite `DATETIME` column definitions rather than PostgreSQL `TIMESTAMP(3)`.
   - Placing `schema.prisma` and `migrations/` inside `prisma/postgres/` guarantees `prisma migrate deploy --schema=prisma/postgres/schema.prisma` reads `prisma/postgres/migrations/` (`provider = "postgresql"`) and never touches `prisma/migrations/`.

---

## Deploying Fresh Schema + Seed to PostgreSQL

When provisioning a brand-new Render PostgreSQL database:

1. Point `DATABASE_URL` (temporarily in a secure shell or inside Render Web Service Shell) to the PostgreSQL database (`?sslmode=require` for external connections; internal Render URL within Render):
   ```bash
   npx prisma generate --schema=prisma/postgres/schema.prisma
   npx prisma migrate deploy --schema=prisma/postgres/schema.prisma
   ```
2. Optional demo seed (creates demo companies, 4 RBAC demo users, GPU clusters, sample jobs, quotes, invoices, SLA policies, and demo scenarios idempotently):
   ```bash
   npm run db:seed
   ```
   > **Important**: Demo accounts use documented demo credentials (`docs/DEMO_CREDENTIALS.md`). For public environments, rotate or remove demo user passwords or restrict registration/demo visibility appropriately.

---

## Non-Destructive Data Migration Strategy (SQLite -> PostgreSQL)

If you want to carry existing data from a local `data/rendersure.db` into PostgreSQL **without** modifying or deleting `data/rendersure.db`:

1. **Back up local SQLite first** (read-only copy):
   ```powershell
   Copy-Item data\rendersure.db data\rendersure.db.backup
   ```
2. **Apply PostgreSQL schema migrations cleanly** against the empty target PostgreSQL database:
   ```bash
   npx prisma generate --schema=prisma/postgres/schema.prisma
   npx prisma migrate deploy --schema=prisma/postgres/schema.prisma
   ```
3. **Transfer rows in dependency order** (so foreign keys remain valid):
   - Tier 1 (independent roots): `Company`, `SystemSetting`, `SLAPolicy`, `GPUCluster`, `DemoScenario`, `StripeWebhookEvent`
   - Tier 2 (company/cluster children): `User`, `Notification`, `GPUResource`, `GPUCapacitySnapshot`, `StripeCustomer`, `AuditLog`
   - Tier 3 (auth & job graph): `Session`, `RenderingJob`, `RenderingAsset`, `RenderingQuote`, `QuoteLineItem`, `CapacityReservation`, `JobEvent`, `RenderingUsage`, `UsageMeterEvent`
   - Tier 4 (billing, SLA, compensation): `Invoice`, `InvoiceLineItem`, `SLACase`, `Compensation`, `Payment`
4. **Verify row counts** across both SQLite and PostgreSQL before switching traffic. Never run `prisma migrate reset` on a production database.

---

## Automated Verification Commands

```powershell
# Validate SQLite schema
npx prisma validate --schema=prisma/schema.prisma

# Validate PostgreSQL schema (requires a postgresql:// URL string for format validation)
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/rendersure?schema=public"
npx prisma validate --schema=prisma/postgres/schema.prisma
```
