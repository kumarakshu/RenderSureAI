import { ensureSqliteHardened, prisma } from "@/lib/db";
import { withSqliteRetry } from "@/lib/db-retry";
import { systemClock, type IClock } from "@/lib/clock";
import { SLACalculationService } from "@/services/sla/sla-calculation.service";
import { CompensationService } from "@/services/compensation/compensation.service";
import { NotificationService } from "@/services/notifications/notification.service";
import { AuditLogService } from "@/services/audit/audit-log.service";

const TERMINAL_SLA_STATUSES = new Set([
  "COMPENSATED",
  "RESOLVED",
  "DISMISSED",
]);

export const SLABreachDetectionService = {
  async evaluateAndPersistForJob(jobId: string, clock: IClock = systemClock) {
    await ensureSqliteHardened();
    const now = clock.now();

    return withSqliteRetry(() =>
      prisma.$transaction(async (tx) => {
        const job = await tx.renderingJob.findUnique({
          where: { id: jobId },
          include: {
            events: {
              where: { eventType: "PAUSED" },
              select: { id: true },
            },
          },
        });

        if (!job || !job.promisedDeliveryAt || job.status === "CANCELLED") {
          return null;
        }

        const policy = await tx.sLAPolicy.findUnique({
          where: { lane: job.lane },
        });
        if (!policy || !policy.isActive) {
          return null;
        }

        const existingCase = await tx.sLACase.findUnique({
          where: { jobId: job.id },
        });

        // Preserve historical terminal SLA decisions
        if (existingCase && TERMINAL_SLA_STATUSES.has(existingCase.status)) {
          return { slaCase: existingCase, unchanged: true };
        }

        const evalResult = SLACalculationService.evaluateJobAgainstPolicy(
          {
            jobId: job.id,
            jobCode: job.jobCode,
            status: job.status,
            lane: job.lane,
            promisedDeliveryAt: job.promisedDeliveryAt,
            completedAt: job.completedAt,
            retryCount: job.retryCount,
            pausedEventCount: job.events.length,
          },
          policy,
          clock
        );

        const prevStatus = existingCase?.status ?? null;

        const savedCase = await tx.sLACase.upsert({
          where: { jobId: job.id },
          update: {
            promisedDeliveryAt: job.promisedDeliveryAt,
            actualDeliveryAt: job.completedAt,
            delayMinutes: evalResult.delayMinutes,
            status: evalResult.status,
            rootCause: evalResult.rootCause,
            breachEvidenceJson: JSON.stringify(evalResult.evidence),
            evaluatedAt: now,
            detectedAt:
              evalResult.status === "BREACH_DETECTED"
                ? existingCase?.detectedAt ?? now
                : existingCase?.detectedAt ?? null,
          },
          create: {
            jobId: job.id,
            companyId: job.companyId,
            policyId: policy.id,
            promisedDeliveryAt: job.promisedDeliveryAt,
            actualDeliveryAt: job.completedAt,
            delayMinutes: evalResult.delayMinutes,
            status: evalResult.status,
            rootCause: evalResult.rootCause,
            breachEvidenceJson: JSON.stringify(evalResult.evidence),
            evaluatedAt: now,
            detectedAt: evalResult.status === "BREACH_DETECTED" ? now : null,
          },
        });

        if (evalResult.status === "AT_RISK" && prevStatus !== "AT_RISK") {
          await NotificationService.emitForCompany(
            {
              userId: job.createdById,
              companyId: job.companyId,
              category: "SLA",
              severity: "WARNING",
              title: `SLA approaching for ${job.jobCode}`,
              message: evalResult.rootCause,
              actionUrl: "/dashboard/sla",
            },
            tx
          );
        }

        if (evalResult.status === "BREACH_DETECTED" && prevStatus !== "BREACH_DETECTED") {
          await NotificationService.emitForCompany(
            {
              userId: job.createdById,
              companyId: job.companyId,
              category: "SLA",
              severity: "CRITICAL",
              title: `SLA breach detected for ${job.jobCode}`,
              message: evalResult.rootCause,
              actionUrl: "/dashboard/sla",
            },
            tx
          );

          await AuditLogService.record(
            {
              companyId: job.companyId,
              action: "SLA_BREACH_DETECTED",
              entityType: "SLACase",
              entityId: savedCase.id,
              metadata: {
                jobCode: job.jobCode,
                delayMinutes: evalResult.delayMinutes,
                creditPct: evalResult.creditPct,
              },
            },
            tx
          );
        }

        if (evalResult.status === "BREACH_DETECTED" && evalResult.creditPct > 0) {
          await CompensationService.createPendingFromBreach(
            {
              slaCaseId: savedCase.id,
              jobId: job.id,
              companyId: job.companyId,
              creditPct: evalResult.creditPct,
            },
            tx
          );
        }

        return { slaCase: savedCase, unchanged: false };
      })
    );
  },
};
