import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { CompensationService } from "@/services/compensation/compensation.service";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("COMPENSATION_APPROVE");
    const { id } = await context.params;
    const compensation = await CompensationService.applyCompensation(actor, id);
    return NextResponse.json({
      compensation,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO CREDIT / ADJUSTMENT — NO REAL REFUND PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
