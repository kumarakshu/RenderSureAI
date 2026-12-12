import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { StripePaymentService } from "@/services/stripe/stripe-payment.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const { id } = await context.params;
    const detail = await StripePaymentService.getAdminPaymentById(actor, id);
    return NextResponse.json(detail);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
