import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { StripeWebhookService } from "@/services/stripe/stripe-webhook.service";

export async function POST(req: NextRequest) {
  try {
    // CRITICAL: read raw text body before any parsing for Stripe HMAC signature verification
    const rawBody = await req.text();
    const signature = req.headers.get("stripe-signature");
    const result = await StripeWebhookService.processRawWebhook(rawBody, signature);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
