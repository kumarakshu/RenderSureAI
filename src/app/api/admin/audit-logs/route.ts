import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { AuditLogService } from "@/services/audit/audit-log.service";

export async function GET(req: NextRequest) {
  try {
    await requirePermission("ADMIN_VIEW");
    const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
    const rawLogs = await AuditLogService.listRecent(100);

    const logs = q
      ? rawLogs.filter(
          (l) =>
            l.action.toLowerCase().includes(q) ||
            l.entityType.toLowerCase().includes(q) ||
            l.entityId.toLowerCase().includes(q) ||
            (l.actor?.fullName.toLowerCase().includes(q) ?? false) ||
            l.metadataJson.toLowerCase().includes(q)
        )
      : rawLogs;

    return NextResponse.json({ logs });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
