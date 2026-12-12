# RenderSure AI — Authentication & Session Architecture Guide

## 1. Password Security (`src/lib/security/password.ts`)
- **Algorithm**: Built-in Node.js `crypto.scrypt` (`N=16384`, `r=8`, `p=1`, `64`-byte derived key).
- **Salt**: `16`-byte random salt per password via `crypto.randomBytes(16)`.
- **Verification**: `crypto.timingSafeEqual` compares derived buffer against stored hash buffer; malformed strings safely return `false`.
- **Complexity Policy**: Minimum 10 characters, at least 1 uppercase letter, 1 lowercase letter, and 1 numeric digit.

---

## 2. Session Management (`src/lib/security/session-crypto.ts`)
- **Opaque Token**: `32`-byte cryptographically random hex string sent exclusively in an `HttpOnly`, `SameSite=Lax`, `Path=/` cookie (`rendersure_session`; `Secure` in production).
- **Database Storage**: Only `SHA-256(rawToken)` is stored in `Session.tokenHash` — raw tokens are never stored in the database and never exposed to browser `localStorage` or `document.cookie`.
- **Expiration & Sliding Renewal**: Sessions expire after 7 days (`SESSION_TTL_DAYS = 7`). Validated sessions within 24 hours of expiry renew automatically.
- **Revocation**: `POST /api/auth/logout` and `POST /api/users/sessions/[id]/revoke` set `Session.revokedAt = now()`.

---

## 3. Registration & Login Safeguards
- **Public Registration (`/api/auth/register`)**:
  - Validates payload with Zod (`registerSchema`), normalizes email lowercase, enforces password strength.
  - Executes inside `prisma.$transaction()`: creates `Company`, `User (CUSTOMER_OWNER)`, `StripeCustomer (OFFLINE_DEMO)`, `Session`, welcome `Notification`, and `AuditLog` entries.
  - Public registration **never** accepts client-supplied `role` or `companyId` fields.
- **Login (`/api/auth/login`)**:
  - Sliding-window rate limiting (`checkRateLimit`) protects against brute-force attempts (`429 Too Many Requests` with `Retry-After`).
  - Returns generic `"Invalid email or password."` error for unknown emails or wrong passwords to prevent account enumeration.
  - Blocks disabled user accounts or `SUSPENDED` companies.
