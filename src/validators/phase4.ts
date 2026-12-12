import { z } from "zod";

export const SERVICE_LANE_SCHEMA = z.enum(["STANDARD", "PRIORITY", "RUSH"]);
export const RENDER_ENGINE_SCHEMA = z.enum(["CYCLES", "ARNOLD", "REDSHIFT", "UNREAL"]);
export const CURRENCY_SCHEMA = z.enum(["USD", "EUR", "GBP"]);

export const estimateWorkloadSchema = z.object({
  engine: RENDER_ENGINE_SCHEMA,
  resolutionWidth: z.number().int().min(320).max(15360),
  resolutionHeight: z.number().int().min(240).max(8640),
  totalFrames: z.number().int().min(1).max(100000),
  samplesPerFrame: z.number().int().min(16).max(8192),
  complexityScore: z.number().min(0.5).max(3.0).optional().default(1.0),
  lane: SERVICE_LANE_SCHEMA,
  requestedDeadlineAt: z.string().datetime(),
  gpuTierVramGb: z.union([z.literal(24), z.literal(48), z.literal(80)]).optional(),
  // Explicitly reject/ignore any client pricing tampering via strict schema
});

export const createRenderingJobSchema = z.object({
  title: z.string().trim().min(3, "Job title must be at least 3 characters.").max(140),
  engine: RENDER_ENGINE_SCHEMA,
  resolutionWidth: z.number().int().min(320).max(15360),
  resolutionHeight: z.number().int().min(240).max(8640),
  totalFrames: z.number().int().min(1).max(100000),
  samplesPerFrame: z.number().int().min(16).max(8192),
  complexityScore: z.number().min(0.5).max(3.0).optional().default(1.0),
  lane: SERVICE_LANE_SCHEMA,
  requestedDeadlineAt: z.string().datetime(),
  gpuTierVramGb: z.union([z.literal(24), z.literal(48), z.literal(80)]).optional(),
  generateQuote: z.boolean().optional().default(true),
});

export const generateQuoteSchema = z.object({
  lane: SERVICE_LANE_SCHEMA.optional(),
  requestedDeadlineAt: z.string().datetime().optional(),
  gpuTierVramGb: z.union([z.literal(24), z.literal(48), z.literal(80)]).optional(),
});

export const acceptQuoteSchema = z.object({
  quoteId: z.string().min(1).optional(),
});

export const adminClusterHealthSchema = z.object({
  clusterId: z.string().min(1),
  healthStatus: z.enum(["HEALTHY", "DEGRADED", "MAINTENANCE", "OFFLINE"]),
});

export const adminTickSimulatorSchema = z.object({
  jobId: z.string().min(1).optional(),
  simulateFailure: z.boolean().optional().default(false),
  framesStep: z.number().int().min(1).max(1000).optional(),
});
