import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAdminAccess } from "@/lib/auth/server-auth";
import { GPUCapacityService } from "@/services/gpu/gpu-capacity.service";

export async function GET() {
  try {
    await requireAdminAccess();
    const [summary, snapshots] = await Promise.all([
      GPUCapacityService.getCapacitySummary(),
      GPUCapacityService.getRecentSnapshots(20),
    ]);
    return NextResponse.json({ ...summary, snapshots });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function POST() {
  try {
    await requireAdminAccess();
    const snapshots = await GPUCapacityService.recordSnapshots();
    return NextResponse.json({ snapshots, simulated: true }, { status: 201 });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
