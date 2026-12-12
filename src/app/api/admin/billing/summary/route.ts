import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { BillingService } from "@/services/billing/billing.service";
import { billingPeriodQuerySchema } from "@/validators/phase5";

export async function GET(req: NextRequest) {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const parsed = billingPeriodQuerySchema.parse({
      period: req.nextUrl.searchParams.get("period") ?? undefined,
    });
    const summary = await BillingService.getAdminBillingSummary(actor, parsed.period);
    return NextResponse.json(summary);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
