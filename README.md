# RenderSure AI

> **"Render Smarter. Price Fairer. Deliver On Time."**

Intelligent GPU scheduling, deadline-aware pricing, and transparent usage billing for international VFX, 3D animation, and architectural visualization studios — built with a **zero-budget local architecture**.

---

## Tech Stack
- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `motion/react`, Lucide React, Recharts
- **Backend & Validation**: Next.js Server Components & Route Handlers, Zod, Node.js `crypto.scrypt` + SHA-256 `HttpOnly` sessions
- **Database**: Local SQLite (`WAL` mode + `foreign_keys = ON`) via Prisma ORM v6 (26 normalized models)

---

## Quick Local Setup

1. **Configure environment**:
   ```powershell
   Copy-Item .env.example .env
   ```
2. **Install dependencies**:
   ```powershell
   npm install
   ```
3. **Initialize & seed SQLite database**:
   ```powershell
   npx prisma generate
   npx prisma migrate dev
   npm run db:seed
   ```
4. **Run automated tests**:
   ```powershell
   npm test
   ```
5. **Start development server**:
   ```powershell
   npm run dev
   ```

See [docs/DEMO_CREDENTIALS.md](docs/DEMO_CREDENTIALS.md) for local demo accounts across all 4 RBAC roles (`CUSTOMER_OWNER`, `CUSTOMER_MEMBER`, `ADMIN_OPERATOR`, `SUPER_ADMIN`).

---

## Documentation Index
- Phase 1 Architecture Blueprints: [docs/PRODUCT_VISION.md](docs/PRODUCT_VISION.md), [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md), [docs/SECURITY_PLAN.md](docs/SECURITY_PLAN.md), [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md)
- Phase 3 Implementation & Guides: [docs/PHASE_3_IMPLEMENTATION.md](docs/PHASE_3_IMPLEMENTATION.md), [docs/AUTHENTICATION_GUIDE.md](docs/AUTHENTICATION_GUIDE.md), [docs/DATABASE_SETUP.md](docs/DATABASE_SETUP.md), [docs/RBAC_AND_TENANT_ISOLATION.md](docs/RBAC_AND_TENANT_ISOLATION.md)

- Phase 4 Rendering Engine Guides: [docs/PHASE_4_IMPLEMENTATION.md](file:///a:/Stripe/docs/PHASE_4_IMPLEMENTATION.md), [docs/PRICING_ENGINE_GUIDE.md](file:///a:/Stripe/docs/PRICING_ENGINE_GUIDE.md), [docs/DEADLINE_GUARANTEE_GUIDE.md](file:///a:/Stripe/docs/DEADLINE_GUARANTEE_GUIDE.md), [docs/RENDERING_SCHEDULER_GUIDE.md](file:///a:/Stripe/docs/RENDERING_SCHEDULER_GUIDE.md), [docs/LOCAL_RENDER_SIMULATOR.md](file:///a:/Stripe/docs/LOCAL_RENDER_SIMULATOR.md), [docs/PHASE_4_API_REFERENCE.md](file:///a:/Stripe/docs/PHASE_4_API_REFERENCE.md), [docs/PHASE_4_TEST_REPORT.md](file:///a:/Stripe/docs/PHASE_4_TEST_REPORT.md)
