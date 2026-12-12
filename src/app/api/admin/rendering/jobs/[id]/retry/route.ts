import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAdminAccess } from "@/lib/auth/server-auth";
import { RenderingJobService } from "@/services/jobs/rendering-job.service";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAdminAccess();
    const { id } = await context.params;
    const job = await RenderingJobService.retryFailedJob(actor, id, { asAdmin: true });
    return NextResponse.json({ job, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
