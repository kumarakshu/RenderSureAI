import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { CopilotService } from "@/services/copilot/copilot.service";

const askSchema = z.object({
  prompt: z.string().trim().min(2, "Enter a question for RenderSure Copilot.").max(500),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedUser();
    const body = await req.json();
    const parsed = askSchema.parse(body);
    const reply = await CopilotService.answerStudioQuestion(actor, parsed.prompt);
    return NextResponse.json(reply);
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
