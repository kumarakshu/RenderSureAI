import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { InvoiceService } from "@/services/invoices/invoice.service";

export async function GET() {
  try {
    const actor = await requirePermission("BILLING_READ");
    const invoices = await InvoiceService.listCompanyInvoices(actor);
    return NextResponse.json({
      invoices,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
