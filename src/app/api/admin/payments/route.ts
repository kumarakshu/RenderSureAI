import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { StripePaymentService } from "@/services/stripe/stripe-payment.service";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";
import { PaymentReconciliationService } from "@/services/stripe/payment-reconciliation.service";
import { adminPaymentFilterSchema } from "@/validators/phase6";

export async function GET(req: NextRequest) {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const filters = adminPaymentFilterSchema.parse({
      status: req.nextUrl.searchParams.get("status") ?? undefined,
      mode: req.nextUrl.searchParams.get("mode") ?? undefined,
    });

    const [payments, reconciliation] = await Promise.all([
      StripePaymentService.listAdminPaymentsFiltered(actor, filters),
      PaymentReconciliationService.getAdminReconciliationOverview(actor),
    ]);
    const capability = StripeConfigurationService.getSafeCapabilityStatus();

    return NextResponse.json({
      payments,
      reconciliation,
      capability,
      offlineDemoMode: capability.offlineDemoFallbackActive,
      notice: capability.banner,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
