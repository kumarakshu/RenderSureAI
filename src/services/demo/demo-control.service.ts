import { ensureSqliteHardened, prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { assertPermission, type AuthenticatedActor } from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { NotificationService } from "@/services/notifications/notification.service";
import { SLAMonitoringService } from "@/services/sla/sla-monitoring.service";

export type DemoScenarioCode =
  | "PEAK_SURGE_TEST"
  | "GPU_FAILURE_RECOVERY"
  | "SLA_BREACH_CREDIT"
  | "RESET_DEMO_STATE";

export const DemoControlService = {
  async runScenario(actor: AuthenticatedActor, scenarioCode: DemoScenarioCode) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_VIEW");

    if (scenarioCode === "PEAK_SURGE_TEST") {
      const clusterA = await prisma.gPUCluster.findUnique({ where: { code: "CLUSTER-A" } });
      if (!clusterA) throw new NotFoundError("Demo cluster CLUSTER-A not found.");

      const availableNodes = await prisma.gPUResource.findMany({
        where: { clusterId: clusterA.id, status: "AVAILABLE" },
        take: 8,
        select: { id: true },
      });

      if (availableNodes.length > 0) {
        await prisma.gPUResource.updateMany({
          where: { id: { in: availableNodes.map((n) => n.id) } },
          data: { status: "ACTIVE_RENDER" },
        });
      }

      await AuditLogService.record({
        actorUserId: actor.userId,
        action: "DEMO_SCENARIO_PEAK_SURGE",
        entityType: "GPUCluster",
        entityId: clusterA.id,
        metadata: { simulatedNodesMarkedBusy: availableNodes.length },
      });

      return {
        scenarioCode,
        summary: `Simulated surge activated: ${availableNodes.length} CLUSTER-A node(s) marked ACTIVE_RENDER.`,
        affectedCount: availableNodes.length,
      };
    }

    if (scenarioCode === "GPU_FAILURE_RECOVERY") {
      const clusterB = await prisma.gPUCluster.findUnique({ where: { code: "CLUSTER-B" } });
      if (!clusterB) throw new NotFoundError("Demo cluster CLUSTER-B not found.");

      const node = await prisma.gPUResource.findFirst({
        where: { clusterId: clusterB.id, status: { in: ["AVAILABLE", "ACTIVE_RENDER"] } },
      });

      if (node) {
        await prisma.gPUResource.update({
          where: { id: node.id },
          data: { status: "DEGRADED" },
        });
      }
      await prisma.gPUCluster.update({
        where: { id: clusterB.id },
        data: { healthStatus: "DEGRADED" },
      });

      await AuditLogService.record({
        actorUserId: actor.userId,
        action: "DEMO_SCENARIO_GPU_DEGRADED",
        entityType: "GPUCluster",
        entityId: clusterB.id,
        metadata: { degradedNodeCode: node?.nodeCode ?? "none" },
      });

      return {
        scenarioCode,
        summary: node
          ? `Simulated failover test: ${node.nodeCode} in CLUSTER-B marked DEGRADED.`
          : "CLUSTER-B marked DEGRADED for failover demonstration.",
        affectedCount: node ? 1 : 0,
      };
    }

    if (scenarioCode === "SLA_BREACH_CREDIT") {
      const demoCompany = await prisma.company.findUnique({
        where: { slug: "nebula-vfx-demo" },
      });
      if (!demoCompany) {
        throw new NotFoundError("Demo studio nebula-vfx-demo not found.");
      }

      const now = new Date();
      const promised = new Date(now.getTime() - 90 * 60 * 1000);
      const completedLate = new Date(now.getTime() - 10 * 60 * 1000);

      const job = await prisma.renderingJob.create({
        data: {
          jobCode: `DEMO-SLA-${Date.now().toString().slice(-5)}`,
          companyId: demoCompany.id,
          createdById: actor.userId,
          title: "[DEMO SCENARIO] Late PRIORITY Shot",
          engine: "CYCLES",
          resolutionWidth: 1920,
          resolutionHeight: 1080,
          totalFrames: 24,
          samplesPerFrame: 128,
          complexityScore: 1,
          lane: "PRIORITY",
          status: "COMPLETED",
          estimatedGpuMinutes: 30,
          actualGpuMinutes: 30,
          requestedDeadlineAt: promised,
          promisedDeliveryAt: promised,
          completedAt: completedLate,
        },
      });

      await prisma.invoice.create({
        data: {
          companyId: demoCompany.id,
          jobId: job.id,
          invoiceNumber: `INV-DEMO-SLA-${Date.now().toString().slice(-5)}`,
          status: "OPEN",
          currency: demoCompany.defaultCurrency,
          quotedMinor: 1500,
          actualUsageMinor: 1500,
          subtotalMinor: 1500,
          taxMinor: 0,
          totalMinor: 1500,
          isDemo: true,
          issuedAt: now,
        },
      });

      const slaRes = await SLAMonitoringService.evaluateJob(job.id);
      await AuditLogService.record({
        actorUserId: actor.userId,
        companyId: demoCompany.id,
        action: "DEMO_SCENARIO_SLA_BREACH",
        entityType: "RenderingJob",
        entityId: job.id,
        metadata: { slaCaseId: slaRes?.slaCase.id ?? null },
      });

      return {
        scenarioCode,
        summary: `Simulated SLA breach job ${job.jobCode} evaluated -> Compensation awaiting review in Admin Compensation.`,
        affectedCount: 1,
      };
    }

    // RESET_DEMO_STATE: safely restores cluster health and non-allocated simulated GPUs
    await prisma.gPUCluster.updateMany({
      data: { healthStatus: "HEALTHY" },
    });

    const allocatedNodeIds = (
      await prisma.capacityReservation.findMany({
        where: { status: { in: ["HELD", "CONFIRMED"] } },
        select: { gpuResourceId: true },
      })
    ).map((r) => r.gpuResourceId);

    const resetNodes = await prisma.gPUResource.updateMany({
      where: allocatedNodeIds.length > 0 ? { id: { notIn: allocatedNodeIds } } : undefined,
      data: { status: "AVAILABLE" },
    });

    await NotificationService.emitForCompany({
      companyId: "cmp_nebula_demo",
      category: "SYSTEM",
      severity: "INFO",
      title: "Simulated GPU Pool Restored",
      message: "Cluster health and unreserved simulated GPUs reset to HEALTHY / AVAILABLE.",
      actionUrl: "/dashboard",
    }).catch(() => undefined);

    await AuditLogService.record({
      actorUserId: actor.userId,
      action: "DEMO_SCENARIO_RESET_POOL",
      entityType: "System",
      entityId: "gpu-pool",
      metadata: { resetNodesCount: resetNodes.count },
    });

    return {
      scenarioCode,
      summary: `Restored all clusters to HEALTHY and reset ${resetNodes.count} simulated GPU node(s) to AVAILABLE.`,
      affectedCount: resetNodes.count,
    };
  },
};
