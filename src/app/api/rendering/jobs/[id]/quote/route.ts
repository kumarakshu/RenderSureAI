import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { RenderingQuoteService } from "@/services/quotes/rendering-quote.service";
import { generateQuoteSchema } from "@/validators/phase4";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedUser();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = generateQuoteSchema.parse(body);

    const result = await RenderingQuoteService.generateQuoteForJob(actor, id, {
      lane: parsed.lane,
      requestedDeadlineAt: parsed.requestedDeadlineAt
        ? new Date(parsed.requestedDeadlineAt)
        : undefined,
      gpuTierVramGb: parsed.gpuTierVramGb,
    });

    return NextResponse.json({ ...result, simulated: true }, { status: 201 });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
