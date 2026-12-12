# RenderSure AI — Intelligent Rendering Scheduler & Concurrency Guide

## 1. Queue Ordering & Anti-Starvation
Implemented in [rendering-scheduler.service.ts](file:///a:/Stripe/src/services/scheduling/rendering-scheduler.service.ts):
- Base weights: `RUSH = 300`, `PRIORITY = 200`, `STANDARD = 100`.
- Deadline urgency bonus rewards tighter `promisedDeliveryAt` windows.
- **Anti-Starvation Aging**: `+2` priority points per waiting minute (capped at `+250`), ensuring older `STANDARD` jobs eventually outrank fresh arrivals and never starve indefinitely.

## 2. Atomic Reservation & SQLite Concurrency
Implemented in [capacity-reservation.service.ts](file:///a:/Stripe/src/services/gpu/capacity-reservation.service.ts):
- Executes inside `withSqliteRetry(() => prisma.$transaction(...))`.
- Checks overlapping `HELD | CONFIRMED | ACTIVE` windows (`windowStartAt < candidateEnd AND windowEndAt > candidateStart`) before inserting `CapacityReservation`.
- Uses optimistic `version` checks (`updateMany({ where: { id, version } })`) on `RenderingJob` state transitions.
- Releases reservations (`RELEASED` / `CANCELLED`) and restores `GPUResource` nodes to `AVAILABLE` on completion, pause, failure, or cancellation.
