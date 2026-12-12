import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { GPUClusterService } from "@/services/gpu/gpu-cluster.service";

export async function GET() {
  try {
    await requireAuthenticatedUser();
    const clusters = await GPUClusterService.listClusters({ includeNodes: true });
    return NextResponse.json({ clusters, isSimulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
