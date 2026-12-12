import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { CompensationService } from "@/services/compensation/compensation.service";

export async function GET() {
  try {
    const actor = await requirePermission("SLA_REVIEW");
    const compensations = await CompensationService.listAdminCompensations(actor);
    return NextResponse.json({
      compensations,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO CREDIT / ADJUSTMENT — NO REAL REFUND PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
