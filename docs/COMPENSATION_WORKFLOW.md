# RenderSure AI — Compensation Workflow Guide (Phase 5)

## Operator-Verified State Machine
1. `SLABreachDetectionService` creates or updates a single `SLACase` per `jobId`.
2. When `status === BREACH_DETECTED` and policy `creditPct > 0`, `CompensationService.createPendingFromBreach` idempotently creates one `PENDING_REVIEW` `Compensation` record (`isDemoCredit: true`, labelled `OFFLINE DEMO CREDIT — Pending operator review`).
3. **Human Review Required**: Compensations are NEVER auto-approved or auto-applied. Only users with `COMPENSATION_APPROVE` (`ADMIN_OPERATOR`, `SUPER_ADMIN`) can transition states:
   - `PENDING_REVIEW` -> `APPROVED` (`POST /api/admin/compensation/[id]/approve`)
   - `PENDING_REVIEW` -> `REJECTED` (`POST /api/admin/compensation/[id]/reject`, requires `reason >= 3 chars`)
   - `APPROVED` -> `APPLIED` (`POST /api/admin/compensation/[id]/apply`)
4. Applying a compensation updates `Invoice.creditAppliedMinor` safely within a transaction (moving invoice to `CREDITED` or `PAID` if settled balance reaches `totalMinor`), notifies the tenant, and records an immutable `AuditLog` entry.
