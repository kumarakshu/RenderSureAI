import { createHash, randomBytes } from "crypto";

export const SESSION_COOKIE_NAME = "rendersure_session";
export const SESSION_TTL_DAYS = 7;
export const SESSION_RENEWAL_THRESHOLD_HOURS = 24;

export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function getSessionExpiryDate(from = new Date()): Date {
  return new Date(from.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function getSessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}
