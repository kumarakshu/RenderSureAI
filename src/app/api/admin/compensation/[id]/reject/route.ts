import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { CompensationService } from "@/services/compensation/compensation.service";
import { rejectCompensationSchema } from "@/validators/phase5";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("COMPENSATION_APPROVE");
    const { id } = await context.params;
    const body = await req.json();
    const parsed = rejectCompensationSchema.parse(body);
    const compensation = await CompensationService.rejectCompensation(actor, id, parsed.reason);
    return NextResponse.json({
      compensation,
      offlineDemoMode: true,
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
