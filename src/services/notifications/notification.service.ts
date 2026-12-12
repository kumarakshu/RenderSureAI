import type { Prisma } from "@prisma/client";
import { ensureSqliteHardened, prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { requireTenantCompanyId, type AuthenticatedActor } from "@/lib/auth/rbac";

export interface EmitNotificationInput {
  userId?: string;
  companyId: string;
  category: "JOB" | "QUOTE" | "BILLING" | "SLA" | "SYSTEM";
  severity: "INFO" | "SUCCESS" | "WARNING" | "CRITICAL";
  title: string;
  message: string;
  actionUrl?: string;
}

export const NotificationService = {
  async listForUser(actor: AuthenticatedActor, unreadOnly = false) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    return prisma.notification.findMany({
      where: {
        userId: actor.userId,
        companyId,
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  },

  async countUnread(actor: AuthenticatedActor): Promise<number> {
    await ensureSqliteHardened();
    if (!actor.companyId) return 0;
    return prisma.notification.count({
      where: {
        userId: actor.userId,
        companyId: actor.companyId,
        isRead: false,
      },
    });
  },

  async markAsRead(actor: AuthenticatedActor, notificationId: string) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);

    const existing = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        userId: actor.userId,
        companyId,
      },
    });
    if (!existing) {
      throw new NotFoundError("Notification not found.");
    }

    return prisma.notification.update({
      where: { id: existing.id },
      data: {
        isRead: true,
        readAt: existing.readAt ?? new Date(),
      },
    });
  },

  async markAllAsRead(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    const result = await prisma.notification.updateMany({
      where: {
        userId: actor.userId,
        companyId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
    return { updatedCount: result.count };
  },

  /**
   * Emits a notification to a target user (or studio owner) idempotently by checking recent title+actionUrl.
   */
  async emitForCompany(
    input: EmitNotificationInput,
    txClient?: Prisma.TransactionClient
  ) {
    const run = async (tx: Prisma.TransactionClient) => {
      let targetUserId = input.userId;
      if (!targetUserId) {
        const owner = await tx.user.findFirst({
          where: { companyId: input.companyId, role: "CUSTOMER_OWNER", isActive: true },
          select: { id: true },
        });
        if (!owner) return null;
        targetUserId = owner.id;
      }

      const duplicate = await tx.notification.findFirst({
        where: {
          userId: targetUserId,
          companyId: input.companyId,
          title: input.title,
          actionUrl: input.actionUrl ?? null,
        },
      });
      if (duplicate) return duplicate;

      return tx.notification.create({
        data: {
          userId: targetUserId,
          companyId: input.companyId,
          category: input.category,
          severity: input.severity,
          title: input.title,
          message: input.message,
          actionUrl: input.actionUrl ?? null,
        },
      });
    };

    if (txClient) {
      return run(txClient);
    }
    await ensureSqliteHardened();
    return prisma.$transaction(run);
  },
};
