# RenderSure AI — Phase 7 Security Assurance Report

## Security Controls Audited & Verified
1. **Authentication & Sessions**: `crypto.scrypt` with 16-byte random salt (`crypto.timingSafeEqual`), 32-byte random session tokens hashed with SHA-256 in SQLite `Session`, `HttpOnly` + `SameSite=Lax` cookies, immediate logout revocation, and login rate limiting.
2. **4-Role RBAC & Route Isolation**:
   - `CUSTOMER_OWNER`, `CUSTOMER_MEMBER`, `ADMIN_OPERATOR`, `SUPER_ADMIN`.
   - `BILLING_CHECKOUT` restricted strictly to `CUSTOMER_OWNER` (verified in automated tests & live HTTP).
   - Admin billing/SLA/compensation/audit/demo-center APIs reject customer roles (`403 Forbidden`).
3. **Strict Multi-Tenant Isolation**: Every customer query derives `companyId` from server session (`requireTenantCompanyId`) and scopes queries by `{ id, companyId }` -> cross-company invoice/payment/job/quote/usage/notification requests return `404 Not Found`.
4. **Stripe Security**:
   - Startup/config check rejects `sk_live_`, `pk_live_`, `rk_live_`, and `STRIPE_MODE=live`.
   - Raw request text passed unparsed to `stripe.webhooks.constructEvent(rawBody, signature, secret)`.
   - `event.livemode === true` rejected; `AuditLogService` redacts `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, passwords, and tokens.
   - Strict Zod `.strict()` checkout schema blocks browser-tampered `amountMinor`, `companyId`, or `currency`.
5. **No Secrets Committed**: `.env` remains local-only and ignored; `.env.example` documents safe placeholders only.
