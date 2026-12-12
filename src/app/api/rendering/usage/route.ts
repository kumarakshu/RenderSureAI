import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { UsageMeteringService } from "@/services/usage/usage-metering.service";

export async function GET() {
  try {
    const actor = await requireAuthenticatedUser();
    const summary = await UsageMeteringService.getCompanyUsageSummary(actor);
    return NextResponse.json(summary);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
