import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAdminAccess } from "@/lib/auth/server-auth";
import { GPUClusterService } from "@/services/gpu/gpu-cluster.service";
import { adminClusterHealthSchema } from "@/validators/phase4";

export async function GET() {
  try {
    await requireAdminAccess();
    const clusters = await GPUClusterService.listClusters({ includeNodes: true });
    return NextResponse.json({ clusters, isSimulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAdminAccess();
    const body = await req.json();
    const parsed = adminClusterHealthSchema.parse(body);
    const updated = await GPUClusterService.updateClusterHealth(
      actor,
      parsed.clusterId,
      parsed.healthStatus
    );
    return NextResponse.json({ cluster: updated, isSimulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
