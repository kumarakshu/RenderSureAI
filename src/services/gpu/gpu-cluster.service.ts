import { ensureSqliteHardened, prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { assertAdminAccess, type AuthenticatedActor } from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";

export const GPUClusterService = {
  async listClusters(options?: { includeNodes?: boolean }) {
    await ensureSqliteHardened();
    const clusters = await prisma.gPUCluster.findMany({
      orderBy: { code: "asc" },
      include: {
        resources: options?.includeNodes
          ? { orderBy: { nodeCode: "asc" } }
          : { select: { id: true, status: true, vramGb: true } },
      },
    });

    return clusters.map((c) => {
      const resources = c.resources;
      const availableNodes = Math.max(
        0,
        resources.filter((r) => r.status === "AVAILABLE").length
      );
      const activeNodes = resources.filter((r) => r.status === "ACTIVE_RENDER").length;
      const reservedNodes = resources.filter((r) => r.status === "RESERVED").length;
      const offlineNodes = resources.filter((r) =>
        ["DEGRADED", "MAINTENANCE", "OFFLINE"].includes(r.status)
      ).length;
      const total = Math.max(1, resources.length);
      const utilizationPct = Math.min(
        100,
        Math.round(((activeNodes + reservedNodes) / total) * 100)
      );

      return {
        ...c,
        isSimulated: true as const,
        simulationLabel: "SIMULATED GPU CLUSTER",
        supportedLanesList: c.supportedLanes.split(",").map((s) => s.trim()),
        availableNodes,
        activeNodes,
        reservedNodes,
        offlineNodes,
        utilizationPct,
      };
    });
  },

  async updateClusterHealth(
    actor: AuthenticatedActor,
    clusterId: string,
    healthStatus: "HEALTHY" | "DEGRADED" | "MAINTENANCE" | "OFFLINE"
  ) {
    await ensureSqliteHardened();
    assertAdminAccess(actor);

    const existing = await prisma.gPUCluster.findUnique({
      where: { id: clusterId },
    });
    if (!existing) {
      throw new NotFoundError("GPU cluster not found.");
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.gPUCluster.update({
        where: { id: clusterId },
        data: { healthStatus },
      });

      await AuditLogService.record(
        {
          actorUserId: actor.userId,
          companyId: actor.companyId,
          action: "GPU_CLUSTER_HEALTH_UPDATED",
          entityType: "GPUCluster",
          entityId: updated.code,
          metadata: {
            previousStatus: existing.healthStatus,
            newStatus: healthStatus,
            simulated: true,
          },
        },
        tx
      );

      return updated;
    });
  },
};
