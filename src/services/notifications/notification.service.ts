import { ensureSqliteHardened, prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { requireTenantCompanyId, type AuthenticatedActor } from "@/lib/auth/rbac";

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
};
