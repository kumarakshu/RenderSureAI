import { z } from "zod";

export const billingPeriodQuerySchema = z.object({
  period: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Billing period must use YYYY-MM format.")
    .optional(),
});

export const reconcileUsageSchema = z.object({
  companyId: z.string().min(1, "companyId is required."),
  period: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Billing period must use YYYY-MM format.")
    .optional(),
  issueImmediately: z.boolean().optional().default(false),
});

export const createAdminInvoiceSchema = z.object({
  companyId: z.string().min(1, "companyId is required."),
  period: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
  dueDays: z.number().int().min(1).max(90).optional().default(14),
  issueImmediately: z.boolean().optional().default(false),
});

export const voidInvoiceSchema = z.object({
  reason: z.string().trim().min(3, "Provide a void reason.").max(300),
});

export const settleInvoiceSchema = z.object({
  amountMinor: z.number().int().positive("Payment amountMinor must be positive."),
  currency: z.enum(["USD", "EUR", "GBP"]),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  notes: z.string().trim().max(300).optional(),
  simulateFailure: z.boolean().optional().default(false),
});

export const evaluateSlaSchema = z.object({
  jobId: z.string().min(1).optional(),
});

export const approveCompensationSchema = z.object({
  notes: z.string().trim().max(300).optional(),
});

export const rejectCompensationSchema = z.object({
  reason: z.string().trim().min(3, "Provide a rejection reason.").max(300),
});
