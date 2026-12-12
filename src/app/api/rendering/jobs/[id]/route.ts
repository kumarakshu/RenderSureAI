import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { RenderingJobService } from "@/services/jobs/rendering-job.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedUser();
    const { id } = await context.params;
    const job = await RenderingJobService.getJobById(actor, id);
    return NextResponse.json({ job, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
