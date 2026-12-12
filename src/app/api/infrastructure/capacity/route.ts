import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { GPUCapacityService } from "@/services/gpu/gpu-capacity.service";

export async function GET() {
  try {
    await requireAuthenticatedUser();
    const summary = await GPUCapacityService.getCapacitySummary();
    return NextResponse.json(summary);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
