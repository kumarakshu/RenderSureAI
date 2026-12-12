import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { StripeCheckoutService } from "@/services/stripe/stripe-checkout.service";
import { createStripeCheckoutSchema } from "@/validators/phase6";

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("BILLING_CHECKOUT");
    const body = await req.json();
    const parsed = createStripeCheckoutSchema.parse(body);
    const result = await StripeCheckoutService.createInvoiceCheckoutSession(
      actor,
      parsed.invoiceId
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
