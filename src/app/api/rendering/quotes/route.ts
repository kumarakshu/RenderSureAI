import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { RenderingQuoteService } from "@/services/quotes/rendering-quote.service";

export async function GET() {
  try {
    const actor = await requireAuthenticatedUser();
    const quotes = await RenderingQuoteService.listQuotes(actor);
    return NextResponse.json({ quotes, simulated: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
