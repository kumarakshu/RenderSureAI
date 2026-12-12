import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { RenderingQuoteService } from "@/services/quotes/rendering-quote.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedUser();
    const { id } = await context.params;
    const quote = await RenderingQuoteService.getQuoteById(actor, id);
    return NextResponse.json({ quote, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
