import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { RenderingJobService } from "@/services/jobs/rendering-job.service";
import { RenderWorkerService } from "@/services/worker/render-worker.service";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedUser();
    const { id } = await context.params;
    // Enforce tenant ownership before running local simulator tick
    await RenderingJobService.getJobById(actor, id);
    const result = await RenderWorkerService.tickJob(id);
    return NextResponse.json({ tick: result, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
