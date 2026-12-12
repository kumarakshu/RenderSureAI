import { ensureSqliteHardened, prisma } from "@/lib/db";
import { AuthError, ConflictError, RateLimitError } from "@/lib/errors";
import {
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/security/password";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  generateSessionToken,
  getSessionExpiryDate,
  hashSessionToken,
  SESSION_RENEWAL_THRESHOLD_HOURS,
} from "@/lib/security/session-crypto";
import {
  isValidUserRole,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { AuditLogService } from "@/services/audit/audit-log.service";

export interface RegisterInput {
  fullName: string;
  email: string;
  companyName: string;
  studioType?: "VFX" | "ANIMATION" | "ARCHVIZ" | "CREATIVE" | "ENTERPRISE";
  defaultCurrency?: "USD" | "EUR" | "GBP";
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface LoginInput {
  email: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

function slugifyCompany(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "studio"}-${suffix}`;
}

export const AuthService = {
  async register(input: RegisterInput) {
    await ensureSqliteHardened();

    const rateKey = `register:${input.ipAddress ?? "local"}`;
    const rate = checkRateLimit(rateKey, 10, 10 * 60 * 1000);
    if (!rate.allowed) {
      throw new RateLimitError(rate.retryAfterSeconds);
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const strength = validatePasswordStrength(input.password);
    if (!strength.valid) {
      throw new AuthError(strength.reason ?? "Password does not meet security requirements.");
    }

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError("An account with this email already exists.");
    }

    const passwordHash = await hashPassword(input.password);
    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = getSessionExpiryDate();
    const slug = slugifyCompany(input.companyName);

    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: input.companyName.trim(),
          slug,
          studioType: input.studioType ?? "VFX",
          billingEmail: normalizedEmail,
          defaultCurrency: input.defaultCurrency ?? "USD",
          countryCode: "US",
          status: "ACTIVE",
        },
      });

      // Public registration NEVER assigns admin or operator privileges
      const user = await tx.user.create({
        data: {
          companyId: company.id,
          email: normalizedEmail,
          passwordHash,
          fullName: input.fullName.trim(),
          role: "CUSTOMER_OWNER",
          isActive: true,
          lastLoginAt: new Date(),
        },
      });

      await tx.stripeCustomer.create({
        data: {
          companyId: company.id,
          stripeCustomerId: `demo_cus_${company.id.slice(-10)}`,
          mode: "OFFLINE_DEMO",
        },
      });

      const session = await tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          expiresAt,
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          companyId: company.id,
          category: "SYSTEM",
          severity: "SUCCESS",
          title: `Welcome to RenderSure AI, ${user.fullName}`,
          message: `Workspace ${company.name} is active. Submit your first scene to test the Deadline Guarantee Engine.`,
          actionUrl: "/dashboard/jobs/new",
        },
      });

      await AuditLogService.record(
        {
          actorUserId: user.id,
          companyId: company.id,
          action: "COMPANY_REGISTERED",
          entityType: "Company",
          entityId: company.id,
          metadata: { studioType: company.studioType, currency: company.defaultCurrency },
          ipAddress: input.ipAddress,
        },
        tx
      );

      await AuditLogService.record(
        {
          actorUserId: user.id,
          companyId: company.id,
          action: "USER_REGISTERED",
          entityType: "User",
          entityId: user.id,
          metadata: { role: user.role },
          ipAddress: input.ipAddress,
        },
        tx
      );

      return { company, user, session };
    });

    return {
      rawToken,
      expiresAt,
      actor: {
        sessionId: result.session.id,
        userId: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        role: "CUSTOMER_OWNER" as const,
        companyId: result.company.id,
        companyName: result.company.name,
        companyCurrency: result.company.defaultCurrency,
        sessionExpiresAt: result.session.expiresAt,
      } satisfies AuthenticatedActor,
    };
  },

  async login(input: LoginInput) {
    await ensureSqliteHardened();

    const normalizedEmail = input.email.trim().toLowerCase();
    const rateKey = `login:${input.ipAddress ?? "local"}:${normalizedEmail}`;
    const rate = checkRateLimit(rateKey, 8, 5 * 60 * 1000);
    if (!rate.allowed) {
      throw new RateLimitError(rate.retryAfterSeconds);
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { company: true },
    });

    // Constant generic error prevents account enumeration
    if (!user) {
      await AuditLogService.record({
        action: "LOGIN_FAILED",
        entityType: "Auth",
        entityId: normalizedEmail,
        metadata: { reason: "INVALID_CREDENTIALS" },
        ipAddress: input.ipAddress,
      });
      throw new AuthError("Invalid email or password.");
    }

    const validPassword = await verifyPassword(input.password, user.passwordHash);
    if (!validPassword) {
      await AuditLogService.record({
        actorUserId: user.id,
        companyId: user.companyId,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        metadata: { reason: "INVALID_CREDENTIALS" },
        ipAddress: input.ipAddress,
      });
      throw new AuthError("Invalid email or password.");
    }

    if (!user.isActive || (user.company && user.company.status !== "ACTIVE")) {
      await AuditLogService.record({
        actorUserId: user.id,
        companyId: user.companyId,
        action: "LOGIN_BLOCKED_INACTIVE",
        entityType: "User",
        entityId: user.id,
        metadata: { isActive: user.isActive, companyStatus: user.company?.status },
        ipAddress: input.ipAddress,
      });
      throw new AuthError("This account or workspace is currently disabled.");
    }

    if (!isValidUserRole(user.role)) {
      throw new AuthError("Account role configuration is invalid.");
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = getSessionExpiryDate();

    const session = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      const createdSession = await tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          expiresAt,
        },
      });

      await AuditLogService.record(
        {
          actorUserId: user.id,
          companyId: user.companyId,
          action: "LOGIN_SUCCEEDED",
          entityType: "Session",
          entityId: createdSession.id,
          metadata: { role: user.role },
          ipAddress: input.ipAddress,
        },
        tx
      );

      return createdSession;
    });

    return {
      rawToken,
      expiresAt,
      actor: {
        sessionId: session.id,
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        companyId: user.companyId,
        companyName: user.company?.name ?? null,
        companyCurrency: user.company?.defaultCurrency ?? "USD",
        sessionExpiresAt: session.expiresAt,
      } satisfies AuthenticatedActor,
    };
  },

  async validateSession(rawToken: string): Promise<AuthenticatedActor | null> {
    if (!rawToken || typeof rawToken !== "string") return null;
    await ensureSqliteHardened();

    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: { company: true },
        },
      },
    });

    if (!session) return null;
    if (session.revokedAt !== null) return null;
    const now = new Date();
    if (session.expiresAt <= now) return null;
    if (!session.user.isActive) return null;
    if (session.user.company && session.user.company.status !== "ACTIVE") return null;
    if (!isValidUserRole(session.user.role)) return null;

    // Sliding renewal when session is within 24h of expiration
    let currentExpiresAt = session.expiresAt;
    const hoursLeft = (session.expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (hoursLeft < SESSION_RENEWAL_THRESHOLD_HOURS) {
      currentExpiresAt = getSessionExpiryDate(now);
      await prisma.session.update({
        where: { id: session.id },
        data: { expiresAt: currentExpiresAt },
      });
    }

    return {
      sessionId: session.id,
      userId: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      role: session.user.role,
      companyId: session.user.companyId,
      companyName: session.user.company?.name ?? null,
      companyCurrency: session.user.company?.defaultCurrency ?? "USD",
      sessionExpiresAt: currentExpiresAt,
    };
  },

  async logout(rawToken: string, ipAddress?: string | null): Promise<void> {
    if (!rawToken) return;
    await ensureSqliteHardened();
    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, companyId: true } } },
    });
    if (!session || session.revokedAt) return;

    await prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });

      await AuditLogService.record(
        {
          actorUserId: session.user.id,
          companyId: session.user.companyId,
          action: "LOGOUT",
          entityType: "Session",
          entityId: session.id,
          ipAddress,
        },
        tx
      );
    });
  },

  async revokeSession(actor: AuthenticatedActor, sessionId: string): Promise<void> {
    await ensureSqliteHardened();
    const target = await prisma.session.findFirst({
      where: { id: sessionId, userId: actor.userId, revokedAt: null },
    });
    if (!target) {
      throw new AuthError("Active session not found.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.session.update({
        where: { id: target.id },
        data: { revokedAt: new Date() },
      });
      await AuditLogService.record(
        {
          actorUserId: actor.userId,
          companyId: actor.companyId,
          action: "SESSION_REVOKED",
          entityType: "Session",
          entityId: target.id,
        },
        tx
      );
    });
  },
};
