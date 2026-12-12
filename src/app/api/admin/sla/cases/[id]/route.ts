import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { SLAMonitoringService } from "@/services/sla/sla-monitoring.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("SLA_REVIEW");
    const { id } = await context.params;
    const slaCase = await SLAMonitoringService.getAdminCaseById(actor, id);
    return NextResponse.json({
      slaCase,
      simulated: true,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
