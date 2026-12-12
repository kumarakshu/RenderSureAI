import { ensureSqliteHardened, prisma } from "@/lib/db";
import { GPUClusterService } from "@/services/gpu/gpu-cluster.service";

export const GPUCapacityService = {
  async getCapacitySummary() {
    await ensureSqliteHardened();
    const clusters = await GPUClusterService.listClusters({ includeNodes: false });

    const totalNodes = clusters.reduce((s, c) => s + c.resources.length, 0);
    const availableNodes = Math.max(
      0,
      clusters.reduce((s, c) => s + c.availableNodes, 0)
    );
    const activeNodes = clusters.reduce((s, c) => s + c.activeNodes, 0);
    const reservedNodes = clusters.reduce((s, c) => s + c.reservedNodes, 0);
    const offlineNodes = clusters.reduce((s, c) => s + c.offlineNodes, 0);

    const utilizationPct =
      totalNodes > 0
        ? Math.min(100, Math.round(((activeNodes + reservedNodes) / totalNodes) * 100))
        : 0;

    const queueDepthJobs = await prisma.renderingJob.count({
      where: { status: { in: ["SCHEDULED", "QUEUED"] } },
    });

    const activeJobsCount = await prisma.renderingJob.count({
      where: { status: "RENDERING" },
    });

    const activeReservationsCount = await prisma.capacityReservation.count({
      where: { status: { in: ["HELD", "CONFIRMED", "ACTIVE"] } },
    });

    return {
      isSimulated: true as const,
      simulationNotice: "SIMULATED GPU INFRASTRUCTURE — LOCAL DEMO CAPACITY",
      totalNodes,
      availableNodes,
      activeNodes,
      reservedNodes,
      offlineNodes,
      utilizationPct,
      queueDepthJobs,
      activeJobsCount,
      activeReservationsCount,
      clusters: clusters.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        region: c.region,
        gpuModel: c.gpuModel,
        vramGbPerNode: c.vramGbPerNode,
        speedMultiplier: c.speedMultiplier,
        healthStatus: c.healthStatus,
        supportedLanes: c.supportedLanesList,
        totalNodes: c.resources.length,
        availableNodes: c.availableNodes,
        activeNodes: c.activeNodes,
        reservedNodes: c.reservedNodes,
        offlineNodes: c.offlineNodes,
        utilizationPct: c.utilizationPct,
      })),
    };
  },

  async recordSnapshots() {
    await ensureSqliteHardened();
    const summary = await this.getCapacitySummary();
    const created = [];

    for (const c of summary.clusters) {
      const snap = await prisma.gPUCapacitySnapshot.create({
        data: {
          clusterId: c.id,
          totalNodes: c.totalNodes,
          availableNodes: Math.max(0, c.availableNodes),
          activeNodes: c.activeNodes,
          reservedNodes: c.reservedNodes,
          offlineNodes: c.offlineNodes,
          utilizationPct: c.utilizationPct,
          queueDepthJobs: summary.queueDepthJobs,
        },
      });
      created.push(snap);
    }
    return created;
  },

  async getRecentSnapshots(limit = 24) {
    await ensureSqliteHardened();
    return prisma.gPUCapacitySnapshot.findMany({
      orderBy: { capturedAt: "desc" },
      take: limit,
      include: {
        cluster: { select: { code: true, name: true } },
      },
    });
  },
};
