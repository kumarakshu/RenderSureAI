import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonErrorResponse } from "@/lib/errors";
import { requirePermission } from "@/lib/auth/server-auth";
import { DemoControlService } from "@/services/demo/demo-control.service";

const demoTriggerSchema = z.object({
  scenarioCode: z.enum([
    "PEAK_SURGE_TEST",
    "GPU_FAILURE_RECOVERY",
    "SLA_BREACH_CREDIT",
    "RESET_DEMO_STATE",
  ]),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("ADMIN_VIEW");
    const body = await req.json();
    const parsed = demoTriggerSchema.parse(body);
    const result = await DemoControlService.runScenario(actor, parsed.scenarioCode);
    return NextResponse.json({ ...result, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
