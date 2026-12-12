# RenderSure AI — Deadline Guarantee Engine Guide

## 1. Purpose
Implemented in [deadline-guarantee.service.ts](file:///a:/Stripe/src/services/scheduling/deadline-guarantee.service.ts). Evaluates whether a requested delivery timestamp can be honored *before* accepting a quote or reserving GPU capacity.

## 2. Feasibility Outcomes
| Status | Condition | Behavior |
| :--- | :--- | :--- |
| **`FEASIBLE`** | `estimatedCompletionAt <= requestedDeadlineAt` with `>= 10m` spare slack | Quote unlocked for acceptance and atomic reservation. |
| **`AT_RISK`** | `estimatedCompletionAt <= requestedDeadlineAt` with `< 10m` spare slack | Allowed with explicit tight-margin warning. |
| **`INFEASIBLE`** | `estimatedCompletionAt > requestedDeadlineAt` or zero eligible clusters | Rejected (`REJECTED_INFEASIBLE`); suggests `recommendedLane` and `earliestFeasibleAt` without altering `requestedDeadlineAt`. |

## 3. Deterministic Clock Abstraction
`IClock` (`src/lib/clock.ts`) allows unit and integration tests to use `FixedClock` for repeatable time-window and quote-expiration verification.
