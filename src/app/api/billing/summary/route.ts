import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { BillingService } from "@/services/billing/billing.service";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";
import { billingPeriodQuerySchema } from "@/validators/phase5";

export async function GET(req: NextRequest) {
  try {
    const actor = await requirePermission("BILLING_READ");
    const parsed = billingPeriodQuerySchema.parse({
      period: req.nextUrl.searchParams.get("period") ?? undefined,
    });
    const summary = await BillingService.getCompanyBillingSummary(actor, parsed.period);
    const paymentCapability = StripeConfigurationService.getSafeCapabilityStatus();
    return NextResponse.json({
      ...summary,
      paymentCapability,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
