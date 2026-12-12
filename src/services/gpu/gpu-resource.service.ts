import { ensureSqliteHardened, prisma } from "@/lib/db";
import type { ServiceLane } from "@/types/rendersure";

export const GPUResourceService = {
  async listEligibleNodes(params: {
    lane: ServiceLane;
    minVramGb: number;
    clusterCode?: string;
  }) {
    await ensureSqliteHardened();
    const clusters = await prisma.gPUCluster.findMany({
      where: {
        healthStatus: { in: ["HEALTHY", "DEGRADED"] },
        ...(params.clusterCode ? { code: params.clusterCode } : {}),
      },
      include: {
        resources: {
          where: {
            vramGb: { gte: params.minVramGb },
            status: { notIn: ["MAINTENANCE", "OFFLINE"] },
          },
          orderBy: { nodeCode: "asc" },
        },
      },
      orderBy: { speedMultiplier: "desc" },
    });

    const eligibleClusters = clusters.filter((c) =>
      c.supportedLanes
        .split(",")
        .map((s) => s.trim())
        .includes(params.lane)
    );

    return eligibleClusters.flatMap((c) =>
      c.resources.map((r) => ({
        ...r,
        clusterCode: c.code,
        clusterName: c.name,
        clusterSpeedMultiplier: c.speedMultiplier,
        clusterHealth: c.healthStatus,
        isSimulated: true as const,
      }))
    );
  },
};
