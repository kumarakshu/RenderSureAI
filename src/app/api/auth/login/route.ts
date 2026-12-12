import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { extractRequestMeta } from "@/lib/auth/server-auth";
import { isAdminRole } from "@/lib/auth/rbac";
import {
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/security/session-crypto";
import { AuthService } from "@/services/auth/auth.service";
import { loginSchema } from "@/validators/phase3";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const meta = await extractRequestMeta(req);

    const { rawToken, expiresAt, actor } = await AuthService.login({
      email: parsed.email,
      password: parsed.password,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const redirectTo = isAdminRole(actor.role) ? "/admin" : "/dashboard";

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
        redirectTo,
      },
      { status: 200 }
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
