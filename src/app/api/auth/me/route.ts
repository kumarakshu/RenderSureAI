import { NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";

export async function GET() {
  try {
    const actor = await requireAuthenticatedUser();
    return NextResponse.json({
      user: {
        id: actor.userId,
        email: actor.email,
        fullName: actor.fullName,
        role: actor.role,
        companyId: actor.companyId,
        companyName: actor.companyName,
        companyCurrency: actor.companyCurrency,
        sessionExpiresAt: actor.sessionExpiresAt,
      },
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
