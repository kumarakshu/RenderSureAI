import { z } from "zod";

export const createStripeCheckoutSchema = z
  .object({
    invoiceId: z.string().min(1, "invoiceId is required."),
  })
  .strict();

export const adminPaymentFilterSchema = z.object({
  status: z
    .enum([
      "INITIATED",
      "PENDING",
      "SUCCEEDED",
      "FAILED",
      "EXPIRED",
      "REFUNDED",
      "REVERSED",
    ])
    .optional(),
  mode: z.enum(["STRIPE_TEST", "OFFLINE_DEMO"]).optional(),
});
