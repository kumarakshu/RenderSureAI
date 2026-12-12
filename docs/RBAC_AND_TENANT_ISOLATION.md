# RenderSure AI — RBAC & Tenant Isolation Specification

## 1. Four-Role Matrix (`src/lib/auth/rbac.ts`)

| Role | Scope | Allowed Capabilities |
| :--- | :--- | :--- |
| **`CUSTOMER_OWNER`** | Own `companyId` | Full studio workspace access: jobs, quotes, invoices, notifications, profile, and modifying `Company` settings. |
| **`CUSTOMER_MEMBER`** | Own `companyId` | Read/submit jobs, quotes, invoices, notifications, profile; read-only on `Company` settings. |
| **`ADMIN_OPERATOR`** | Platform-wide | Access `/admin/*` console, read `SystemSetting` & `AuditLog`; cannot mutate `SUPER_ADMIN` global settings. |
| **`SUPER_ADMIN`** | Platform-wide | Full `ADMIN_OPERATOR` capabilities plus mutating `SystemSetting` and governance rules. |

---

## 2. Reusable Server Authorization Helpers (`src/lib/auth/server-auth.ts`)
- `requireAuthenticatedUser()`: Validates `HttpOnly` cookie session and returns `AuthenticatedActor` (`401` if missing/expired/revoked).
- `requireRole(roles)`: Asserts actor belongs to `roles` (`403` otherwise).
- `requireCompanyAccess(targetCompanyId)`: Rejects cross-company access for customer roles (`403`).
- `requireAdminAccess()`: Restricts route to `ADMIN_OPERATOR` or `SUPER_ADMIN` (`403`).
- `requirePermission(permission)`: Fine-grained permission guard (`COMPANY_SETTINGS_WRITE`, `ADMIN_SETTINGS_WRITE`, etc.).
- `requireCustomerPageSession()` & `requireAdminPageSession()`: Server Component guards redirecting unauthenticated browsers to `/login` and non-admins away from `/admin`.

---

## 3. Tenant Isolation Rules (Zero IDOR)
1. **Never Trust Client `companyId`**: `companyId` is always derived from `actor.companyId` resolved from the verified `Session` record in SQLite.
2. **Mandatory `where: { companyId }` Scoping**: All `CompanyService` and `NotificationService` queries include `companyId: actor.companyId` (and `userId: actor.userId` for personal notifications).
3. **Safe `404` on Foreign IDs**: Requesting another company's job, invoice, or notification returns `404 Not Found` rather than leaking existence.
