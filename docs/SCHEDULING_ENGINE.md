# RenderSure AI — Deadline Guarantee & Scheduling Engine Blueprint

## 1. Mission of the Deadline Guarantee Engine

The **Deadline Guarantee Engine** is RenderSure AI's signature competitive moat. Unlike legacy farms that accept every job into an unbounded queue, RenderSure AI mathematically proves delivery feasibility *before* accepting payment or locking resources.

### Four Hard Invariants
1. **No Impossible Guarantees**: If `earliestProjectedCompletionAt > requestedDeadlineAt`, the request **must** be rejected (`REJECTED_INFEASIBLE`) with a clear explanation and alternative slots.
2. **No Double Booking**: Two active or confirmed `CapacityReservation` windows may never overlap on the same `GPUResource`. Enforced inside atomic Prisma `$transaction` blocks.
3. **No Hidden Pricing Changes**: Once a quote is locked and paid, `totalMinor` for the quoted scope cannot silently inflate due to RenderSure queue congestion.
4. **No Unverified Financial Action**: SLA breach detection (`SLACase`) and compensation calculation (`Compensation`) require deterministic policy verification before issuing credits.

---

## 2. Scheduling & Feasibility Workflow Diagram

```mermaid
flowchart TD
    START["Job Specs + requestedDeadlineAt + Lane"] --> CLUSTER["Filter HEALTHY GPUClusters supporting Lane & VRAM"]
    CLUSTER -->|"0 Eligible Clusters"| FAIL_NO_HW["Reject: No healthy cluster available"]
    CLUSTER -->|"Clusters Found"| ALLOC["Compute Parallel Node Cap (maxNodes)"]
    ALLOC --> SCAN["Scan GPUResource availability & existing HELD/CONFIRMED/ACTIVE reservations"]
    SCAN --> SIM_SLOT["Find earliest contiguous/packable slots for estimatedGpuMinutes"]
    SIM_SLOT --> ETA["Compute projectedDeliveryAt = max(slotEnd) + queueSetup + safetyBuffer"]
    ETA --> GATE{"projectedDeliveryAt <= requestedDeadlineAt ?"}
    GATE -->|"YES"| FEASIBLE["FEASIBLE: Return slot plan -> Generate Locked Quote"]
    GATE -->|"NO"| ALT["Search Faster Lane (PRIORITY/RUSH) & Earliest Achievable Timestamp"]
    ALT --> REJECT["REJECTED_INFEASIBLE: Return exact bottleneck + alternative options"]
```

---

## 3. Deterministic Feasibility Algorithm

### 3.1 Inputs
- `estimatedGpuMinutes` (from `PricingService` / Compute Estimator)
- `lane`: `STANDARD` | `PRIORITY` | `RUSH`
- `requestedDeadlineAt`: target UTC timestamp
- `requiredVramGb`: derived from resolution/engine (`24 GB` standard, `48 GB` for 4K+ / heavy scenes)

### 3.2 Parallelism & Wall-Clock Duration
A job of $M$ GPU-minutes can be distributed across $k$ GPU nodes (subject to frame count and lane concurrency cap):
- Max concurrency caps:
  - `STANDARD`: up to `min(totalFrames, 4)` GPUs
  - `PRIORITY`: up to `min(totalFrames, 8)` GPUs
  - `RUSH`: up to `min(totalFrames, 16)` GPUs
- Effective wall-clock render minutes on $k$ nodes with cluster `speedMultiplier` $S_c$:
  $$T_{\text{render}}(k) = \left\lceil \frac{\text{estimatedGpuMinutes}}{k \times S_c} \right\rceil$$
- Setup & frame-stitching overhead: $T_{\text{setup}} = 2\text{ min}$.
- Lane scheduling safety buffer:
  - `STANDARD`: `15 min`
  - `PRIORITY`: `10 min`
  - `RUSH`: `5 min`

### 3.3 Slot Finding & Queue Wait Estimation
1. Query all `GPUResource` nodes in eligible `HEALTHY` clusters where `vramGb >= requiredVramGb` and `status NOT IN ('MAINTENANCE', 'OFFLINE')`.
2. Query all `CapacityReservation` records with `status IN ('HELD', 'CONFIRMED', 'ACTIVE')` and `windowEndAt > now()`.
3. For each candidate GPU node, compute its `nextFreeAt` timestamp (`max(now(), max(reservation.windowEndAt))` — accounting for gaps or tail availability).
4. Sort candidate nodes ascending by `nextFreeAt`.
5. Evaluate allocation sizes $k \in \{1 \dots k_{\max}\}$:
   - Selecting the fastest $k$ available nodes yields start time $T_{\text{start}} = \max_{i=1..k}(\text{nextFreeAt}_i)$ (or staggered frame-chunk execution where earlier-free nodes begin immediately!).
   - Queue wait time = $\max(0, \text{minutesBetween}(\text{now}(), \min_i \text{nextFreeAt}_i))$.
   - Projected completion:
     $$\text{projectedDeliveryAt} = T_{\text{start}} + T_{\text{setup}} + T_{\text{render}}(k) + T_{\text{buffer}}$$
6. Choose the smallest $k$ that satisfies $\text{projectedDeliveryAt} \le \text{requestedDeadlineAt}$ (maximizing cluster efficiency while guaranteeing the deadline), or the minimum $\text{projectedDeliveryAt}$ achievable across $k_{\max}$ nodes if infeasible.

### 3.4 Infeasible Deadline Rejection Payload
When `projectedDeliveryAt > requestedDeadlineAt`:
```json
{
  "isFeasible": false,
  "requestedDeadlineAt": "2026-12-12T14:00:00Z",
  "earliestFeasibleAt": "2026-12-12T15:35:00Z",
  "shortfallMinutes": 95,
  "reason": "Job requires 390 GPU-minutes (65 min wall-clock across 6 nodes + 15 min queue wait + 15 min buffer). Cluster US-EAST-VFX has 4 occupied nodes until 14:15 UTC.",
  "alternatives": [
    { "lane": "RUSH", "projectedDeliveryAt": "2026-12-12T13:52:00Z", "feasible": true },
    { "lane": "STANDARD", "projectedDeliveryAt": "2026-12-12T15:35:00Z", "feasible": true }
  ]
}
```

---

## 4. Atomic Capacity Reservation & Double-Booking Prevention

When a customer locks a quote for checkout:
1. Open `prisma.$transaction(async (tx) => { ... })`.
2. Re-verify inside the transaction that for every selected `gpuResourceId`, `tx.capacityReservation.count()` where `status IN ('HELD', 'CONFIRMED', 'ACTIVE')` and `windowStartAt < candidateEnd AND windowEndAt > candidateStart` equals `0`.
3. If count `> 0`, throw `SlotConflictError` and re-run feasibility to pick the next clean slot.
4. Insert `CapacityReservation` with `status = 'HELD'` (`expiresAt = now + 10 min`).
5. Expired `HELD` reservations are periodically swept to `EXPIRED` by the background scheduler loop so abandoned checkouts never leak GPU capacity.

---

## 5. SLA Tracking, Breach Detection & Compensation Eligibility

### 5.1 Active Monitoring
- Every confirmed job has a `SLACase` (`status = 'MONITORING'`) linked to the lane's `SLAPolicy`.
- On each simulator/SLA monitor tick:
  - Remaining buffer = `promisedDeliveryAt - now()`.
  - If remaining buffer `< 15 min` and job is not complete, raise `SLA_AT_RISK` internal flag on `/admin/queue`.
  - If `completedAt <= promisedDeliveryAt + policy.graceMinutes` -> `SLACase.status = 'MET'`.
  - If `now() > promisedDeliveryAt + policy.graceMinutes` (not completed) OR `completedAt > promisedDeliveryAt + policy.graceMinutes` -> `SLACase.status = 'BREACH_DETECTED'`.

### 5.2 Deterministic SLA Policy Tiers (Seeded Defaults)

| Lane | Grace Period | Tier 1 Delay | Tier 1 Credit | Tier 2 Delay | Tier 2 Credit | Max Credit Cap |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`STANDARD`** | `30 min` | `> 30 min` | `15%` | `> 120 min` | `35%` | `50%` |
| **`PRIORITY`** | `15 min` | `> 15 min` | `25%` | `> 60 min` | `50%` | `75%` |
| **`RUSH`** | `5 min` | `> 5 min` | `50%` | `> 30 min` | `100%` | `100%` |

### 5.3 Compensation Eligibility Rules
- **Eligible**: Cluster outage, node crash/OOM retry delay, queue overrun caused by RenderSure infrastructure.
- **Ineligible (Dismissed)**: Customer manually `PAUSED` the job (`pausedDuration >= delayMinutes`) or cancelled mid-render.
- **Verification Gate**: `Compensation` starts in `PENDING_VERIFICATION` and transitions to `APPROVED` -> `ISSUED` only after automated root-cause verification + Admin confirmation on `/admin/sla`.
