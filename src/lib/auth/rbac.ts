import { ForbiddenError } from "@/lib/errors";

export const USER_ROLES = [
  "CUSTOMER_OWNER",
  "CUSTOMER_MEMBER",
  "ADMIN_OPERATOR",
  "SUPER_ADMIN",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export type Permission =
  | "JOBS_READ"
  | "JOBS_WRITE"
  | "QUOTES_READ"
  | "INVOICES_READ"
  | "BILLING_READ"
  | "BILLING_CHECKOUT"
  | "NOTIFICATIONS_READ"
  | "PROFILE_UPDATE"
  | "COMPANY_SETTINGS_READ"
  | "COMPANY_SETTINGS_WRITE"
  | "ADMIN_VIEW"
  | "ADMIN_BILLING_OPERATIONS"
  | "SLA_REVIEW"
  | "COMPENSATION_APPROVE"
  | "ADMIN_SETTINGS_READ"
  | "ADMIN_SETTINGS_WRITE";

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  CUSTOMER_OWNER: [
    "JOBS_READ",
    "JOBS_WRITE",
    "QUOTES_READ",
    "INVOICES_READ",
    "BILLING_READ",
    "BILLING_CHECKOUT",
    "NOTIFICATIONS_READ",
    "PROFILE_UPDATE",
    "COMPANY_SETTINGS_READ",
    "COMPANY_SETTINGS_WRITE",
  ],
  CUSTOMER_MEMBER: [
    "JOBS_READ",
    "JOBS_WRITE",
    "QUOTES_READ",
    "INVOICES_READ",
    "BILLING_READ",
    "NOTIFICATIONS_READ",
    "PROFILE_UPDATE",
    "COMPANY_SETTINGS_READ",
  ],
  ADMIN_OPERATOR: [
    "JOBS_READ",
    "QUOTES_READ",
    "INVOICES_READ",
    "BILLING_READ",
    "NOTIFICATIONS_READ",
    "PROFILE_UPDATE",
    "ADMIN_VIEW",
    "ADMIN_BILLING_OPERATIONS",
    "SLA_REVIEW",
    "COMPENSATION_APPROVE",
    "ADMIN_SETTINGS_READ",
  ],
  SUPER_ADMIN: [
    "JOBS_READ",
    "JOBS_WRITE",
    "QUOTES_READ",
    "INVOICES_READ",
    "BILLING_READ",
    "NOTIFICATIONS_READ",
    "PROFILE_UPDATE",
    "COMPANY_SETTINGS_READ",
    "COMPANY_SETTINGS_WRITE",
    "ADMIN_VIEW",
    "ADMIN_BILLING_OPERATIONS",
    "SLA_REVIEW",
    "COMPENSATION_APPROVE",
    "ADMIN_SETTINGS_READ",
    "ADMIN_SETTINGS_WRITE",
  ],
};

export interface AuthenticatedActor {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  companyId: string | null;
  companyName: string | null;
  companyCurrency: string;
  sessionExpiresAt: Date;
}

export function isValidUserRole(role: string): role is UserRole {
  return (USER_ROLES as readonly string[]).includes(role);
}

export function isAdminRole(role: UserRole): boolean {
  return role === "ADMIN_OPERATOR" || role === "SUPER_ADMIN";
}

export function isCustomerRole(role: UserRole): boolean {
  return role === "CUSTOMER_OWNER" || role === "CUSTOMER_MEMBER";
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function assertRole(actor: AuthenticatedActor, allowedRoles: readonly UserRole[]): void {
  if (!allowedRoles.includes(actor.role)) {
    throw new ForbiddenError("Your role does not permit this operation.");
  }
}

export function assertAdminAccess(actor: AuthenticatedActor): void {
  if (!isAdminRole(actor.role)) {
    throw new ForbiddenError("Administrator privileges required.");
  }
}

export function assertPermission(actor: AuthenticatedActor, permission: Permission): void {
  if (!hasPermission(actor.role, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}.`);
  }
}

export function assertCompanyAccess(
  actor: AuthenticatedActor,
  targetCompanyId: string
): string {
  if (isAdminRole(actor.role)) {
    return targetCompanyId;
  }
  if (!actor.companyId) {
    throw new ForbiddenError("No studio company is associated with this account.");
  }
  if (actor.companyId !== targetCompanyId) {
    throw new ForbiddenError("Cross-company resource access is prohibited.");
  }
  return actor.companyId;
}

export function requireTenantCompanyId(actor: AuthenticatedActor): string {
  if (!actor.companyId) {
    throw new ForbiddenError("No studio company is associated with this account.");
  }
  return actor.companyId;
}
