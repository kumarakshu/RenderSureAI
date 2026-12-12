import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { SLAMonitoringService } from "@/services/sla/sla-monitoring.service";

export async function GET() {
  try {
    const actor = await requirePermission("SLA_REVIEW");
    const cases = await SLAMonitoringService.listAdminCases(actor);
    return NextResponse.json({
      cases,
      simulated: true,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
