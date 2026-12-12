# RenderSure AI — Phase 4 Automated Test Report

## 1. Execution Scope
All tests execute against an **isolated SQLite database** (`data/test-phase4.db`) migrated cleanly with `prisma migrate deploy`, leaving the development database untouched.

## 2. Test Suites & Coverage (22 / 22 Passing)

### Phase 3 Regression Suite (`tests/phase3/*.test.ts` — 12 tests)
- `password.test.ts`: `scrypt` verification, unique random salts, malformed hash safety, complexity validation (4 tests).
- `auth-rbac.test.ts`: registration, duplicate `409`, login, SHA-256 session tokens, logout/expiry revocation, 4-role RBAC & escalation prevention (3 tests).
- `tenant-isolation.test.ts`: Company A vs Company B isolation across jobs, quotes, invoices, usage, assets, notifications (1 test).
- `database-security.test.ts`: SQLite WAL + FK enforcement, seed idempotency, transaction rollback, invalid tokens, Zod checks, brute-force rate limiting (4 tests).

### Phase 4 Engine Suite (`tests/phase4/*.test.ts` — 10 tests)
- `pricing.test.ts` (4 tests):
  - `STANDARD` / `PRIORITY` / `RUSH` lane pricing & explanations.
  - `18%` minimum margin floor enforcement & integer minor-unit rounding (`EUR`, `USD`).
  - Zero/invalid workload & invalid GPU VRAM tier (`12GB`) rejection.
  - Large 8K workload determinism & client price tampering immunity.
- `deadline.test.ts` (2 tests):
  - `FEASIBLE`, `AT_RISK`, and `INFEASIBLE` outcomes using deterministic `FixedClock`.
  - Cluster outage / capacity shortage rejection.
- `scheduler-concurrency.test.ts` (2 tests):
  - `RUSH > PRIORITY > STANDARD` ordering + anti-starvation aging bonus.
  - Concurrent `Promise.allSettled` reservation race proving 1 succeeds, 1 fails cleanly (`ConflictError`), zero double-booking, and non-negative available capacity.
- `lifecycle-quotes-usage.test.ts` (2 tests):
  - Full lifecycle: create -> quote -> historical snapshot preservation across `SystemSetting` change -> cross-tenant rejection -> accept -> pause/resume -> simulated failure -> admin retry -> complete -> duplicate tick deduplication -> invalid transition rejection -> idempotent usage metering.
  - Quote expiration enforcement when `FixedClock` advances past `expiresAt`.
