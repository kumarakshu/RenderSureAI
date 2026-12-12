import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { StripePaymentService } from "@/services/stripe/stripe-payment.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("BILLING_READ");
    const { id } = await context.params;
    const status = await StripePaymentService.getCompanyInvoicePaymentStatus(actor, id);
    return NextResponse.json(status);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
