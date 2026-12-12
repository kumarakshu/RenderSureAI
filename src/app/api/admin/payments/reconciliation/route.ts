import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { PaymentReconciliationService } from "@/services/stripe/payment-reconciliation.service";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";

export async function GET() {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const [reconciliation, capability] = await Promise.all([
      PaymentReconciliationService.getAdminReconciliationOverview(actor),
      Promise.resolve(StripeConfigurationService.getSafeCapabilityStatus()),
    ]);
    return NextResponse.json({ reconciliation, capability });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
