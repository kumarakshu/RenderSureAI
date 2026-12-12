# RenderSure AI — Final Pre-Deployment Safety Audit & Checklist

**Recommendation:** **SAFE TO PUSH** *(to GitHub for Render deployment; review the 30-day Free PostgreSQL expiration notice and complete the manual Render steps below before going live)*

> **Audit Scope & Safety:** Performed read-only Git/secret verification, automated validation, test suite (`42/42` pass), TypeScript typecheck, ESLint, and Next.js production webpack build. Zero GitHub pushes, zero Render deployments, and zero destructive modifications to `data/rendersure.db` or `prisma/migrations/*` were performed.

---

## 1. Critical Issues Caught & Fixed During This Audit

1. **PostgreSQL Migrations Directory Resolution (`prisma/postgres/`)**:
   - **Found:** Keeping `schema.postgres.prisma` directly inside `prisma/` alongside SQLite's `prisma/migrations/` would cause `prisma migrate deploy --schema=prisma/...` to read `prisma/migrations/migration_lock.toml` (`provider = "sqlite"`) and fail against PostgreSQL.
   - **Fixed:** Moved PostgreSQL schema and migrations into an isolated directory (`prisma/postgres/schema.prisma` + `prisma/postgres/migrations/20261212073000_init_postgres/migration.sql`) and updated `package.json` (`prisma:generate:pg`, `db:deploy:pg`, `build:render`, `start:render`) and `tests/phase7/deployment-readiness.test.ts`.
2. **Render Build `NODE_ENV=production` Skipping `devDependencies` (`render.yaml`)**:
   - **Found:** `render.yaml` sets `NODE_ENV=production`, which causes `npm ci` to skip `devDependencies` (`prisma`, `typescript`, `tailwindcss`, `@tailwindcss/postcss`, `@types/*`) needed by `npm run build:render` and `start:render`.
   - **Fixed:** Updated `render.yaml` `buildCommand` to `npm ci --include=dev && npm run build:render`.
3. **Env File Ignore Hardening (`.gitignore`)**:
   - **Fixed:** Updated `.gitignore` to ignore `.env` and `.env.*` while explicitly keeping `!.env.example` and `!.env.production.example`.

---

## 2. Deployment Safety Checklist (Checks 1–10)

| # | Audit Check | Status | Verification Evidence |
| :--- | :--- | :--- | :--- |
| 1 | `git status` & inspect all changed/untracked files | **PASS** | Inspected all modified and untracked files via `git status --short`; only source, tests, docs, `render.yaml`, `prisma/postgres/`, and `.env.production.example` are stageable. |
| 2 | `.env`, secrets, SQLite DBs, `/data/`, `/storage/` excluded | **PASS** | `git check-ignore -v .env .env.production data/rendersure.db storage/` confirmed all ignored; `git ls-files` and `Select-String` found zero tracked DB files or leaked `sk_`/`pk_`/`whsec_` keys. |
| 3 | `.env.production.example` contains placeholders only | **PASS** | Verified lines 1–38: only placeholder strings (`CHANGE_ME`, `REPLACE_WITH_64_HEX_CHAR_RANDOM_SECRET`, `sk_test_REPLACE_ME`, commented optional Stripe vars). |
| 4 | `render.yaml` commands match existing `package.json` scripts | **PASS** | Verified in unit test + file inspection: `npm ci --include=dev && npm run build:render`, `npm run start:render`, and `healthCheckPath: /api/health` exist in `package.json`. |
| 5 | PostgreSQL Prisma Client uses `prisma/postgres/schema.prisma` | **PASS** | `package.json` `prisma:generate:pg` and `build:render` both pass `--schema=prisma/postgres/schema.prisma`; schema validated via `npx prisma validate`. *(Live Render Linux build executes generation against PostgreSQL.)* |
| 6 | PostgreSQL migration isolated from SQLite `prisma/migrations/` | **PASS** | `prisma/postgres/schema.prisma` resolves `prisma/postgres/migrations/` (`provider = "postgresql"`, PostgreSQL `TIMESTAMP(3)` DDL), leaving all 4 SQLite migrations in `prisma/migrations/` untouched. |
| 7 | Production build & start use PostgreSQL Prisma Client | **PASS** | `build:render` generates Prisma Client from `prisma/postgres/schema.prisma` before `next build --webpack`; `start:render` runs `next start -H 0.0.0.0`. Local webpack build (`52/52` pages) passed; Render Linux PG build verifies on first deploy (`NEEDS MANUAL VERIFICATION` on Render). |
| 8 | Migrations run safely before app starts without reset/seed | **PASS** | `start:render` runs `prisma migrate deploy --schema=prisma/postgres/schema.prisma && next start -H 0.0.0.0` — never calls `migrate reset`, `db push --force-reset`, or automatic `db:seed`. **Actual execution against live PostgreSQL:** `NEEDS MANUAL VERIFICATION` on Render. |
| 9 | `/api/health` reports actual DB dialect & fails safely when DB down | **PASS** | Inspected `src/app/api/health/route.ts`: returns HTTP `200` with `dialect: isSqliteDatabaseUrl() ? "sqlite" : "postgresql"`, or HTTP `503` `{ status: "error", database: "disconnected" }` in `catch`. Tested `200` path in `deployment-readiness.test.ts` and live production `next start`; `503` verified by code inspection. |
| 10 | Zero paid API, paid AI, real Stripe, or physical GPU required | **PASS** | Scanned `src/` for external `fetch(` and AI SDKs — zero paid external APIs exist. `CopilotService` is deterministic/local, `LocalRenderSimulator` is software simulation, and `StripeConfigurationService` defaults to `OFFLINE_DEMO_MODE` while rejecting `sk_live_`/`pk_live_`. |

---

## 3. Zero-Budget & Render PostgreSQL Expiration Analysis

| Resource | Render Plan (`render.yaml`) | Cost | Limits & Expiration Behavior |
| :--- | :--- | :--- | :--- |
| **PostgreSQL (`rendersure-postgres`)** | `plan: free` | **$0/mo** | **NOT permanently free.** Render Free PostgreSQL expires **30 days** after creation, is immediately suspended/inaccessible, enters a **14-day grace period** (upgrade required to recover), and is **permanently deleted** afterward. Includes 1 GB storage, 100 connections, no automated backups. Paid Postgres tiers start around **\$6–\$7/month**. |
| **Web Service (`rendersure-ai`)** | `plan: free` | **$0/mo** | Spins down after ~15 minutes of inactivity (30–60s cold start on first request) and shares Render's 750 free instance hours/month per workspace. |

**Recommendation for Hackathon / Long-Term Usage:** Safe and $0 for a 30-day hackathon/evaluation window. Export data or upgrade PostgreSQL before Day 30 if keeping persistent production state beyond the free window.

---

## 4. Verification Runs Recorded After Final Edits

- `npx prisma validate --schema=prisma/schema.prisma`: **PASS**
- `npx prisma migrate status --schema=prisma/schema.prisma`: **PASS** (4 SQLite migrations, up to date)
- `npx prisma validate --schema=prisma/postgres/schema.prisma` (with `postgresql://` URL): **PASS**
- `npm test` (isolated `data/test-deploy.db`, cleaned up afterward): **PASS** (`42 pass, 0 fail, 0 skipped`)
- `npm run typecheck` (`tsc --noEmit`): **PASS**
- `npm run lint` (`eslint`): **PASS**
- `npm run build` (`next build --webpack`): **PASS** (`52/52` static pages + dynamic API routes including `/api/health`)

---

## 5. Exact Commands for You to Run Locally Before Pushing

```powershell
# 1. Confirm no private/env/db files appear in git status
git status

# 2. Verify private files remain ignored
git check-ignore -v .env .env.production data/rendersure.db storage/

# 3. Re-validate both schemas (optional sanity check)
npx prisma validate --schema=prisma/schema.prisma
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/rendersure?schema=public"
npx prisma validate --schema=prisma/postgres/schema.prisma

# 4. Run typecheck, lint, tests, and build if you modify anything further
npm run typecheck
npm run lint
npm test
npm run build
```

> **Note:** Do **not** run `npx prisma generate --schema=prisma/postgres/schema.prisma` permanently in your local Windows dev folder unless you intend to connect locally to PostgreSQL; if `prisma generate` hits `EPERM` on Windows while `npm run dev` is open, stop the running dev server first.

---

## 6. Manual Steps Required on Render (NEEDS MANUAL VERIFICATION)

1. Push the approved branch to GitHub (`git add ...`, `git commit ...`, `git push`).
2. Create the Blueprint (from `render.yaml`) or manual PostgreSQL + Node Web Service in Render Dashboard.
3. Set `APP_URL` to your assigned `https://<your-service>.onrender.com` URL.
4. Confirm Render deploy logs show `prisma migrate deploy --schema=prisma/postgres/schema.prisma` applying `20261212073000_init_postgres` cleanly.
5. Verify `GET https://<your-service>.onrender.com/api/health` returns `200 OK` with `"dialect": "postgresql"` and `"database": "connected"`.
6. *(Optional)* Run `npm run db:seed` once in Render Web Service Shell if you want seeded demo studios/accounts loaded; otherwise register a fresh account at `/register`.
7. *(Optional)* If enabling Stripe Test Mode, set `PAYMENT_MODE=STRIPE_TEST`, `STRIPE_SECRET_KEY=sk_test_...`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...`, `STRIPE_WEBHOOK_SECRET=whsec_...`, add webhook `https://<your-service>.onrender.com/api/webhooks/stripe`, and trigger a Render rebuild/redeploy.
