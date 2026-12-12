import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";

export async function GET() {
  try {
    await requirePermission("BILLING_READ");
    const capability = StripeConfigurationService.getSafeCapabilityStatus();
    return NextResponse.json({ capability });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
