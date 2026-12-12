import { z } from "zod";

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required.").max(100),
    email: z.string().trim().toLowerCase().email("Valid work email is required.").max(160),
    companyName: z.string().trim().min(2, "Company name is required.").max(120),
    studioType: z
      .enum(["VFX", "ANIMATION", "ARCHVIZ", "CREATIVE", "ENTERPRISE"])
      .optional()
      .default("VFX"),
    defaultCurrency: z.enum(["USD", "EUR", "GBP"]).optional().default("USD"),
    password: z.string().min(10, "Password must be at least 10 characters.").max(128),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email is required.").max(160),
  password: z.string().min(1, "Password is required.").max(128),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(100),
});

export const updateCompanySettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  billingEmail: z.string().trim().toLowerCase().email().max(160).optional(),
  defaultCurrency: z.enum(["USD", "EUR", "GBP"]).optional(),
});

export const updateSystemSettingSchema = z.object({
  key: z.string().trim().min(1).max(80),
  valueJson: z.string().trim().min(1).max(2000),
  reason: z.string().trim().min(3, "Provide a brief audit reason.").max(300).optional(),
});
