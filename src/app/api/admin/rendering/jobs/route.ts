import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAdminAccess } from "@/lib/auth/server-auth";
import { RenderingJobService } from "@/services/jobs/rendering-job.service";

export async function GET() {
  try {
    await requireAdminAccess();
    const jobs = await RenderingJobService.listAllJobsForAdmin();
    return NextResponse.json({ jobs, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
