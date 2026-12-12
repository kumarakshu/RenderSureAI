export type ServiceLane = "STANDARD" | "PRIORITY" | "RUSH";

export type RenderEngine = "CYCLES" | "ARNOLD" | "REDSHIFT" | "UNREAL";

export type JobStatus =
  | "DRAFT"
  | "QUOTED"
  | "AWAITING_PAYMENT"
  | "SCHEDULED"
  | "QUEUED"
  | "RENDERING"
  | "PAUSED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type ClusterHealth = "HEALTHY" | "DEGRADED" | "MAINTENANCE" | "OFFLINE";

export type GpuNodeStatus =
  | "AVAILABLE"
  | "ACTIVE_RENDER"
  | "RESERVED"
  | "DEGRADED"
  | "MAINTENANCE"
  | "OFFLINE";

export type FeasibilityVerdict = "FEASIBLE" | "FEASIBLE_WITH_PRIORITY" | "NOT_FEASIBLE";

export type PaymentMode = "STRIPE_TEST" | "OFFLINE_DEMO";

export interface DemoGpuNode {
  id: string;
  nodeCode: string;
  gpuModel: string;
  vramGb: number;
  status: GpuNodeStatus;
  loadPct: number;
  tempC: number;
  currentJobCode?: string;
}

export interface DemoGpuCluster {
  id: string;
  code: string;
  name: string;
  region: string;
  gpuModel: string;
  vramGbPerNode: number;
  totalNodes: number;
  availableNodes: number;
  activeNodes: number;
  reservedNodes: number;
  utilizationPct: number;
  speedMultiplier: number;
  healthStatus: ClusterHealth;
  supportedLanes: ServiceLane[];
  nodes: DemoGpuNode[];
}

export interface DemoJob {
  id: string;
  jobCode: string;
  title: string;
  studioName: string;
  engine: RenderEngine;
  resolution: string;
  totalFrames: number;
  completedFrames: number;
  samplesPerFrame: number;
  lane: ServiceLane;
  status: JobStatus;
  clusterCode: string;
  estimatedGpuMinutes: number;
  actualGpuMinutes: number;
  quotedMinor: number;
  promisedDeliveryAt: string;
  projectedEtaLabel: string;
  slaStatus: "MONITORING" | "MET" | "AT_RISK" | "BREACH_DETECTED";
}

export interface QuoteLineItemPreview {
  code:
    | "BASE_COMPUTE"
    | "COMPLEXITY_SURCHARGE"
    | "UTILIZATION_SURGE"
    | "LANE_URGENCY"
    | "CAPACITY_RESERVATION";
  label: string;
  description: string;
  amountMinor: number;
}

export interface PricingQuotePreview {
  estimatedGpuMinutes: number;
  lane: ServiceLane;
  utilizationPct: number;
  lineItems: QuoteLineItemPreview[];
  infraCostFloorMinor: number;
  marginPct: number;
  totalMinor: number;
  currency: "USD";
}

export interface FeasibilityPreviewResult {
  verdict: FeasibilityVerdict;
  requestedHours: number;
  earliestHours: number;
  recommendedLane: ServiceLane;
  estimatedGpuMinutes: number;
  parallelNodes: number;
  queueWaitMinutes: number;
  renderWallMinutes: number;
  safetyBufferMinutes: number;
  explanation: string;
  alternativeSummary: string;
}

export interface DemoQuoteRecord {
  id: string;
  quoteCode: string;
  jobCode: string;
  jobTitle: string;
  lane: ServiceLane;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REJECTED_INFEASIBLE";
  estimatedGpuMinutes: number;
  totalMinor: number;
  expiresInLabel: string;
  reason?: string;
  lineItems: QuoteLineItemPreview[];
}

export interface DemoInvoiceRecord {
  id: string;
  invoiceNumber: string;
  jobCode: string;
  studioName: string;
  status: "PAID" | "OPEN" | "CREDITED";
  quotedMinor: number;
  actualUsageMinor: number;
  adjustmentMinor: number;
  slaCreditMinor: number;
  totalMinor: number;
  issuedAtLabel: string;
  mode: PaymentMode;
}

export interface DemoSLACase {
  id: string;
  jobCode: string;
  studioName: string;
  lane: ServiceLane;
  promisedAtLabel: string;
  actualAtLabel: string;
  delayMinutes: number;
  status: "MONITORING" | "MET" | "BREACH_DETECTED" | "VERIFIED_ELIGIBLE" | "COMPENSATED";
  creditPct: number;
  compensationMinor: number;
  rootCause: string;
}

export interface DemoAuditLog {
  id: string;
  actor: string;
  role: string;
  action: string;
  entity: string;
  summary: string;
  timestampLabel: string;
}

export interface DemoNotification {
  id: string;
  category: "JOB" | "QUOTE" | "BILLING" | "SLA" | "SYSTEM";
  severity: "INFO" | "SUCCESS" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  timestampLabel: string;
  isRead: boolean;
}
