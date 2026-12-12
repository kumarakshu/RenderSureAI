import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { RenderingQuoteService } from "@/services/quotes/rendering-quote.service";
import { acceptQuoteSchema } from "@/validators/phase4";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedUser();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = acceptQuoteSchema.parse(body);

    const result = await RenderingQuoteService.acceptQuote(actor, id, parsed.quoteId);
    return NextResponse.json({ ...result, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
