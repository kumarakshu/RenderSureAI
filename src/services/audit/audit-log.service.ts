import type { PrismaClient } from "@prisma/client";
import { ensureSqliteHardened, prisma } from "@/lib/db";

export interface AuditRecordInput {
  actorUserId?: string | null;
  companyId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

const REDACTED_KEYS = new Set([
  "password",
  "passwordHash",
  "confirmPassword",
  "token",
  "rawToken",
  "tokenHash",
  "secret",
  "cookie",
  "stripeSecret",
  "webhookSecret",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
]);

function sanitizeMetadata(meta?: Record<string, unknown>): string {
  if (!meta) return "{}";
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(k)) {
      safe[k] = "[REDACTED]";
    } else {
      safe[k] = v;
    }
  }
  return JSON.stringify(safe);
}

export const AuditLogService = {
  async record(
    input: AuditRecordInput,
    client: Pick<PrismaClient, "auditLog"> = prisma
  ) {
    if (client === prisma) {
      await ensureSqliteHardened();
    }
    return client.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        companyId: input.companyId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadataJson: sanitizeMetadata(input.metadata),
        ipAddress: input.ipAddress ?? null,
      },
    });
  },

  async listRecent(limit = 50, companyId?: string) {
    await ensureSqliteHardened();
    return prisma.auditLog.findMany({
      where: companyId ? { companyId } : undefined,
      orderBy: { createdAt: "desc" },
      take: Math.min(200, Math.max(1, limit)),
      include: {
        actor: {
          select: { id: true, fullName: true, email: true, role: true },
        },
      },
    });
  },
};
