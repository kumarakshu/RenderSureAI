import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { extractRequestMeta } from "@/lib/auth/server-auth";
import {
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/security/session-crypto";
import { AuthService } from "@/services/auth/auth.service";
import { registerSchema } from "@/validators/phase3";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.parse(body);
    const meta = await extractRequestMeta(req);

    const { rawToken, expiresAt, actor } = await AuthService.register({
      fullName: parsed.fullName,
      email: parsed.email,
      companyName: parsed.companyName,
      studioType: parsed.studioType,
      defaultCurrency: parsed.defaultCurrency,
      password: parsed.password,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const response = NextResponse.json(
      {
        user: {
          id: actor.userId,
          email: actor.email,
          fullName: actor.fullName,
          role: actor.role,
          companyId: actor.companyId,
          companyName: actor.companyName,
          companyCurrency: actor.companyCurrency,
        },
        redirectTo: "/dashboard",
      },
      { status: 201 }
    );

    response.cookies.set(
      SESSION_COOKIE_NAME,
      rawToken,
      getSessionCookieOptions(expiresAt)
    );
    return response;
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
