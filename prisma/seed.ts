import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { ensureSqliteHardened, verifySqlitePragmas } from "../src/lib/db";
import { hashPassword } from "../src/lib/security/password";

const prisma = new PrismaClient();

export async function seedDatabase(client: PrismaClient = prisma) {
  await ensureSqliteHardened(client);

  // 1. Companies (Two distinct customer studios + internal ops company)
  const nebula = await client.company.upsert({
    where: { slug: "nebula-vfx-demo" },
    update: { name: "Nebula VFX Studio (Demo)", status: "ACTIVE" },
    create: {
      id: "cmp_nebula_demo",
      name: "Nebula VFX Studio (Demo)",
      slug: "nebula-vfx-demo",
      studioType: "VFX",
      billingEmail: "billing@nebulavfx.demo",
      defaultCurrency: "USD",
      countryCode: "US",
      status: "ACTIVE",
    },
  });

  const krono = await client.company.upsert({
    where: { slug: "krono-archviz-demo" },
    update: { name: "Krono ArchViz Agency (Demo)", status: "ACTIVE" },
    create: {
      id: "cmp_krono_demo",
      name: "Krono ArchViz Agency (Demo)",
      slug: "krono-archviz-demo",
      studioType: "ARCHVIZ",
      billingEmail: "finance@kronoarchviz.demo",
      defaultCurrency: "EUR",
      countryCode: "DE",
      status: "ACTIVE",
    },
  });

  const platformOps = await client.company.upsert({
    where: { slug: "rendersure-ops-internal" },
    update: { name: "RenderSure Platform Operations", status: "ACTIVE" },
    create: {
      id: "cmp_platform_ops",
      name: "RenderSure Platform Operations",
      slug: "rendersure-ops-internal",
      studioType: "ENTERPRISE",
      billingEmail: "ops@rendersure.local",
      defaultCurrency: "USD",
      countryCode: "US",
      status: "ACTIVE",
    },
  });

  // 2. Demo Users covering ALL 4 roles (strong scrypt hashes, deterministic emails)
  const ownerPass = await hashPassword("RenderSure!Studio2026");
  const memberPass = await hashPassword("RenderSure!Artist2026");
  const kronoPass = await hashPassword("RenderSure!Krono2026");
  const operatorPass = await hashPassword("RenderSure!Ops2026");
  const superAdminPass = await hashPassword("RenderSure!Root2026");

  const maya = await client.user.upsert({
    where: { email: "maya@nebulavfx.demo" },
    update: { fullName: "Maya Lin", role: "CUSTOMER_OWNER", companyId: nebula.id, isActive: true },
    create: {
      id: "usr_maya_owner",
      companyId: nebula.id,
      email: "maya@nebulavfx.demo",
      passwordHash: ownerPass,
      fullName: "Maya Lin",
      role: "CUSTOMER_OWNER",
      isActive: true,
    },
  });

  const liam = await client.user.upsert({
    where: { email: "liam@nebulavfx.demo" },
    update: { fullName: "Liam Vance", role: "CUSTOMER_MEMBER", companyId: nebula.id, isActive: true },
    create: {
      id: "usr_liam_member",
      companyId: nebula.id,
      email: "liam@nebulavfx.demo",
      passwordHash: memberPass,
      fullName: "Liam Vance",
      role: "CUSTOMER_MEMBER",
      isActive: true,
    },
  });

  const henrik = await client.user.upsert({
    where: { email: "henrik@kronoarchviz.demo" },
    update: { fullName: "Henrik Lindqvist", role: "CUSTOMER_OWNER", companyId: krono.id, isActive: true },
    create: {
      id: "usr_henrik_owner",
      companyId: krono.id,
      email: "henrik@kronoarchviz.demo",
      passwordHash: kronoPass,
      fullName: "Henrik Lindqvist",
      role: "CUSTOMER_OWNER",
      isActive: true,
    },
  });

  const elena = await client.user.upsert({
    where: { email: "elena.ops@rendersure.demo" },
    update: { fullName: "Elena Vance", role: "ADMIN_OPERATOR", companyId: platformOps.id, isActive: true },
    create: {
      id: "usr_elena_operator",
      companyId: platformOps.id,
      email: "elena.ops@rendersure.demo",
      passwordHash: operatorPass,
      fullName: "Elena Vance",
      role: "ADMIN_OPERATOR",
      isActive: true,
    },
  });

  const rootAdmin = await client.user.upsert({
    where: { email: "superadmin@rendersure.demo" },
    update: { fullName: "Aria Sterling", role: "SUPER_ADMIN", companyId: platformOps.id, isActive: true },
    create: {
      id: "usr_aria_superadmin",
      companyId: platformOps.id,
      email: "superadmin@rendersure.demo",
      passwordHash: superAdminPass,
      fullName: "Aria Sterling",
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });

  // 3. StripeCustomer mappings (Offline Demo Mode)
  await client.stripeCustomer.upsert({
    where: { companyId: nebula.id },
    update: {},
    create: {
      companyId: nebula.id,
      stripeCustomerId: "demo_cus_nebula_01",
      mode: "OFFLINE_DEMO",
      defaultPaymentMethod: "demo_pm_visa_4242",
    },
  });

  await client.stripeCustomer.upsert({
    where: { companyId: krono.id },
    update: {},
    create: {
      companyId: krono.id,
      stripeCustomerId: "demo_cus_krono_01",
      mode: "OFFLINE_DEMO",
      defaultPaymentMethod: "demo_pm_sepa_001",
    },
  });

  // 4. GPU Clusters & Simulated GPU Resources
  const clusterSpecs = [
    {
      id: "cl_a_us_east",
      code: "CLUSTER-A",
      name: "GPU Cluster A · US-East VFX (Demo)",
      region: "us-east-1",
      gpuModel: "NVIDIA RTX 6000 Ada",
      vramGbPerNode: 48,
      totalNodes: 12,
      speedMultiplier: 1.15,
      supportedLanes: "STANDARD,PRIORITY,RUSH",
      healthStatus: "HEALTHY",
      prefix: "CL-A",
    },
    {
      id: "cl_b_eu_central",
      code: "CLUSTER-B",
      name: "GPU Cluster B · EU-Central ArchViz (Demo)",
      region: "eu-central-1",
      gpuModel: "NVIDIA L40S",
      vramGbPerNode: 48,
      totalNodes: 12,
      speedMultiplier: 1.0,
      supportedLanes: "STANDARD,PRIORITY",
      healthStatus: "HEALTHY",
      prefix: "CL-B",
    },
    {
      id: "cl_c_us_west",
      code: "CLUSTER-C",
      name: "GPU Cluster C · Rush Dedicated (Demo)",
      region: "us-west-2",
      gpuModel: "NVIDIA H100 SXM",
      vramGbPerNode: 80,
      totalNodes: 8,
      speedMultiplier: 1.45,
      supportedLanes: "PRIORITY,RUSH",
      healthStatus: "HEALTHY",
      prefix: "CL-C",
    },
  ];

  const firstNodes: Record<string, string> = {};

  for (const spec of clusterSpecs) {
    const cluster = await client.gPUCluster.upsert({
      where: { code: spec.code },
      update: {
        name: spec.name,
        totalNodes: spec.totalNodes,
        healthStatus: spec.healthStatus,
      },
      create: {
        id: spec.id,
        code: spec.code,
        name: spec.name,
        region: spec.region,
        gpuModel: spec.gpuModel,
        vramGbPerNode: spec.vramGbPerNode,
        totalNodes: spec.totalNodes,
        speedMultiplier: spec.speedMultiplier,
        supportedLanes: spec.supportedLanes,
        healthStatus: spec.healthStatus,
      },
    });

    for (let i = 1; i <= spec.totalNodes; i++) {
      const nodeCode = `${spec.prefix}-${String(i).padStart(2, "0")}`;
      const status = i <= 4 ? "ACTIVE_RENDER" : i <= 6 ? "RESERVED" : "AVAILABLE";
      const node = await client.gPUResource.upsert({
        where: { nodeCode },
        update: {},
        create: {
          clusterId: cluster.id,
          nodeCode,
          vramGb: spec.vramGbPerNode,
          computeUnits: 100,
          status,
          simulatedTempC: status === "ACTIVE_RENDER" ? 70 : 38,
          simulatedLoadPct: status === "ACTIVE_RENDER" ? 88 : 0,
        },
      });
      if (i === 1) firstNodes[spec.code] = node.id;
    }

    const existingSnapshots = await client.gPUCapacitySnapshot.count({
      where: { clusterId: cluster.id },
    });
    if (existingSnapshots === 0) {
      await client.gPUCapacitySnapshot.create({
        data: {
          clusterId: cluster.id,
          totalNodes: spec.totalNodes,
          availableNodes: spec.totalNodes - 6,
          activeNodes: 4,
          reservedNodes: 2,
          offlineNodes: 0,
          utilizationPct: Math.round((6 / spec.totalNodes) * 100),
          queueDepthJobs: 2,
        },
      });
    }
  }

  // 5. SLA Policies (STANDARD, PRIORITY, RUSH)
  const slaPolicies = [
    {
      lane: "STANDARD",
      name: "Standard Batch SLA",
      graceMinutes: 30,
      tier1DelayMinutes: 30,
      tier1CreditPct: 15,
      tier2DelayMinutes: 120,
      tier2CreditPct: 35,
      maxCreditPct: 50,
    },
    {
      lane: "PRIORITY",
      name: "Priority Studio SLA",
      graceMinutes: 15,
      tier1DelayMinutes: 15,
      tier1CreditPct: 25,
      tier2DelayMinutes: 60,
      tier2CreditPct: 50,
      maxCreditPct: 75,
    },
    {
      lane: "RUSH",
      name: "Rush Guaranteed SLA",
      graceMinutes: 5,
      tier1DelayMinutes: 5,
      tier1CreditPct: 50,
      tier2DelayMinutes: 30,
      tier2CreditPct: 100,
      maxCreditPct: 100,
    },
  ];

  const policyMap: Record<string, string> = {};
  for (const p of slaPolicies) {
    const saved = await client.sLAPolicy.upsert({
      where: { lane: p.lane },
      update: { name: p.name },
      create: p,
    });
    policyMap[p.lane] = saved.id;
  }

  // 6. Sample Jobs across BOTH companies (for tenant isolation verification)
  const now = new Date();
  const in4Hours = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  const in8Hours = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const nebulaJob1 = await client.renderingJob.upsert({
    where: { jobCode: "RS-DEMO-0412" },
    update: {},
    create: {
      id: "job_nebula_0412",
      companyId: nebula.id,
      createdById: maya.id,
      jobCode: "RS-DEMO-0412",
      title: "Ep04_Shot042_HeroSpaceship_Lighting (Demo)",
      engine: "CYCLES",
      resolutionWidth: 3840,
      resolutionHeight: 2160,
      totalFrames: 240,
      completedFrames: 178,
      samplesPerFrame: 256,
      complexityScore: 1.35,
      lane: "RUSH",
      status: "RENDERING",
      requestedDeadlineAt: in4Hours,
      promisedDeliveryAt: in4Hours,
      estimatedGpuMinutes: 780,
      actualGpuMinutes: 562,
      assignedClusterCode: "CLUSTER-A",
      startedAt: new Date(now.getTime() - 60 * 60 * 1000),
    },
  });

  const nebulaJob2 = await client.renderingJob.upsert({
    where: { jobCode: "RS-DEMO-0409" },
    update: {},
    create: {
      id: "job_nebula_0409",
      companyId: nebula.id,
      createdById: liam.id,
      jobCode: "RS-DEMO-0409",
      title: "Solstice_CityFlythrough_Final (Demo)",
      engine: "UNREAL",
      resolutionWidth: 3840,
      resolutionHeight: 2160,
      totalFrames: 600,
      completedFrames: 600,
      samplesPerFrame: 128,
      complexityScore: 1.0,
      lane: "PRIORITY",
      status: "COMPLETED",
      requestedDeadlineAt: yesterday,
      promisedDeliveryAt: yesterday,
      estimatedGpuMinutes: 620,
      actualGpuMinutes: 558,
      assignedClusterCode: "CLUSTER-A",
      startedAt: new Date(yesterday.getTime() - 3 * 60 * 60 * 1000),
      completedAt: new Date(yesterday.getTime() - 25 * 60 * 1000),
    },
  });

  const kronoJob1 = await client.renderingJob.upsert({
    where: { jobCode: "RS-DEMO-0415" },
    update: {},
    create: {
      id: "job_krono_0415",
      companyId: krono.id,
      createdById: henrik.id,
      jobCode: "RS-DEMO-0415",
      title: "NordicTower_Atrium_8K_StillSet (Demo)",
      engine: "ARNOLD",
      resolutionWidth: 7680,
      resolutionHeight: 4320,
      totalFrames: 24,
      completedFrames: 15,
      samplesPerFrame: 512,
      complexityScore: 1.4,
      lane: "PRIORITY",
      status: "RENDERING",
      requestedDeadlineAt: in8Hours,
      promisedDeliveryAt: in8Hours,
      estimatedGpuMinutes: 540,
      actualGpuMinutes: 334,
      assignedClusterCode: "CLUSTER-B",
      startedAt: new Date(now.getTime() - 45 * 60 * 1000),
    },
  });

  // 7. Quotes & Line Items
  const nebulaQuote = await client.renderingQuote.upsert({
    where: { quoteCode: "QT-DEMO-2048" },
    update: {},
    create: {
      id: "qt_nebula_2048",
      jobId: nebulaJob1.id,
      companyId: nebula.id,
      quoteCode: "QT-DEMO-2048",
      lane: "RUSH",
      status: "ACCEPTED",
      isFeasible: true,
      estimatedGpuMinutes: 780,
      estimatedQueueWaitMinutes: 4,
      estimatedRenderMinutes: 98,
      projectedDeliveryAt: in4Hours,
      utilizationAtQuotePct: 75.0,
      subtotalMinor: 24500,
      marginMinor: 3950,
      totalMinor: 28450,
      currency: "USD",
      expiresAt: in4Hours,
      acceptedAt: now,
      lineItems: {
        create: [
          {
            code: "BASE_COMPUTE",
            label: "Base GPU Compute",
            description: "780 est. GPU-min × $0.18/min",
            quantity: 780,
            unit: "gpu_minute",
            unitPriceMinor: 18,
            amountMinor: 14040,
            sortOrder: 1,
          },
          {
            code: "LANE_URGENCY",
            label: "RUSH Lane Multiplier",
            description: "1.85x rush turnaround guarantee",
            quantity: 1,
            unit: "multiplier",
            unitPriceMinor: 14410,
            amountMinor: 14410,
            sortOrder: 2,
          },
        ],
      },
    },
  });

  await client.renderingQuote.upsert({
    where: { quoteCode: "QT-DEMO-3011" },
    update: {},
    create: {
      id: "qt_krono_3011",
      jobId: kronoJob1.id,
      companyId: krono.id,
      quoteCode: "QT-DEMO-3011",
      lane: "PRIORITY",
      status: "ACCEPTED",
      isFeasible: true,
      estimatedGpuMinutes: 540,
      estimatedQueueWaitMinutes: 10,
      estimatedRenderMinutes: 72,
      projectedDeliveryAt: in8Hours,
      utilizationAtQuotePct: 58.0,
      subtotalMinor: 17000,
      marginMinor: 2620,
      totalMinor: 19620,
      currency: "EUR",
      expiresAt: in8Hours,
      acceptedAt: now,
    },
  });

  // 7b. Seed CapacityReservations for active demo jobs (idempotent)
  const existingNebulaRes = await client.capacityReservation.count({
    where: { jobId: nebulaJob1.id },
  });
  if (existingNebulaRes === 0) {
    const clANodes = await client.gPUResource.findMany({
      where: { clusterId: "cl_a_us_east", status: "ACTIVE_RENDER" },
      take: 4,
    });
    for (const node of clANodes) {
      await client.gPUResource.update({
        where: { id: node.id },
        data: { currentJobId: nebulaJob1.id },
      });
      await client.capacityReservation.create({
        data: {
          jobId: nebulaJob1.id,
          quoteId: nebulaQuote.id,
          gpuResourceId: node.id,
          companyId: nebula.id,
          status: "ACTIVE",
          windowStartAt: new Date(now.getTime() - 60 * 60 * 1000),
          windowEndAt: in4Hours,
          reservedMinutes: 195,
        },
      });
    }
  }

  const kronoQuoteRecord = await client.renderingQuote.findUnique({
    where: { quoteCode: "QT-DEMO-3011" },
  });
  const existingKronoRes = await client.capacityReservation.count({
    where: { jobId: kronoJob1.id },
  });
  if (existingKronoRes === 0 && kronoQuoteRecord) {
    const clBNodes = await client.gPUResource.findMany({
      where: { clusterId: "cl_b_eu_central", status: "ACTIVE_RENDER" },
      take: 4,
    });
    for (const node of clBNodes) {
      await client.gPUResource.update({
        where: { id: node.id },
        data: { currentJobId: kronoJob1.id },
      });
      await client.capacityReservation.create({
        data: {
          jobId: kronoJob1.id,
          quoteId: kronoQuoteRecord.id,
          gpuResourceId: node.id,
          companyId: krono.id,
          status: "ACTIVE",
          windowStartAt: new Date(now.getTime() - 45 * 60 * 1000),
          windowEndAt: in8Hours,
          reservedMinutes: 135,
        },
      });
    }
  }

  // 8. Usage, Invoices & Payments
  const existingUsageCount = await client.renderingUsage.count({
    where: { jobId: nebulaJob2.id },
  });
  if (existingUsageCount === 0) {
    const usage = await client.renderingUsage.create({
      data: {
        jobId: nebulaJob2.id,
        companyId: nebula.id,
        gpuResourceId: firstNodes["CLUSTER-A"],
        idempotencyKey: "usage_demo_nebula_0409",
        usageType: "RENDER_EXECUTION",
        framesRendered: 600,
        gpuMinutesConsumed: 558,
        billableMinutes: 558,
        unitRateMinor: 18,
        computedCostMinor: 16524,
        currency: "USD",
      },
    });

    await client.usageMeterEvent.create({
      data: {
        renderingUsageId: usage.id,
        companyId: nebula.id,
        idempotencyKey: "meter_demo_nebula_0409",
        meterName: "gpu_compute_minutes",
        quantity: 558,
        mode: "OFFLINE_DEMO",
        syncStatus: "SIMULATED",
      },
    });
  }

  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const nebulaInv = await client.invoice.upsert({
    where: { invoiceNumber: "INV-DEMO-0112" },
    update: {
      subtotalMinor: 16524,
      amountPaidMinor: 16524,
      dueAt: yesterday,
      reconciledAt: yesterday,
      isDemo: true,
    },
    create: {
      id: "inv_nebula_0112",
      companyId: nebula.id,
      jobId: nebulaJob2.id,
      invoiceNumber: "INV-DEMO-0112",
      status: "PAID",
      quotedMinor: 17640,
      actualUsageMinor: 16524,
      subtotalMinor: 16524,
      taxMinor: 0,
      adjustmentMinor: -1116,
      slaCreditMinor: 0,
      amountPaidMinor: 16524,
      totalMinor: 16524,
      currency: "USD",
      issuedAt: yesterday,
      dueAt: yesterday,
      paidAt: yesterday,
      reconciledAt: yesterday,
      isDemo: true,
      lineItems: {
        create: [
          {
            itemType: "RESERVED_COMPUTE",
            description: "Reserved Priority Compute (620 GPU-min)",
            quantity: 620,
            unitMinor: 28,
            amountMinor: 17640,
            sortOrder: 1,
          },
          {
            itemType: "USAGE_ADJUSTMENT",
            description: "Early completion adjustment (-62 GPU-min)",
            quantity: -62,
            unitMinor: 18,
            amountMinor: -1116,
            sortOrder: 2,
          },
        ],
      },
    },
  });

  await client.renderingUsage.updateMany({
    where: { idempotencyKey: "usage_demo_nebula_0409", invoiceId: null },
    data: { invoiceId: nebulaInv.id },
  });

  await client.invoice.upsert({
    where: { invoiceNumber: "INV-DEMO-0205" },
    update: {
      subtotalMinor: 19620,
      dueAt: in7Days,
      isDemo: true,
    },
    create: {
      id: "inv_krono_0205",
      companyId: krono.id,
      jobId: kronoJob1.id,
      invoiceNumber: "INV-DEMO-0205",
      status: "OPEN",
      quotedMinor: 19620,
      actualUsageMinor: 19620,
      subtotalMinor: 19620,
      taxMinor: 0,
      adjustmentMinor: 0,
      slaCreditMinor: 0,
      amountPaidMinor: 0,
      totalMinor: 19620,
      currency: "EUR",
      issuedAt: now,
      dueAt: in7Days,
      isDemo: true,
    },
  });

  await client.payment.upsert({
    where: { idempotencyKey: "pay_demo_nebula_0412" },
    update: {},
    create: {
      companyId: nebula.id,
      quoteId: nebulaQuote.id,
      invoiceId: nebulaInv.id,
      mode: "OFFLINE_DEMO",
      providerSessionId: "demo_cs_nebula_0412",
      idempotencyKey: "pay_demo_nebula_0412",
      status: "SUCCEEDED",
      amountMinor: 16524,
      currency: "USD",
      paidAt: yesterday,
    },
  });

  // 9. SLA Cases
  await client.sLACase.upsert({
    where: { jobId: nebulaJob2.id },
    update: {},
    create: {
      companyId: nebula.id,
      jobId: nebulaJob2.id,
      policyId: policyMap["PRIORITY"],
      promisedDeliveryAt: yesterday,
      actualDeliveryAt: new Date(yesterday.getTime() - 25 * 60 * 1000),
      delayMinutes: 0,
      status: "MET",
      rootCause: "Delivered 25 minutes ahead of promised SLA deadline.",
    },
  });

  // 10. Notifications (deterministic IDs so re-seeding is idempotent)
  const notifications = [
    {
      id: "notif_nebula_1",
      userId: maya.id,
      companyId: nebula.id,
      category: "JOB",
      severity: "INFO",
      title: "RS-DEMO-0412 rendering at 74% (Demo)",
      message: "Ep04_Shot042_HeroSpaceship_Lighting is progressing within your Rush SLA window.",
      actionUrl: "/dashboard/jobs/job_nebula_0412",
    },
    {
      id: "notif_nebula_2",
      userId: maya.id,
      companyId: nebula.id,
      category: "BILLING",
      severity: "SUCCESS",
      title: "Invoice INV-DEMO-0112 reconciled (-$11.16 credit)",
      message: "Actual metered usage (558 GPU-min) was below quoted estimate.",
      actionUrl: "/dashboard/invoices",
    },
    {
      id: "notif_krono_1",
      userId: henrik.id,
      companyId: krono.id,
      category: "JOB",
      severity: "INFO",
      title: "RS-DEMO-0415 active on CLUSTER-B (Demo)",
      message: "NordicTower_Atrium_8K_StillSet has completed 15 of 24 frames.",
      actionUrl: "/dashboard/jobs",
    },
    {
      id: "notif_admin_1",
      userId: elena.id,
      companyId: platformOps.id,
      category: "SYSTEM",
      severity: "INFO",
      title: "Platform Operations Seed Initialized",
      message: "32 simulated GPU nodes across 3 regional clusters are online in Demo Mode.",
      actionUrl: "/admin/infrastructure",
    },
  ];

  for (const n of notifications) {
    await client.notification.upsert({
      where: { id: n.id },
      update: {},
      create: n,
    });
  }

  // 11. System Settings
  const settings = [
    {
      key: "payment.mode",
      valueJson: JSON.stringify("OFFLINE_DEMO"),
      category: "PAYMENT",
      description: "Active payment mode: OFFLINE_DEMO or STRIPE_TEST",
      updatedById: rootAdmin.id,
    },
    {
      key: "pricing.base_rate_minor",
      valueJson: JSON.stringify(18),
      category: "PRICING",
      description: "Base compute rate in minor units per GPU-minute",
      updatedById: rootAdmin.id,
    },
    {
      key: "pricing.min_margin_pct",
      valueJson: JSON.stringify(18),
      category: "PRICING",
      description: "Minimum gross margin percentage enforced on quotes",
      updatedById: rootAdmin.id,
    },
    {
      key: "simulator.tick_interval_ms",
      valueJson: JSON.stringify(2000),
      category: "SIMULATOR",
      description: "Local rendering simulator tick cadence in milliseconds",
      updatedById: rootAdmin.id,
    },
  ];

  for (const s of settings) {
    await client.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 12. Demo Scenarios
  const scenarios = [
    {
      code: "PEAK_SURGE_TEST",
      name: "Peak Cluster Utilization Surge",
      description: "Simulates 92% utilization pressure across CLUSTER-A and CLUSTER-C.",
      configJson: JSON.stringify({ targetUtilizationPct: 92 }),
    },
    {
      code: "GPU_FAILURE_RECOVERY",
      name: "Simulated GPU Node Crash & Failover",
      description: "Marks a node DEGRADED mid-render and triggers frame batch failover.",
      configJson: JSON.stringify({ failNode: "CL-C-04" }),
    },
    {
      code: "SLA_BREACH_CREDIT",
      name: "SLA Breach Detection & Verified Credit",
      description: "Simulates a breach past grace minutes and prepares a policy credit.",
      configJson: JSON.stringify({ delayMinutes: 24 }),
    },
  ];

  for (const sc of scenarios) {
    await client.demoScenario.upsert({
      where: { code: sc.code },
      update: {},
      create: sc,
    });
  }

  // 13. Baseline AuditLog (idempotent: seed only if zero SEED_INITIALIZED logs exist)
  const existingSeedAudit = await client.auditLog.count({
    where: { action: "SYSTEM_SEED_INITIALIZED" },
  });
  if (existingSeedAudit === 0) {
    await client.auditLog.create({
      data: {
        actorUserId: rootAdmin.id,
        companyId: platformOps.id,
        action: "SYSTEM_SEED_INITIALIZED",
        entityType: "System",
        entityId: "seed-v1",
        metadataJson: JSON.stringify({
          clusters: 3,
          companies: 3,
          users: 5,
          mode: "DEMO_SEED",
        }),
      },
    });
  }

  const pragmas = await verifySqlitePragmas(client);
  return {
    companies: { nebulaId: nebula.id, kronoId: krono.id, opsId: platformOps.id },
    users: { mayaId: maya.id, liamId: liam.id, henrikId: henrik.id, elenaId: elena.id, rootAdminId: rootAdmin.id },
    pragmas,
  };
}

if (require.main === module) {
  seedDatabase()
    .then((summary) => {
      console.log("[Seed Complete]", JSON.stringify(summary));
    })
    .catch((err) => {
      console.error("[Seed Failed]", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
