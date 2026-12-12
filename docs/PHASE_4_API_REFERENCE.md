# RenderSure AI — Phase 4 API Reference

All endpoints enforce Zod input validation, `HttpOnly` session authentication, RBAC, and strict server-derived `companyId` isolation.

## Customer Endpoints
| Method & Path | Purpose | Auth / Scope |
| :--- | :--- | :--- |
| `POST /api/rendering/estimate` | Dry-run compute, Deadline Guarantee feasibility & pricing preview | Authenticated (`companyId` currency) |
| `GET /api/rendering/jobs` | List studio rendering jobs | Authenticated (`companyId`) |
| `POST /api/rendering/jobs` | Create job (`DRAFT`) and generate quote (`QUOTED` / `REJECTED_INFEASIBLE`) | Authenticated (`companyId`) |
| `GET /api/rendering/jobs/[id]` | Inspect job, quotes, reservations, events & usage | Authenticated (`companyId`) |
| `POST /api/rendering/jobs/[id]/quote` | Generate fresh quote for `DRAFT`/`QUOTED` job | Authenticated (`companyId`) |
| `POST /api/rendering/jobs/[id]/accept-quote` | Accept quote, reserve GPU capacity atomically & schedule job | Authenticated (`companyId`) |
| `POST /api/rendering/jobs/[id]/pause` | Pause job and release reserved simulated GPUs | Authenticated (`companyId`) |
| `POST /api/rendering/jobs/[id]/resume` | Re-queue paused job and recalculate queue order | Authenticated (`companyId`) |
| `POST /api/rendering/jobs/[id]/cancel` | Cancel job and release all capacity reservations | Authenticated (`companyId`) |
| `POST /api/rendering/jobs/[id]/tick` | Advance local render simulation batch on own job | Authenticated (`companyId`) |
| `GET /api/rendering/quotes` | List studio quotes and itemized breakdowns | Authenticated (`companyId`) |
| `GET /api/rendering/quotes/[id]` | Get single quote snapshot | Authenticated (`companyId`) |
| `GET /api/rendering/usage` | Get estimated vs. actual simulated compute summary | Authenticated (`companyId`) |

## Infrastructure Endpoints
| Method & Path | Purpose | Auth / Scope |
| :--- | :--- | :--- |
| `GET /api/infrastructure/capacity` | Global simulated GPU pool utilization summary | Authenticated |
| `GET /api/infrastructure/clusters` | List simulated clusters & GPU nodes | Authenticated |

## Admin Endpoints (`ADMIN_OPERATOR` / `SUPER_ADMIN`)
| Method & Path | Purpose | Auth / Scope |
| :--- | :--- | :--- |
| `GET /api/admin/rendering/queue` | List global queue ordered by anti-starvation priority score | Admin RBAC |
| `GET /api/admin/rendering/jobs` | Cross-tenant rendering job explorer | Admin RBAC |
| `POST /api/admin/rendering/jobs/[id]/retry` | Retry failed job (`retryCount < maxRetries`) | Admin RBAC |
| `POST /api/admin/rendering/tick` | Execute queue/job simulation tick (or inject `simulateFailure`) | Admin RBAC |
| `GET / POST /api/admin/infrastructure/capacity` | Read simulated capacity or capture `GPUCapacitySnapshot` | Admin RBAC |
| `GET / PATCH /api/admin/infrastructure/clusters` | List clusters or toggle `HEALTHY`/`DEGRADED`/`MAINTENANCE`/`OFFLINE` | Admin RBAC |
