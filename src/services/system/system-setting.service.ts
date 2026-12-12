import { ensureSqliteHardened, prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { assertPermission, type AuthenticatedActor } from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";

const ALLOWED_SETTING_KEYS = new Set([
  "payment.mode",
  "pricing.base_rate_minor",
  "pricing.min_margin_pct",
  "simulator.tick_interval_ms",
]);

function validateSettingValue(key: string, parsed: unknown): void {
  if (key === "payment.mode") {
    if (parsed !== "OFFLINE_DEMO" && parsed !== "STRIPE_TEST") {
      throw new AppError("payment.mode must be OFFLINE_DEMO or STRIPE_TEST.");
    }
    return;
  }
  if (key === "pricing.base_rate_minor") {
    if (typeof parsed !== "number" || !Number.isInteger(parsed) || parsed < 1 || parsed > 1000) {
      throw new AppError("pricing.base_rate_minor must be an integer between 1 and 1000.");
    }
    return;
  }
  if (key === "pricing.min_margin_pct") {
    if (typeof parsed !== "number" || !Number.isInteger(parsed) || parsed < 5 || parsed > 80) {
      throw new AppError("pricing.min_margin_pct must be an integer between 5 and 80.");
    }
    return;
  }
  if (key === "simulator.tick_interval_ms") {
    if (typeof parsed !== "number" || !Number.isInteger(parsed) || parsed < 500 || parsed > 60000) {
      throw new AppError("simulator.tick_interval_ms must be between 500 and 60000 ms.");
    }
  }
}

export const SystemSettingService = {
  async listSettings(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_SETTINGS_READ");
    return prisma.systemSetting.findMany({
      orderBy: [{ category: "asc" }, { key: "asc" }],
    });
  },

  async updateSetting(
    actor: AuthenticatedActor,
    input: { key: string; valueJson: string; reason?: string }
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_SETTINGS_WRITE");

    if (!ALLOWED_SETTING_KEYS.has(input.key)) {
      throw new NotFoundError("Permitted system setting key not found.");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(input.valueJson);
    } catch {
      throw new AppError("Setting value must be valid JSON.");
    }
    validateSettingValue(input.key, parsed);

    const existing = await prisma.systemSetting.findUnique({
      where: { key: input.key },
    });
    if (!existing) {
      throw new NotFoundError("System setting not found.");
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.systemSetting.update({
        where: { key: input.key },
        data: {
          valueJson: JSON.stringify(parsed),
          updatedById: actor.userId,
        },
      });

      await AuditLogService.record(
        {
          actorUserId: actor.userId,
          companyId: actor.companyId,
          action: "SYSTEM_SETTING_UPDATED",
          entityType: "SystemSetting",
          entityId: updated.key,
          metadata: {
            previousValueJson: existing.valueJson,
            newValueJson: updated.valueJson,
            reason: input.reason ?? "Admin update",
          },
        },
        tx
      );

      return updated;
    });
  },
};
