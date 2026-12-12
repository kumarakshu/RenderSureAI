import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { SLAReportingService } from "@/services/sla/sla-reporting.service";

export async function GET() {
  try {
    const actor = await requirePermission("SLA_REVIEW");
    const report = await SLAReportingService.getAdminReport(actor);
    return NextResponse.json({
      report,
      simulated: true,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
