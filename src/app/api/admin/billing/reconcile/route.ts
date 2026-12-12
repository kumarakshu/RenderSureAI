import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { BillingReconciliationService } from "@/services/billing/billing-reconciliation.service";
import { reconcileUsageSchema } from "@/validators/phase5";

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const body = await req.json();
    const parsed = reconcileUsageSchema.parse(body);
    const result = await BillingReconciliationService.reconcileCompanyUsage(
      actor,
      parsed.companyId,
      {
        period: parsed.period,
        issueImmediately: parsed.issueImmediately,
      }
    );
    return NextResponse.json(
      {
        ...result,
        offlineDemoMode: true,
        notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
      },
      { status: 201 }
    );
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
