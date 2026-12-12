import type {
  DemoAuditLog,
  DemoGpuCluster,
  DemoGpuNode,
  DemoInvoiceRecord,
  DemoJob,
  DemoNotification,
  DemoQuoteRecord,
  DemoSLACase,
  GpuNodeStatus,
} from "@/types/rendersure";

function buildNodes(
  prefix: string,
  gpuModel: string,
  vramGb: number,
  counts: { active: number; reserved: number; available: number; degraded?: number },
  jobCodes: string[]
): DemoGpuNode[] {
  const nodes: DemoGpuNode[] = [];
  let idx = 1;

  const pushBatch = (count: number, status: GpuNodeStatus, loadBase: number) => {
    for (let i = 0; i < count; i++) {
      const code = `${prefix}-${idx.toString().padStart(2, "0")}`;
      nodes.push({
        id: code,
        nodeCode: code,
        gpuModel,
        vramGb,
        status,
        loadPct:
          status === "ACTIVE_RENDER"
            ? loadBase + (idx % 9)
            : status === "RESERVED"
              ? 18
              : status === "DEGRADED"
                ? 62
                : 0,
        tempC:
          status === "ACTIVE_RENDER"
            ? 68 + (idx % 7)
            : status === "RESERVED"
              ? 46
              : status === "DEGRADED"
                ? 81
                : 34,
        currentJobCode:
          status === "ACTIVE_RENDER" || status === "RESERVED"
            ? jobCodes[idx % jobCodes.length]
            : undefined,
      });
      idx++;
    }
  };

  pushBatch(counts.active, "ACTIVE_RENDER", 88);
  pushBatch(counts.reserved, "RESERVED", 20);
  pushBatch(counts.degraded ?? 0, "DEGRADED", 60);
  pushBatch(counts.available, "AVAILABLE", 0);

  return nodes;
}

export const DEMO_CLUSTERS: DemoGpuCluster[] = [
  {
    id: "cluster-a",
    code: "CLUSTER-A",
    name: "GPU Cluster A · US-East VFX",
    region: "us-east-1 (Virginia)",
    gpuModel: "NVIDIA RTX 6000 Ada (48GB)",
    vramGbPerNode: 48,
    totalNodes: 24,
    activeNodes: 13,
    reservedNodes: 5,
    availableNodes: 6,
    utilizationPct: 75,
    speedMultiplier: 1.15,
    healthStatus: "HEALTHY",
    supportedLanes: ["STANDARD", "PRIORITY", "RUSH"],
    nodes: buildNodes(
      "CL-A",
      "NVIDIA RTX 6000 Ada",
      48,
      { active: 13, reserved: 5, available: 6 },
      ["RS-2026-0412", "RS-2026-0415", "RS-2026-0418"]
    ),
  },
  {
    id: "cluster-b",
    code: "CLUSTER-B",
    name: "GPU Cluster B · EU-Central ArchViz",
    region: "eu-central-1 (Frankfurt)",
    gpuModel: "NVIDIA L40S (48GB)",
    vramGbPerNode: 48,
    totalNodes: 24,
    activeNodes: 10,
    reservedNodes: 4,
    availableNodes: 10,
    utilizationPct: 58,
    speedMultiplier: 1.0,
    healthStatus: "HEALTHY",
    supportedLanes: ["STANDARD", "PRIORITY"],
    nodes: buildNodes(
      "CL-B",
      "NVIDIA L40S",
      48,
      { active: 10, reserved: 4, available: 10 },
      ["RS-2026-0414", "RS-2026-0419"]
    ),
  },
  {
    id: "cluster-c",
    code: "CLUSTER-C",
    name: "GPU Cluster C · Rush Dedicated",
    region: "us-west-2 (Oregon)",
    gpuModel: "NVIDIA H100 SXM (80GB)",
    vramGbPerNode: 80,
    totalNodes: 16,
    activeNodes: 9,
    reservedNodes: 4,
    availableNodes: 2,
    utilizationPct: 81,
    speedMultiplier: 1.45,
    healthStatus: "DEGRADED",
    supportedLanes: ["PRIORITY", "RUSH"],
    nodes: buildNodes(
      "CL-C",
      "NVIDIA H100 80GB",
      80,
      { active: 9, reserved: 4, available: 2, degraded: 1 },
      ["RS-2026-0420", "RS-2026-0421"]
    ),
  },
];

export const DEMO_JOBS: DemoJob[] = [
  {
    id: "job-0412",
    jobCode: "RS-2026-0412",
    title: "Ep04_Shot042_HeroSpaceship_Lighting",
    studioName: "Nebula VFX Studio",
    engine: "CYCLES",
    resolution: "3840×2160",
    totalFrames: 240,
    completedFrames: 178,
    samplesPerFrame: 256,
    lane: "RUSH",
    status: "RENDERING",
    clusterCode: "CLUSTER-A",
    estimatedGpuMinutes: 780,
    actualGpuMinutes: 562,
    quotedMinor: 28450,
    promisedDeliveryAt: "Today, 16:30 UTC",
    projectedEtaLabel: "16:12 UTC (18m buffer)",
    slaStatus: "MONITORING",
  },
  {
    id: "job-0415",
    jobCode: "RS-2026-0415",
    title: "NordicTower_Atrium_8K_StillSet",
    studioName: "Krono ArchViz",
    engine: "ARNOLD",
    resolution: "7680×4320",
    totalFrames: 24,
    completedFrames: 15,
    samplesPerFrame: 512,
    lane: "PRIORITY",
    status: "RENDERING",
    clusterCode: "CLUSTER-B",
    estimatedGpuMinutes: 540,
    actualGpuMinutes: 334,
    quotedMinor: 19620,
    promisedDeliveryAt: "Today, 18:00 UTC",
    projectedEtaLabel: "17:38 UTC (22m buffer)",
    slaStatus: "MONITORING",
  },
  {
    id: "job-0418",
    jobCode: "RS-2026-0418",
    title: "ChronoWatch_Macro_Caustics_Seq",
    studioName: "Nebula VFX Studio",
    engine: "REDSHIFT",
    resolution: "3840×2160",
    totalFrames: 180,
    completedFrames: 0,
    samplesPerFrame: 256,
    lane: "PRIORITY",
    status: "SCHEDULED",
    clusterCode: "CLUSTER-A",
    estimatedGpuMinutes: 420,
    actualGpuMinutes: 0,
    quotedMinor: 14180,
    promisedDeliveryAt: "Today, 21:00 UTC",
    projectedEtaLabel: "20:25 UTC (35m buffer)",
    slaStatus: "MONITORING",
  },
  {
    id: "job-0419",
    jobCode: "RS-2026-0419",
    title: "ForestFog_Volumetric_Lookdev",
    studioName: "Nebula VFX Studio",
    engine: "CYCLES",
    resolution: "1920×1080",
    totalFrames: 480,
    completedFrames: 0,
    samplesPerFrame: 128,
    lane: "STANDARD",
    status: "QUEUED",
    clusterCode: "CLUSTER-B",
    estimatedGpuMinutes: 216,
    actualGpuMinutes: 0,
    quotedMinor: 4020,
    promisedDeliveryAt: "Tomorrow, 08:00 UTC",
    projectedEtaLabel: "06:45 UTC (75m buffer)",
    slaStatus: "MONITORING",
  },
  {
    id: "job-0409",
    jobCode: "RS-2026-0409",
    title: "Solstice_CityFlythrough_Final",
    studioName: "Nebula VFX Studio",
    engine: "UNREAL",
    resolution: "3840×2160",
    totalFrames: 600,
    completedFrames: 600,
    samplesPerFrame: 128,
    lane: "PRIORITY",
    status: "COMPLETED",
    clusterCode: "CLUSTER-A",
    estimatedGpuMinutes: 620,
    actualGpuMinutes: 558,
    quotedMinor: 17640,
    promisedDeliveryAt: "Yesterday, 22:00 UTC",
    projectedEtaLabel: "Delivered 21:34 UTC",
    slaStatus: "MET",
  },
  {
    id: "job-0404",
    jobCode: "RS-2026-0404",
    title: "Hyperion_Engine_Exploded_View",
    studioName: "Atelier Motion Lab",
    engine: "CYCLES",
    resolution: "3840×2160",
    totalFrames: 300,
    completedFrames: 300,
    samplesPerFrame: 384,
    lane: "RUSH",
    status: "COMPLETED",
    clusterCode: "CLUSTER-C",
    estimatedGpuMinutes: 940,
    actualGpuMinutes: 1015,
    quotedMinor: 39800,
    promisedDeliveryAt: "Dec 10, 14:00 UTC",
    projectedEtaLabel: "Delivered 14:24 UTC (+24m)",
    slaStatus: "BREACH_DETECTED",
  },
];

export const DEMO_USAGE_TIMESERIES = [
  { day: "Dec 06", standard: 1420, priority: 840, rush: 310, spendUsd: 548 },
  { day: "Dec 07", standard: 1680, priority: 1120, rush: 420, spendUsd: 694 },
  { day: "Dec 08", standard: 1210, priority: 980, rush: 640, spendUsd: 662 },
  { day: "Dec 09", standard: 1890, priority: 1450, rush: 390, spendUsd: 812 },
  { day: "Dec 10", standard: 1540, priority: 1620, rush: 940, spendUsd: 978 },
  { day: "Dec 11", standard: 2040, priority: 1310, rush: 520, spendUsd: 845 },
  { day: "Dec 12", standard: 1760, priority: 1540, rush: 780, spendUsd: 892 },
];

export const DEMO_QUOTES: DemoQuoteRecord[] = [
  {
    id: "qt-2048",
    quoteCode: "QT-2048",
    jobCode: "RS-2026-0418",
    jobTitle: "ChronoWatch_Macro_Caustics_Seq",
    lane: "PRIORITY",
    status: "ACCEPTED",
    estimatedGpuMinutes: 420,
    totalMinor: 14180,
    expiresInLabel: "Locked & Paid",
    lineItems: [
      { code: "BASE_COMPUTE", label: "Base GPU Compute", description: "420 GPU-min × $0.18/min", amountMinor: 7560 },
      { code: "COMPLEXITY_SURCHARGE", label: "Resolution & Sample Complexity", description: "4K @ 256 samples", amountMinor: 2646 },
      { code: "UTILIZATION_SURGE", label: "Cluster Load Factor", description: "75% load (+12%)", amountMinor: 907 },
      { code: "LANE_URGENCY", label: "PRIORITY Lane", description: "1.35x priority multiplier", amountMinor: 2646 },
      { code: "CAPACITY_RESERVATION", label: "Capacity Reservation Lock", description: "5% non-preemptible lock", amountMinor: 421 },
    ],
  },
  {
    id: "qt-2051",
    quoteCode: "QT-2051",
    jobCode: "RS-2026-0422",
    jobTitle: "CyberDistrict_RainSim_4K",
    lane: "PRIORITY",
    status: "PENDING",
    estimatedGpuMinutes: 510,
    totalMinor: 16940,
    expiresInLabel: "11m 42s remaining",
    lineItems: [
      { code: "BASE_COMPUTE", label: "Base GPU Compute", description: "510 GPU-min × $0.18/min", amountMinor: 9180 },
      { code: "COMPLEXITY_SURCHARGE", label: "Resolution & Sample Complexity", description: "4K @ 256 samples", amountMinor: 3213 },
      { code: "UTILIZATION_SURGE", label: "Cluster Load Factor", description: "72% load (+9.6%)", amountMinor: 881 },
      { code: "LANE_URGENCY", label: "PRIORITY Lane", description: "1.35x priority multiplier", amountMinor: 3046 },
      { code: "CAPACITY_RESERVATION", label: "Capacity Reservation Lock", description: "5% non-preemptible lock", amountMinor: 620 },
    ],
  },
  {
    id: "qt-2045",
    quoteCode: "QT-2045",
    jobCode: "RS-2026-0417",
    jobTitle: "Stadium_12K_CrowdBake",
    lane: "STANDARD",
    status: "REJECTED_INFEASIBLE",
    estimatedGpuMinutes: 1920,
    totalMinor: 0,
    expiresInLabel: "Rejected by Engine",
    reason: "Requested 3h deadline requires 1,920 GPU-min; max 4-node STANDARD cap yields 8.3h earliest ETA.",
    lineItems: [],
  },
];

export const DEMO_INVOICES: DemoInvoiceRecord[] = [
  {
    id: "inv-0112",
    invoiceNumber: "INV-2026-0112",
    jobCode: "RS-2026-0409",
    studioName: "Nebula VFX Studio",
    status: "PAID",
    quotedMinor: 17640,
    actualUsageMinor: 16524,
    adjustmentMinor: -1116,
    slaCreditMinor: 0,
    totalMinor: 16524,
    issuedAtLabel: "Dec 11, 2026",
    mode: "OFFLINE_DEMO",
  },
  {
    id: "inv-0113",
    invoiceNumber: "INV-2026-0113",
    jobCode: "RS-2026-0412",
    studioName: "Nebula VFX Studio",
    status: "OPEN",
    quotedMinor: 28450,
    actualUsageMinor: 28450,
    adjustmentMinor: 0,
    slaCreditMinor: 0,
    totalMinor: 28450,
    issuedAtLabel: "Dec 12, 2026",
    mode: "STRIPE_TEST",
  },
  {
    id: "inv-0109",
    invoiceNumber: "INV-2026-0109",
    jobCode: "RS-2026-0404",
    studioName: "Atelier Motion Lab",
    status: "CREDITED",
    quotedMinor: 39800,
    actualUsageMinor: 39800,
    adjustmentMinor: 0,
    slaCreditMinor: 19900,
    totalMinor: 19900,
    issuedAtLabel: "Dec 10, 2026",
    mode: "STRIPE_TEST",
  },
];

export const DEMO_SLA_CASES: DemoSLACase[] = [
  {
    id: "sla-101",
    jobCode: "RS-2026-0412",
    studioName: "Nebula VFX Studio",
    lane: "RUSH",
    promisedAtLabel: "Today, 16:30 UTC",
    actualAtLabel: "In Progress (ETA 16:12)",
    delayMinutes: 0,
    status: "MONITORING",
    creditPct: 0,
    compensationMinor: 0,
    rootCause: "Active telemetry healthy — 18m headroom.",
  },
  {
    id: "sla-100",
    jobCode: "RS-2026-0409",
    studioName: "Nebula VFX Studio",
    lane: "PRIORITY",
    promisedAtLabel: "Dec 11, 22:00 UTC",
    actualAtLabel: "Dec 11, 21:34 UTC",
    delayMinutes: 0,
    status: "MET",
    creditPct: 0,
    compensationMinor: 0,
    rootCause: "Delivered 26m ahead of promised deadline.",
  },
  {
    id: "sla-098",
    jobCode: "RS-2026-0404",
    studioName: "Atelier Motion Lab",
    lane: "RUSH",
    promisedAtLabel: "Dec 10, 14:00 UTC",
    actualAtLabel: "Dec 10, 14:24 UTC",
    delayMinutes: 24,
    status: "COMPENSATED",
    creditPct: 50,
    compensationMinor: 19900,
    rootCause: "Node CL-C-09 transient thermal throttle triggered frame retry (+24m). Verified Tier 1 RUSH credit (50%).",
  },
];

export const DEMO_AUDIT_LOGS: DemoAuditLog[] = [
  {
    id: "aud-1",
    actor: "System Scheduler",
    role: "ENGINE",
    action: "CAPACITY_RESERVED",
    entity: "RS-2026-0418",
    summary: "Locked 6 GPU nodes on CLUSTER-A (18:00–20:25 UTC) with zero overlap.",
    timestampLabel: "2 mins ago",
  },
  {
    id: "aud-2",
    actor: "Elena Vance",
    role: "ADMIN_OPERATOR",
    action: "SLA_COMPENSATION_ISSUED",
    entity: "SLACase #sla-098",
    summary: "Verified node throttle root cause; applied $199.00 Tier-1 RUSH credit to INV-2026-0109.",
    timestampLabel: "41 mins ago",
  },
  {
    id: "aud-3",
    actor: "Maya Lin",
    role: "CUSTOMER_OWNER",
    action: "PAYMENT_CONFIRMED",
    entity: "QT-2048",
    summary: "Offline Demo checkout confirmed $141.80; promoted reservation HELD -> CONFIRMED.",
    timestampLabel: "1 hour ago",
  },
  {
    id: "aud-4",
    actor: "Deadline Engine",
    role: "ENGINE",
    action: "FEASIBILITY_REJECTED",
    entity: "QT-2045",
    summary: "Rejected 3h STANDARD deadline for 1,920 GPU-min job; suggested 8.3h earliest ETA.",
    timestampLabel: "3 hours ago",
  },
];

export const DEMO_NOTIFICATIONS: DemoNotification[] = [
  {
    id: "notif-1",
    category: "JOB",
    severity: "INFO",
    title: "Shot042 reached 74% frame completion",
    message: "RS-2026-0412 is rendering on 13 nodes in CLUSTER-A with an 18m SLA buffer.",
    timestampLabel: "4 mins ago",
    isRead: false,
  },
  {
    id: "notif-2",
    category: "QUOTE",
    severity: "WARNING",
    title: "Quote QT-2051 expires in 11 minutes",
    message: "Complete checkout for CyberDistrict_RainSim_4K to lock your PRIORITY slot.",
    timestampLabel: "12 mins ago",
    isRead: false,
  },
  {
    id: "notif-3",
    category: "BILLING",
    severity: "SUCCESS",
    title: "Invoice INV-2026-0112 reconciled (-$11.16 credit)",
    message: "Actual compute (558 GPU-min) was below quoted estimate; balance adjusted automatically.",
    timestampLabel: "Yesterday",
    isRead: true,
  },
];
