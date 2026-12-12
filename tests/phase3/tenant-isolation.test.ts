import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { AuthService } from "../../src/services/auth/auth.service";
import { CompanyService } from "../../src/services/companies/company.service";
import { NotificationService } from "../../src/services/notifications/notification.service";
import { assertCompanyAccess } from "../../src/lib/auth/rbac";
import { clearRateLimits } from "../../src/lib/security/rate-limit";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("Tenant isolation: Company A cannot access or mutate Company B records", async () => {
  clearRateLimits();

  const nebulaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.0.31",
    })
  ).actor;

  const kronoOwner = (
    await AuthService.login({
      email: "henrik@kronoarchviz.demo",
      password: "RenderSure!Krono2026",
      ipAddress: "127.0.0.32",
    })
  ).actor;

  assert.notEqual(nebulaOwner.companyId, kronoOwner.companyId);

  // 1. Direct company access check fails across companies
  assert.throws(() => assertCompanyAccess(nebulaOwner, kronoOwner.companyId!));

  // 2. Jobs scoping: Nebula only sees Nebula jobs, cannot fetch Krono job by ID
  const nebulaJobs = await CompanyService.listCompanyJobs(nebulaOwner);
  assert.ok(nebulaJobs.every((j) => j.companyId === nebulaOwner.companyId));
  await assert.rejects(
    () => CompanyService.getCompanyJobById(nebulaOwner, "job_krono_0415"),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 404
  );

  // 3. Quotes scoping
  const nebulaQuotes = await CompanyService.listCompanyQuotes(nebulaOwner);
  assert.ok(nebulaQuotes.every((q) => q.companyId === nebulaOwner.companyId));
  assert.equal(
    nebulaQuotes.some((q) => q.id === "qt_krono_3011"),
    false
  );

  // 4. Invoices scoping: Nebula cannot fetch Krono invoice
  const nebulaInvoices = await CompanyService.listCompanyInvoices(nebulaOwner);
  assert.ok(nebulaInvoices.every((i) => i.companyId === nebulaOwner.companyId));
  await assert.rejects(
    () => CompanyService.getCompanyInvoiceById(nebulaOwner, "inv_krono_0205"),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 404
  );

  // 5. Usage & Assets scoping
  const kronoUsage = await CompanyService.listCompanyUsage(kronoOwner);
  assert.ok(kronoUsage.every((u) => u.companyId === kronoOwner.companyId));
  const kronoAssets = await CompanyService.listCompanyAssets(kronoOwner);
  assert.ok(kronoAssets.every((a) => a.companyId === kronoOwner.companyId));

  // 6. Notifications scoping & cross-company update attempt blocked
  const nebulaNotifs = await NotificationService.listForUser(nebulaOwner);
  assert.ok(nebulaNotifs.every((n) => n.companyId === nebulaOwner.companyId));
  await assert.rejects(
    () => NotificationService.markAsRead(nebulaOwner, "notif_krono_1"),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 404
  );
});
