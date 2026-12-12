import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { InvoiceService } from "@/services/invoices/invoice.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("BILLING_READ");
    const { id } = await context.params;
    const invoice = await InvoiceService.getCompanyInvoiceById(actor, id);
    return NextResponse.json({
      invoice,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
