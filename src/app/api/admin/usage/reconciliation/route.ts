import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { BillingReconciliationService } from "@/services/billing/billing-reconciliation.service";

export async function GET() {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const summary = await BillingReconciliationService.listUnbilledUsageSummary(actor);
    return NextResponse.json({
      companies: summary,
      offlineDemoMode: true,
      simulated: true,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
