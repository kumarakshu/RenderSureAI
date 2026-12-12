# RenderSure AI — SLA Monitoring & Analytics Guide (Phase 5)

## Evaluation Rules (`SLACalculationService`)
- `STANDARD` lane: 30-minute policy grace period.
- `PRIORITY` lane: 15-minute policy grace period.
- `RUSH` lane: 5-minute policy grace period.
- Active jobs (`QUEUED`, `SCHEDULED`, `RENDERING`) with more than 15 minutes remaining stay `MONITORING` (never falsely marked breached while queued or running before cutoff).
- Active jobs within 15 minutes of `promisedDeliveryAt` become `AT_RISK`.
- Completed jobs finished on or before `promisedDeliveryAt + graceMinutes` become `MET` (`delayMinutes = 0`, `creditPct = 0`).
- Jobs completing or passing `promisedDeliveryAt + graceMinutes` become `BREACH_DETECTED` with captured `breachEvidenceJson`.

## Database Analytics (`SLAReportingService`)
- Real SQLite aggregations in UTC (`timezone: "UTC"`):
  - Eligible job count, `MET` count, `AT_RISK` count, breached count
  - Compliance percentage (`onTime / (onTime + breached)`)
  - Average breach delay in minutes
  - Pending compensation exposure (`PENDING_REVIEW`, `APPROVED`) vs `APPLIED` demo credits
  - `breachTrendsByDate`, `performanceByLane`, and `performanceByCompany`
- Displayed with real Recharts components (`SLATrendChart`, `LaneComplianceChart`) and explicit empty states in `/dashboard/sla` and `/admin/sla`.
