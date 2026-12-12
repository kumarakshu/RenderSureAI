import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAdminAccess, requirePermission } from "@/lib/auth/server-auth";
import { SystemSettingService } from "@/services/system/system-setting.service";
import { AuditLogService } from "@/services/audit/audit-log.service";
import { updateSystemSettingSchema } from "@/validators/phase3";

export async function GET() {
  try {
    const actor = await requireAdminAccess();
    const [settings, recentAuditLogs] = await Promise.all([
      SystemSettingService.listSettings(actor),
      AuditLogService.listRecent(15),
    ]);
    return NextResponse.json({ settings, recentAuditLogs });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requirePermission("ADMIN_SETTINGS_WRITE");
    const body = await req.json();
    const parsed = updateSystemSettingSchema.parse(body);
    const updated = await SystemSettingService.updateSetting(actor, parsed);
    return NextResponse.json({ setting: updated });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
