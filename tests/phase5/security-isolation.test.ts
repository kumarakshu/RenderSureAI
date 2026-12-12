import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import { BillingService } from "../../src/services/billing/billing.service";
import { BillingReconciliationService } from "../../src/services/billing/billing-reconciliation.service";
import { InvoiceService } from "../../src/services/invoices/invoice.service";
import { PaymentService } from "../../src/services/payments/payment.service";
import { SLAMonitoringService } from "../../src/services/sla/sla-monitoring.service";
import { CompensationService } from "../../src/services/compensation/compensation.service";
import { ForbiddenError, NotFoundError } from "../../src/lib/errors";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("Phase 5 Security & Tenant Isolation: cross-company denial and RBAC boundaries", async () => {
  clearRateLimits();

  const nebulaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.10.4",
    })
  ).actor;

  const kronoOwner = (
    await AuthService.login({
      email: "henrik@kronoarchviz.demo",
      password: "RenderSure!Krono2026",
      ipAddress: "127.0.10.5",
    })
  ).actor;

  // Fetch Krono's invoice (should exist from seed: INV-DEMO-0205)
  const kronoInvoice = await prisma.invoice.findFirstOrThrow({
    where: { companyId: kronoOwner.companyId!, status: { not: "DRAFT" } },
  });

  // 1. Nebula CANNOT read Krono's invoice by ID (IDOR prevented -> NotFoundError)
  await assert.rejects(
    () => InvoiceService.getCompanyInvoiceById(nebulaOwner, kronoInvoice.id),
    NotFoundError
  );

  // 2. Nebula invoice/payment/SLA/compensation lists only return Nebula's companyId
  const [nebulaInvoices, nebulaPayments, nebulaSlaCases, nebulaComps] = await Promise.all([
    InvoiceService.listCompanyInvoices(nebulaOwner),
    PaymentService.listCompanyPayments(nebulaOwner),
    SLAMonitoringService.listCompanyCases(nebulaOwner),
    CompensationService.listCompanyCompensations(nebulaOwner),
  ]);
  for (const inv of nebulaInvoices) assert.equal(inv.companyId, nebulaOwner.companyId);
  for (const p of nebulaPayments) assert.equal(p.companyId, nebulaOwner.companyId);
  for (const s of nebulaSlaCases) assert.equal(s.companyId, nebulaOwner.companyId);
  for (const c of nebulaComps) assert.equal(c.companyId, nebulaOwner.companyId);

  // 3. Customers cannot access admin billing summary, reconcile usage, issue/void/settle invoices, or approve compensation
  await assert.rejects(
    () => BillingService.getAdminBillingSummary(nebulaOwner),
    ForbiddenError
  );
  await assert.rejects(
    () => BillingReconciliationService.reconcileCompanyUsage(nebulaOwner, nebulaOwner.companyId!),
    ForbiddenError
  );
  await assert.rejects(
    () => InvoiceService.listAdminInvoices(nebulaOwner),
    ForbiddenError
  );
  await assert.rejects(
    () => InvoiceService.issueInvoice(nebulaOwner, kronoInvoice.id),
    ForbiddenError
  );
  await assert.rejects(
    () =>
      PaymentService.recordDemoSettlement(nebulaOwner, kronoInvoice.id, {
        amountMinor: 100,
        currency: "USD",
      }),
    ForbiddenError
  );
  await assert.rejects(
    () => CompensationService.listAdminCompensations(nebulaOwner),
    ForbiddenError
  );
  await assert.rejects(
    () => CompensationService.approveCompensation(nebulaOwner, "any_comp_id"),
    ForbiddenError
  );
});
