# RenderSure AI — Local Database Setup Guide

## 1. Zero-Budget SQLite Configuration
RenderSure AI uses embedded **SQLite** via **Prisma ORM v6** with zero external database hosting required.

- **Database path**: `data/rendersure.db` (configured in `.env` as `DATABASE_URL="file:../data/rendersure.db"` relative to `prisma/schema.prisma`).
- **Git safety**: `data/` and `.env` are excluded via `.gitignore`. Never commit database files or secrets.

---

## 2. Initialization Commands

1. Copy environment template:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Install dependencies & generate Prisma Client:
   ```powershell
   npm install
   npx prisma generate
   ```
3. Apply versioned migrations:
   ```powershell
   npx prisma migrate dev
   ```
4. Run idempotent seed script:
   ```powershell
   npm run db:seed
   ```

---

## 3. SQLite Hardening Verification
On every server startup/request, `ensureSqliteHardened()` in `src/lib/db.ts` executes:
- `PRAGMA journal_mode = WAL;` (allows concurrent readers with writers)
- `PRAGMA busy_timeout = 5000;` (prevents transient `SQLITE_BUSY` failures)
- `PRAGMA foreign_keys = ON;` (strictly enforces relational integrity)
