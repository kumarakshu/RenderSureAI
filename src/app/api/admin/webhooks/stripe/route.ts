import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { StripeEventService } from "@/services/stripe/stripe-event.service";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";

export async function GET() {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const events = await StripeEventService.listSafeWebhookEvents(actor);
    const capability = StripeConfigurationService.getSafeCapabilityStatus();
    return NextResponse.json({ events, capability });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
