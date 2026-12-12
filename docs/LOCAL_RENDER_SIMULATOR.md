# RenderSure AI — Local Render Simulator Guide

## 1. Architecture & `IRenderExecutor` Boundary
- Interface: [render-executor.interface.ts](file:///a:/Stripe/src/services/worker/render-executor.interface.ts)
- Implementation: [local-render-simulator.ts](file:///a:/Stripe/src/services/worker/local-render-simulator.ts)
- Orchestrator: [render-worker.service.ts](file:///a:/Stripe/src/services/worker/render-worker.service.ts)
- Progress Helper: [render-progress.service.ts](file:///a:/Stripe/src/services/worker/render-progress.service.ts)

## 2. How the Local Worker Executes
Instead of spawning uncontrolled background processes or paid cloud GPUs, ticks execute deterministically on demand via:
- Customer Job Detail button: **Advance Simulation Tick** (`POST /api/rendering/jobs/[id]/tick`)
- Admin Queue / Overview button: **Run Simulator Tick** (`POST /api/admin/rendering/tick`)
- Programmatic calls: `RenderWorkerService.tickJob(jobId)` or `RenderWorkerService.processQueueTick()`.

## 3. Capabilities & Guarantees
- **Idempotent Ticks**: Terminal jobs (`COMPLETED`, `CANCELLED`) return `deduplicated: true` with `0` extra usage recorded.
- **Usage Metering**: Records `RenderingUsage` (`RENDER_EXECUTION` or `RETRY_COMPUTE`) with unique `idempotencyKey`.
- **Failure Simulation & Retry**: Setting `simulateFailure: true` transitions job to `FAILED`, writes `failureReason`, and releases reserved GPUs. Admins can retry eligible jobs (`retryCount < maxRetries`) via `POST /api/admin/rendering/jobs/[id]/retry`.
- **Simulation Limitations**: No `.blend` scenes or image frames are physically rendered on hardware; progress and compute minutes are deterministic software simulations.
