import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { PaymentService } from "@/services/payments/payment.service";
import { settleInvoiceSchema } from "@/validators/phase5";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const { id } = await context.params;
    const body = await req.json();
    const parsed = settleInvoiceSchema.parse(body);
    const result = await PaymentService.recordDemoSettlement(actor, id, {
      amountMinor: parsed.amountMinor,
      currency: parsed.currency,
      idempotencyKey: parsed.idempotencyKey,
      notes: parsed.notes,
      simulateFailure: parsed.simulateFailure,
    });
    return NextResponse.json({
      ...result,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
