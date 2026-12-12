import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { InvoiceService } from "@/services/invoices/invoice.service";
import { createAdminInvoiceSchema } from "@/validators/phase5";

export async function GET() {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const invoices = await InvoiceService.listAdminInvoices(actor);
    return NextResponse.json({
      invoices,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("ADMIN_BILLING_OPERATIONS");
    const body = await req.json();
    const parsed = createAdminInvoiceSchema.parse(body);
    const result = await InvoiceService.createFromUnbilledUsage(actor, parsed.companyId, {
      period: parsed.period,
      dueDays: parsed.dueDays,
      issueImmediately: parsed.issueImmediately,
    });
    return NextResponse.json(
      {
        ...result,
        offlineDemoMode: true,
        notice: "OFFLINE DEMO MODE — NO REAL PAYMENT PROCESSED",
      },
      { status: 201 }
    );
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
