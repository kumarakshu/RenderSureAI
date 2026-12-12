import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { InvoiceService } from "@/services/invoices/invoice.service";
import { voidInvoiceSchema } from "@/validators/phase5";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const { id } = await context.params;
    const body = await req.json();
    const parsed = voidInvoiceSchema.parse(body);
    const invoice = await InvoiceService.voidInvoice(actor, id, parsed.reason);
    return NextResponse.json({
      invoice,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
