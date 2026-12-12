import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { NotificationService } from "@/services/notifications/notification.service";

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedUser();
    const { id } = await context.params;
    const notification = await NotificationService.markAsRead(actor, id);
    return NextResponse.json({ notification });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
