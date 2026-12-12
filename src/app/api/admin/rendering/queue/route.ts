import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAdminAccess } from "@/lib/auth/server-auth";
import { RenderingSchedulerService } from "@/services/scheduling/rendering-scheduler.service";

export async function GET() {
  try {
    await requireAdminAccess();
    const queue = await RenderingSchedulerService.listGlobalQueue();
    return NextResponse.json({ queue, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
