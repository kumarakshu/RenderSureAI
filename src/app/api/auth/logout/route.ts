import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { extractRequestMeta, getRawSessionToken } from "@/lib/auth/server-auth";
import { SESSION_COOKIE_NAME } from "@/lib/security/session-crypto";
import { AuthService } from "@/services/auth/auth.service";

export async function POST(req: NextRequest) {
  try {
    const rawToken = await getRawSessionToken();
    const meta = await extractRequestMeta(req);
    if (rawToken) {
      await AuthService.logout(rawToken, meta.ipAddress);
    }

    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
    });
    return response;
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
