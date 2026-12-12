# RenderSure AI

### Render Smarter. Price Fairer. Deliver On Time.

**An intelligent GPU rendering cost optimization, usage-based billing, and deadline assurance platform for VFX studios, 3D artists, animation teams, and architectural visualization professionals.**

RenderSure AI helps rendering studios understand GPU costs before accepting a job, optimize resource allocation, schedule rendering workloads efficiently, track usage, and manage transparent billing — all from one platform.

> Built for the **Make it Count Hackathon — Stripe × The Product Folks, Gurugram**  
> **Track:** Usage-Based

---

## 🚀 The Problem

GPU rendering is an essential part of modern creative production, but managing rendering infrastructure can be expensive and unpredictable.

Studios and independent creators often face challenges such as:

- **Unpredictable GPU costs:** Rendering expenses are difficult to estimate before a job begins.
- **Inefficient resource utilization:** GPU capacity may remain underutilized while other jobs wait in queues.
- **Deadline uncertainty:** A studio may accept a rendering job without knowing whether its available capacity can meet the delivery deadline.
- **Expensive priority rendering:** Poor scheduling decisions can force teams to pay for costly rush processing.
- **Fragmented billing:** GPU usage, invoices, payments, and SLA commitments can be difficult to manage together.

These problems affect profitability, delivery commitments, and client trust.

## 💡 Our Solution

**RenderSure AI brings GPU cost estimation, resource optimization, deadline feasibility, job scheduling, usage metering, and billing into a unified platform.**

Before a rendering job is accepted, the platform evaluates available capacity, estimated workload, pricing, and delivery deadlines.

It helps users make informed decisions:

- How much will this rendering job cost?
- Can the job be completed before the deadline?
- Is a priority or rush option necessary?
- Is there a more cost-efficient scheduling option?
- How much GPU usage has been consumed?
- What should the client be billed?

The goal is simple: **reduce unnecessary GPU rendering expenses while improving delivery reliability.**

---

## ✨ Key Features

### 1. GPU Cost Estimation & Optimization

Estimate rendering costs before accepting a job.

- Three pricing lanes: Standard, Priority, and Rush.
- Transparent cost breakdowns.
- Usage-based billing calculations.
- Resource-aware pricing.
- Cost-conscious scheduling decisions.
- Configurable pricing and margin controls.

RenderSure AI aims to reduce unnecessary spending by helping studios avoid avoidable rush costs and make better use of available GPU capacity.

### 2. Deadline Guarantee Engine

One of the core differentiators of RenderSure AI.

The engine evaluates whether a rendering job can realistically meet its requested deadline before acceptance.

Every job receives one of three feasibility classifications:

| Status     | Meaning                                                |
| ---------- | ------------------------------------------------------ |
| FEASIBLE   | Estimated completion is within the requested deadline. |
| AT_RISK    | The deadline may be difficult to meet.                 |
| INFEASIBLE | Available capacity cannot meet the requested deadline. |

This helps studios make better commitments instead of accepting jobs blindly.

### 3. Intelligent Rendering Scheduler

The scheduling engine evaluates available capacity and job requirements.

- GPU capacity scanning.
- Queue position and waiting-time estimation.
- Estimated completion time.
- Priority-aware scheduling.
- Capacity reservations.
- Deadline-aware job acceptance.
- Resource allocation tracking.

### 4. GPU Cluster Management

Monitor GPU infrastructure through an administrative dashboard.

- GPU cluster overview.
- Resource capacity monitoring.
- Utilization indicators.
- Temperature and resource status indicators.
- Active rendering job visibility.
- Capacity management.

### 5. Usage-Based Billing

Track rendering usage and convert it into transparent billing records.

- Usage metering.
- Invoice generation.
- Invoice balance tracking.
- Payment history.
- Billing reconciliation.
- Customer-specific billing records.

### 6. SLA Monitoring & Compensation

Help studios monitor service commitments.

- SLA monitoring.
- Breach detection.
- SLA reports.
- Compensation workflows.
- Administrative review and tracking.

### 7. Stripe Test Mode Integration

RenderSure AI includes a payment architecture designed around Stripe Test Mode.

- Test-mode checkout integration.
- Server-side invoice balance calculation.
- Webhook signature verification.
- Duplicate webhook event protection.
- Payment status tracking.
- Offline Demo Mode fallback.

**No live payment processing is enabled.** The application rejects live Stripe credentials and supports an offline demo payment workflow.

### 8. RenderSure Copilot

A built-in rule-based assistant that helps users understand platform information.

It provides deterministic, read-only assistance for relevant rendering, scheduling, billing, and operational questions.

It does not depend on a paid external AI API.

### 9. Customer & Admin Dashboards

**Customer Dashboard**

- Rendering job overview.
- New job creation.
- Job status and progress.
- Invoices and billing.
- SLA protection.
- Copilot.
- Account settings.

**Admin Dashboard**

- Platform overview.
- Rendering job management.
- GPU cluster management.
- Billing administration.
- SLA and compensation management.
- Audit logs.
- Demo controls.

---

## 🧠 How It Works

```mermaid
flowchart TD
    A[Customer Creates Rendering Job] --> B[Job Requirements & Deadline]
    B --> C[GPU Capacity Evaluation]
    C --> D[Cost Estimation]
    D --> E[Deadline Guarantee Engine]
    E --> F{Feasibility Check}
    F -->|FEASIBLE| G[Reserve Capacity]
    F -->|AT_RISK| H[Show Risk to Customer]
    F -->|INFEASIBLE| I[Reject or Reconsider Schedule]
    G --> J[Rendering Queue]
    J --> K[Usage Tracking]
    K --> L[Invoice Generation]
    L --> M[Payment or Offline Demo Settlement]
    M --> N[SLA Monitoring & Reporting]
```

### Example Workflow

1. A 3D artist submits a rendering job.
2. RenderSure AI evaluates the job requirements.
3. The pricing engine estimates the expected cost.
4. The Deadline Guarantee Engine checks capacity and deadline feasibility.
5. The scheduler calculates queue position and expected completion.
6. The job is processed by the rendering simulation.
7. Usage is tracked and billing records are generated.
8. The customer can review invoices and payment status.

---

## 💰 Why Usage-Based?

Traditional flat pricing can make it difficult to understand the actual cost of rendering workloads.

RenderSure AI focuses on usage-based pricing, where rendering consumption is measured and translated into understandable billing.

The platform supports three pricing lanes:

| Pricing Lane | Intended Use                                       |
| ------------ | -------------------------------------------------- |
| Standard     | Cost-conscious rendering workloads                 |
| Priority     | Jobs requiring faster scheduling                   |
| Rush         | Time-sensitive workloads requiring higher priority |

This approach helps studios understand the relationship between resource consumption, scheduling priority, and rendering expenses.

**Our objective:** Better GPU utilization, more transparent pricing, and fewer unnecessary rendering expenses.

---

## 🏗️ Technology Stack

| Layer               | Technologies                             |
| ------------------- | ---------------------------------------- |
| Frontend            | Next.js 16, React 19, TypeScript         |
| Styling             | Tailwind CSS v4                          |
| UI & Motion         | Motion, Lucide React                     |
| Charts              | Recharts                                 |
| Backend             | Next.js API Routes                       |
| Database            | Prisma ORM, SQLite locally               |
| Production Database | PostgreSQL                               |
| Authentication      | Scrypt password hashing, secure sessions |
| Validation          | Zod                                      |
| Payments            | Stripe Test Mode                         |
| Testing             | Project test suite                       |
| Deployment Target   | Render Node.js Web Service               |

### Architecture

RenderSure AI follows a modular monolith architecture.

Its backend is organized into services responsible for:

- Authentication and authorization.
- Studio and tenant management.
- Pricing calculations.
- GPU capacity management.
- Rendering job scheduling.
- Deadline feasibility.
- Usage metering.
- Billing and invoicing.
- Payment processing.
- SLA monitoring.
- Compensation workflows.
- Audit logging.
- Copilot assistance.

---

## 🔐 Security & Reliability

Security is an important part of RenderSure AI.

Implemented safeguards include:

- Password hashing using `crypto.scrypt`.
- Secure, hashed session tokens.
- HttpOnly session cookies.
- Secure cookie enforcement in production.
- Role-based access control.
- Tenant isolation.
- Server-side validation.
- Audit logging.
- Stripe webhook signature verification.
- Webhook event deduplication.
- Protection against live Stripe credentials.
- Production health endpoint.

The application is designed to prevent one studio from accessing another studio's protected data.

---

## 🖥️ Demo & Current Implementation

RenderSure AI includes a local rendering simulator to demonstrate the platform's scheduling and usage workflows.

**Important technical clarification:**

The current implementation simulates rendering execution, GPU utilization, temperature, and frame progress through software.

It does not currently execute real rendering workloads on physical GPUs or connect to external GPU cloud infrastructure.

Similarly, RenderSure Copilot uses deterministic, rule-based logic rather than a paid external LLM API.

This allows the core product workflows to be demonstrated without requiring paid GPU infrastructure or AI services.

---

## ⚙️ Getting Started

### Prerequisites

- Node.js compatible with the project's Next.js requirements.
- npm.
- Git.

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd rendersure-ai
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a local `.env` file using the project's environment template.

For a local SQLite development setup, configure the database URL and required application secrets according to `.env.production.example` and the project's environment documentation.

Example:

```env
DATABASE_URL="file:./data/rendersure.db"
NODE_ENV="development"
PAYMENT_MODE="OFFLINE_DEMO"
STRIPE_MODE="test"
```

Generate your own secure session and demo secrets locally. Do not commit `.env` or share secret keys publicly.

### 4. Generate the Prisma Client

```bash
npx prisma generate --schema=prisma/schema.prisma
```

### 5. Apply local database migrations

```bash
npx prisma migrate deploy --schema=prisma/schema.prisma
```

### 6. Seed demo data

```bash
npm run db:seed
```

### 7. Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

_Note: Use the exact environment and database setup documented in the repository. Local SQLite and production PostgreSQL use separate Prisma schemas and migration histories._

---

## ☁️ Deployment

RenderSure AI is prepared for deployment as a full Next.js Node.js Web Service.

The repository includes:

- `render.yaml`
- PostgreSQL Prisma schema.
- PostgreSQL baseline migration.
- Production environment template.
- Render deployment guide.
- PostgreSQL migration guide.
- Health check endpoint.

### Render Configuration

| Setting             | Value                            |
| ------------------- | -------------------------------- |
| Runtime             | Node                             |
| Build Command       | `npm ci && npm run build:render` |
| Start Command       | `npm run start:render`           |
| Health Check        | `/api/health`                    |
| Production Database | PostgreSQL                       |

Production deployment requires a properly provisioned PostgreSQL database and the corresponding environment variables.

**Deployment status:** Deployment readiness has been prepared and locally tested. A live public deployment and live PostgreSQL migration should only be claimed after they have been successfully verified.

---

## 🧪 Testing & Quality Checks

The latest reported local validation results:

| Check                               | Result       |
| ----------------------------------- | ------------ |
| SQLite Prisma schema validation     | Passed       |
| PostgreSQL Prisma schema validation | Passed       |
| Prisma Client generation            | Passed       |
| SQLite migration status             | Passed       |
| Automated tests                     | 41/41 Passed |
| TypeScript typecheck                | Passed       |
| ESLint                              | Passed       |
| Production build                    | Passed       |
| Local production server             | Passed       |
| Local health endpoint               | HTTP 200     |

PostgreSQL migration execution against a live production database remains a deployment-time verification step.

---

## 🌱 Zero-Budget Philosophy

RenderSure AI is designed to demonstrate its core workflows without depending on paid AI APIs or physical GPU infrastructure.

The project supports:

- Local development.
- Offline Demo Mode.
- Rule-based Copilot.
- Software-based rendering simulation.
- Stripe Test Mode architecture.

Hosting and database providers may have free-tier limits, expiry conditions, or resource restrictions. A permanently free production deployment is not guaranteed.

---

## 🔮 Future Roadmap

Potential future improvements include:

- Integration with real GPU cloud providers.
- Actual GPU telemetry and hardware monitoring.
- Real distributed rendering workers.
- More advanced GPU workload optimization.
- Predictive rendering cost estimation.
- Historical GPU utilization analytics.
- Advanced scheduling optimization.
- Production-grade SLA integrations.
- Additional payment and billing options.

---

## 🎯 Our Vision

Rendering should not be financially unpredictable.

Studios should be able to estimate costs, understand GPU usage, select efficient scheduling options, and make delivery commitments with confidence.

RenderSure AI aims to make GPU rendering more transparent, cost-efficient, and deadline-aware.

**Render Smarter. Price Fairer. Deliver On Time.**

---

## 🏆 Hackathon

**Make it Count — Stripe × The Product Folks**  
**Location:** Gurugram, India  
**Track:** Usage-Based  
**Project:** RenderSure AI

Built to demonstrate how usage-based pricing, transparent billing, resource optimization, and deadline-aware scheduling can improve GPU rendering operations.

---

## 📄 License

Choose and add an appropriate open-source license before publicly distributing this project. Until then, all rights are reserved by the project owner.
