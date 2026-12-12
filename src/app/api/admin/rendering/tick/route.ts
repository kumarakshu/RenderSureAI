import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAdminAccess } from "@/lib/auth/server-auth";
import { RenderWorkerService } from "@/services/worker/render-worker.service";
import { adminTickSimulatorSchema } from "@/validators/phase4";

export async function POST(req: NextRequest) {
  try {
    await requireAdminAccess();
    const body = await req.json().catch(() => ({}));
    const parsed = adminTickSimulatorSchema.parse(body);

    if (parsed.jobId) {
      const tick = await RenderWorkerService.tickJob(parsed.jobId, {
        framesStep: parsed.framesStep,
        simulateFailure: parsed.simulateFailure,
      });
      return NextResponse.json({ tick, simulated: true });
    }

    const batch = await RenderWorkerService.processQueueTick();
    return NextResponse.json(batch);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
