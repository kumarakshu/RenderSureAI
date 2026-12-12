import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { PaymentService } from "@/services/payments/payment.service";

export async function GET() {
  try {
    const actor = await requirePermission("BILLING_READ");
    const payments = await PaymentService.listCompanyPayments(actor);
    return NextResponse.json({
      payments,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
