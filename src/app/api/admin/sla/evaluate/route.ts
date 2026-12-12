import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse, NotFoundError } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { SLAMonitoringService } from "@/services/sla/sla-monitoring.service";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { evaluateSlaSchema } from "@/validators/phase5";

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("SLA_REVIEW");
    let rawBody: unknown = {};
    try {
      const text = await req.text();
      if (text.trim()) rawBody = JSON.parse(text);
    } catch {
      rawBody = {};
    }
    const parsed = evaluateSlaSchema.parse(rawBody);

    if (parsed.jobId) {
      const res = await SLAMonitoringService.evaluateJob(parsed.jobId);
      if (!res) {
        throw new NotFoundError("Rendering job not found or not eligible for SLA evaluation.");
      }
      const evalObj =
        "evaluation" in res && res.evaluation && typeof res.evaluation === "object"
          ? (res.evaluation as { status: string })
          : null;
      const slaStatus = evalObj ? evalObj.status : res.slaCase.status;
      await AuditLogService.record({
        actorUserId: actor.userId,
        companyId: res.slaCase.companyId,
        action: "ADMIN_SLA_EVALUATE_JOB",
        entityType: "SLACase",
        entityId: res.slaCase.id,
        metadata: { jobId: parsed.jobId, status: slaStatus },
      });
      return NextResponse.json({
        evaluatedCount: 1,
        slaCase: res.slaCase,
        evaluation: "evaluation" in res ? res.evaluation : undefined,
        simulated: true,
      });
    }

    const result = await SLAMonitoringService.evaluateAllEligibleJobs();
    await AuditLogService.record({
      actorUserId: actor.userId,
      action: "ADMIN_SLA_EVALUATE_ALL",
      entityType: "SLACase",
      entityId: "batch",
      metadata: { evaluatedCount: result.evaluatedCount },
    });
    return NextResponse.json({
      ...result,
      simulated: true,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
