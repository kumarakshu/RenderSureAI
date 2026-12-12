import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { AuthError } from "@/lib/errors";
import {
  assertAdminAccess,
  assertCompanyAccess,
  assertPermission,
  assertRole,
  isAdminRole,
  type AuthenticatedActor,
  type Permission,
  type UserRole,
} from "@/lib/auth/rbac";
import { SESSION_COOKIE_NAME } from "@/lib/security/session-crypto";
import { AuthService } from "@/services/auth/auth.service";

export async function getRawSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function getOptionalSessionUser(): Promise<AuthenticatedActor | null> {
  const rawToken = await getRawSessionToken();
  if (!rawToken) return null;
  return AuthService.validateSession(rawToken);
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedActor> {
  const actor = await getOptionalSessionUser();
  if (!actor) {
    throw new AuthError("Authentication required.");
  }
  return actor;
}

export async function requireRole(
  allowedRoles: readonly UserRole[]
): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedUser();
  assertRole(actor, allowedRoles);
  return actor;
}

export async function requireCompanyAccess(
  targetCompanyId: string
): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedUser();
  assertCompanyAccess(actor, targetCompanyId);
  return actor;
}

export async function requireAdminAccess(): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedUser();
  assertAdminAccess(actor);
  return actor;
}

export async function requirePermission(
  permission: Permission
): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedUser();
  assertPermission(actor, permission);
  return actor;
}

/**
 * Server Component page guard for customer portal (/dashboard/*).
 */
export async function requireCustomerPageSession(
  returnPath = "/dashboard"
): Promise<AuthenticatedActor> {
  const actor = await getOptionalSessionUser();
  if (!actor) {
    redirect(`/login?next=${encodeURIComponent(returnPath)}`);
  }
  return actor;
}

/**
 * Server Component page guard for admin console (/admin/*).
 */
export async function requireAdminPageSession(
  returnPath = "/admin"
): Promise<AuthenticatedActor> {
  const actor = await getOptionalSessionUser();
  if (!actor) {
    redirect(`/login?next=${encodeURIComponent(returnPath)}`);
  }
  if (!isAdminRole(actor.role)) {
    redirect("/dashboard");
  }
  return actor;
}

export async function extractRequestMeta(req?: NextRequest) {
  if (req) {
    return {
      ipAddress:
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        req.headers.get("x-real-ip") ??
        "127.0.0.1",
      userAgent: req.headers.get("user-agent")?.slice(0, 200) ?? null,
    };
  }
  const h = await headers();
  return {
    ipAddress:
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      h.get("x-real-ip") ??
      "127.0.0.1",
    userAgent: h.get("user-agent")?.slice(0, 200) ?? null,
  };
}
