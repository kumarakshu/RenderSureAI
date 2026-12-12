import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { CompensationService } from "@/services/compensation/compensation.service";
import { approveCompensationSchema } from "@/validators/phase5";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("COMPENSATION_APPROVE");
    const { id } = await context.params;
    let rawBody: unknown = {};
    try {
      const text = await req.text();
      if (text.trim()) rawBody = JSON.parse(text);
    } catch {
      rawBody = {};
    }
    const parsed = approveCompensationSchema.parse(rawBody);
    const compensation = await CompensationService.approveCompensation(actor, id, parsed.notes);
    return NextResponse.json({
      compensation,
      offlineDemoMode: true,
      notice: "OFFLINE DEMO CREDIT / ADJUSTMENT — NO REAL REFUND PROCESSED",
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
