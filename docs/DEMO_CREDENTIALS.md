# RenderSure AI — Local Development Demo Credentials

> **IMPORTANT**: These accounts are **local development / evaluation demo records** created by `prisma/seed.ts`. Never deploy these credentials to a public production environment.

## Seeded Demo Accounts (All 4 RBAC Roles)

| Persona / Name | Studio / Scope | Email | Password | Role |
| :--- | :--- | :--- | :--- | :--- |
| **Maya Lin** | Nebula VFX Studio (USD) | `maya@nebulavfx.demo` | `RenderSure!Studio2026` | `CUSTOMER_OWNER` |
| **Liam Vance** | Nebula VFX Studio (USD) | `liam@nebulavfx.demo` | `RenderSure!Artist2026` | `CUSTOMER_MEMBER` |
| **Henrik Lindqvist** | Krono ArchViz Agency (EUR) | `henrik@kronoarchviz.demo` | `RenderSure!Krono2026` | `CUSTOMER_OWNER` |
| **Elena Vance** | RenderSure Operations | `elena.ops@rendersure.demo` | `RenderSure!Ops2026` | `ADMIN_OPERATOR` |
| **Aria Sterling** | RenderSure Root Admin | `superadmin@rendersure.demo` | `RenderSure!Root2026` | `SUPER_ADMIN` |

## Testing Multi-Tenant Isolation
- Sign in as **Maya Lin** (`Nebula VFX Studio`) vs. **Henrik Lindqvist** (`Krono ArchViz Agency`) to verify strict `companyId` isolation across jobs, quotes, invoices, and notifications.
- Sign in as **Elena Vance** (`ADMIN_OPERATOR`) vs. **Aria Sterling** (`SUPER_ADMIN`) on `/admin/settings` to verify that only `SUPER_ADMIN` can mutate global `SystemSetting` records.
