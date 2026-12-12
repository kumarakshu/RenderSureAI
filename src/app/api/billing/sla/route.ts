import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { SLAMonitoringService } from "@/services/sla/sla-monitoring.service";
import { SLAReportingService } from "@/services/sla/sla-reporting.service";

export async function GET() {
  try {
    const actor = await requirePermission("BILLING_READ");
    const [cases, report] = await Promise.all([
      SLAMonitoringService.listCompanyCases(actor),
      SLAReportingService.getCompanyReport(actor),
    ]);
    return NextResponse.json({
      cases,
      report,
      simulated: true,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
