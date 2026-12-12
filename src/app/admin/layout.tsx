import React from "react";
import { WorkspaceShell } from "@/components/navigation/WorkspaceShell";
import { SessionProvider } from "@/components/auth/SessionProvider";
import { requireAdminPageSession } from "@/lib/auth/server-auth";
import { NotificationService } from "@/services/notifications/notification.service";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await requireAdminPageSession("/admin");
  const unreadNotifications = await NotificationService.countUnread(actor);

  return (
    <SessionProvider
      user={{
        userId: actor.userId,
        email: actor.email,
        fullName: actor.fullName,
        role: actor.role,
        companyId: actor.companyId,
        companyName: actor.companyName,
        companyCurrency: actor.companyCurrency,
        unreadNotifications,
      }}
    >
      <WorkspaceShell mode="admin">{children}</WorkspaceShell>
    </SessionProvider>
  );
}
