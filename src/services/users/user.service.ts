import { ensureSqliteHardened, prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import type { AuthenticatedActor } from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";

export const UserService = {
  async getCurrentUser(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    const user = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        company: {
          select: {
            id: true,
            name: true,
            slug: true,
            studioType: true,
            defaultCurrency: true,
            billingEmail: true,
            status: true,
          },
        },
        sessions: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            userAgent: true,
            ipAddress: true,
            createdAt: true,
            expiresAt: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError("User account not found.");
    }
    return user;
  },

  async updateProfile(
    actor: AuthenticatedActor,
    input: { fullName: string }
  ) {
    await ensureSqliteHardened();
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: actor.userId },
        data: { fullName: input.fullName.trim() },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          companyId: true,
          updatedAt: true,
        },
      });

      await AuditLogService.record(
        {
          actorUserId: actor.userId,
          companyId: actor.companyId,
          action: "PROFILE_UPDATED",
          entityType: "User",
          entityId: actor.userId,
          metadata: { fullName: user.fullName },
        },
        tx
      );

      return user;
    });

    return updated;
  },

  async getCompanyMembership(actor: AuthenticatedActor) {
    await ensureSqliteHardened();
    if (!actor.companyId) return null;
    return prisma.company.findUnique({
      where: { id: actor.companyId },
      select: {
        id: true,
        name: true,
        slug: true,
        studioType: true,
        defaultCurrency: true,
        status: true,
      },
    });
  },
};
