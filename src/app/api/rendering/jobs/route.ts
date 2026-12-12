import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { RenderingJobService } from "@/services/jobs/rendering-job.service";
import { createRenderingJobSchema } from "@/validators/phase4";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedUser();
    const status = req.nextUrl.searchParams.get("status") ?? undefined;
    const jobs = await RenderingJobService.listJobs(actor, status);
    return NextResponse.json({ jobs, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedUser();
    const body = await req.json();
    const parsed = createRenderingJobSchema.parse(body);

    const result = await RenderingJobService.createJob(actor, {
      title: parsed.title,
      engine: parsed.engine,
      resolutionWidth: parsed.resolutionWidth,
      resolutionHeight: parsed.resolutionHeight,
      totalFrames: parsed.totalFrames,
      samplesPerFrame: parsed.samplesPerFrame,
      complexityScore: parsed.complexityScore,
      lane: parsed.lane,
      requestedDeadlineAt: new Date(parsed.requestedDeadlineAt),
      gpuTierVramGb: parsed.gpuTierVramGb,
      generateQuote: parsed.generateQuote,
    });

    return NextResponse.json(
      {
        ...result,
        simulated: true,
      },
      { status: 201 }
    );
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
