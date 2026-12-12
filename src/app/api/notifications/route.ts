import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { NotificationService } from "@/services/notifications/notification.service";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedUser();
    const unreadOnly = req.nextUrl.searchParams.get("unread") === "true";
    const [notifications, unreadCount] = await Promise.all([
      NotificationService.listForUser(actor, unreadOnly),
      NotificationService.countUnread(actor),
    ]);
    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function PATCH() {
  try {
    const actor = await requireAuthenticatedUser();
    const result = await NotificationService.markAllAsRead(actor);
    return NextResponse.json(result);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
