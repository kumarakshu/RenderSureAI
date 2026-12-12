import type { SLAPolicy } from "@prisma/client";
import { systemClock, type IClock } from "@/lib/clock";

export type EvaluatedSlaStatus = "MONITORING" | "AT_RISK" | "MET" | "BREACH_DETECTED";

export interface JobSlaEvaluationInput {
  jobId: string;
  jobCode: string;
  status: string;
  lane: string;
  promisedDeliveryAt: Date;
  completedAt: Date | null;
  retryCount: number;
  pausedEventCount: number;
}

export interface SlaEvaluationResult {
  status: EvaluatedSlaStatus;
  delayMinutes: number;
  creditPct: number;
  rootCause: string;
  evidence: {
    evaluatedAtIso: string;
    promisedDeliveryAtIso: string;
    graceCutoffIso: string;
    actualCompletionIso: string | null;
    graceMinutes: number;
    jobStatus: string;
    retryCount: number;
    pausedEventCount: number;
  };
}

const AT_RISK_THRESHOLD_MINUTES = 15;

export const SLACalculationService = {
  evaluateJobAgainstPolicy(
    job: JobSlaEvaluationInput,
    policy: SLAPolicy,
    clock: IClock = systemClock
  ): SlaEvaluationResult {
    const now = clock.now();
    const promisedMs = job.promisedDeliveryAt.getTime();
    const graceCutoffMs = promisedMs + policy.graceMinutes * 60 * 1000;
    const graceCutoffIso = new Date(graceCutoffMs).toISOString();

    const baseEvidence = {
      evaluatedAtIso: now.toISOString(),
      promisedDeliveryAtIso: job.promisedDeliveryAt.toISOString(),
      graceCutoffIso,
      actualCompletionIso: job.completedAt ? job.completedAt.toISOString() : null,
      graceMinutes: policy.graceMinutes,
      jobStatus: job.status,
      retryCount: job.retryCount,
      pausedEventCount: job.pausedEventCount,
    };

    // Case 1: Job has completed
    if (job.status === "COMPLETED" && job.completedAt) {
      const completedMs = job.completedAt.getTime();
      const rawDelayMin = Math.max(0, Math.ceil((completedMs - promisedMs) / 60000));

      if (completedMs <= graceCutoffMs) {
        return {
          status: "MET",
          delayMinutes: 0,
          creditPct: 0,
          rootCause: `Completed on time within ${job.lane} lane SLA (${policy.graceMinutes}m grace).`,
          evidence: baseEvidence,
        };
      }

      const creditPct = this.computePolicyCreditPct(rawDelayMin, policy);
      return {
        status: "BREACH_DETECTED",
        delayMinutes: rawDelayMin,
        creditPct,
        rootCause: `Completed ${rawDelayMin}m past promised delivery (exceeded ${policy.graceMinutes}m grace; retries=${job.retryCount}).`,
        evidence: baseEvidence,
      };
    }

    // Case 2: Job is active / queued / failed and past grace cutoff
    if (now.getTime() > graceCutoffMs) {
      const delayMin = Math.max(1, Math.ceil((now.getTime() - promisedMs) / 60000));
      const creditPct = this.computePolicyCreditPct(delayMin, policy);
      return {
        status: "BREACH_DETECTED",
        delayMinutes: delayMin,
        creditPct,
        rootCause: `Active/incomplete job in ${job.status} state exceeded promised delivery + ${policy.graceMinutes}m grace by ${delayMin}m.`,
        evidence: baseEvidence,
      };
    }

    // Case 3: Job is within grace cutoff; check approaching deadline risk
    const minutesUntilPromised = Math.round((promisedMs - now.getTime()) / 60000);
    if (minutesUntilPromised <= AT_RISK_THRESHOLD_MINUTES) {
      return {
        status: "AT_RISK",
        delayMinutes: 0,
        creditPct: 0,
        rootCause: `Approaching deadline (${minutesUntilPromised}m remaining before promised delivery).`,
        evidence: baseEvidence,
      };
    }

    return {
      status: "MONITORING",
      delayMinutes: 0,
      creditPct: 0,
      rootCause: `On track (${minutesUntilPromised}m remaining before promised delivery).`,
      evidence: baseEvidence,
    };
  },

  computePolicyCreditPct(delayMinutes: number, policy: SLAPolicy): number {
    if (delayMinutes <= policy.graceMinutes) return 0;
    let pct = 0;
    if (delayMinutes >= policy.tier2DelayMinutes) {
      pct = policy.tier2CreditPct;
    } else if (delayMinutes >= policy.tier1DelayMinutes) {
      pct = policy.tier1CreditPct;
    }
    return Math.max(0, Math.min(policy.maxCreditPct, pct));
  },
};
