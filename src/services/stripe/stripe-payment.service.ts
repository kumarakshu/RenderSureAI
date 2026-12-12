import { ensureSqliteHardened, prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import {
  assertPermission,
  requireTenantCompanyId,
  type AuthenticatedActor,
} from "@/lib/auth/rbac";
import { StripeConfigurationService, type EnvLike } from "@/services/stripe/stripe-config.service";

export interface MinimalStripeCustomerClient {
  customers: {
    create(
      params: { name?: string; email?: string; metadata?: Record<string, string> },
      options?: { idempotencyKey?: string }
    ): Promise<{ id: string }>;
  };
}

export const StripePaymentService = {
  async ensureStripeTestCustomer(
    company: { id: string; name: string; billingEmail?: string | null },
    stripeClient: MinimalStripeCustomerClient
  ) {
    await ensureSqliteHardened();
    const existing = await prisma.stripeCustomer.findUnique({
      where: { companyId: company.id },
    });

    if (
      existing &&
      existing.mode === "STRIPE_TEST" &&
      existing.stripeCustomerId.startsWith("cus_")
    ) {
      return existing;
    }

    const created = await stripeClient.customers.create(
      {
        name: company.name,
        email: company.billingEmail ?? undefined,
        metadata: { companyId: company.id, env: "test" },
      },
      { idempotencyKey: `rendersure_cust_${company.id}` }
    );

    return prisma.stripeCustomer.upsert({
      where: { companyId: company.id },
      update: {
        stripeCustomerId: created.id,
        mode: "STRIPE_TEST",
      },
      create: {
        companyId: company.id,
        stripeCustomerId: created.id,
        mode: "STRIPE_TEST",
      },
    });
  },

  async getCompanyInvoicePaymentStatus(
    actor: AuthenticatedActor,
    invoiceId: string,
    env: EnvLike = process.env
  ) {
    await ensureSqliteHardened();
    const companyId = requireTenantCompanyId(actor);
    assertPermission(actor, "BILLING_READ");

    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, companyId },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        currency: true,
        totalMinor: true,
        amountPaidMinor: true,
        slaCreditMinor: true,
        paidAt: true,
      },
    });

    if (!invoice || invoice.status === "DRAFT") {
      throw new NotFoundError("Invoice not found.");
    }

    const payments = await prisma.payment.findMany({
      where: { invoiceId: invoice.id, companyId },
      select: {
        id: true,
        mode: true,
        paymentProvider: true,
        providerSessionId: true,
        providerPaymentIntentId: true,
        providerStatus: true,
        checkoutUrl: true,
        status: true,
        amountMinor: true,
        currency: true,
        paidAt: true,
        failureReason: true,
        notes: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const capability = StripeConfigurationService.getSafeCapabilityStatus(env);
    const remainingMinor = Math.max(0, invoice.totalMinor - invoice.amountPaidMinor);

    return {
      invoice: {
        ...invoice,
        remainingMinor,
      },
      payments,
      capability,
    };
  },

  async listAdminPaymentsFiltered(
    actor: AuthenticatedActor,
    filters?: { status?: string; mode?: string }
  ) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");

    return prisma.payment.findMany({
      where: {
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.mode ? { mode: filters.mode } : {}),
      },
      include: {
        company: { select: { id: true, name: true } },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            totalMinor: true,
            amountPaidMinor: true,
            currency: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async getAdminPaymentById(actor: AuthenticatedActor, paymentId: string) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        company: { select: { id: true, name: true, defaultCurrency: true } },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            totalMinor: true,
            amountPaidMinor: true,
            currency: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundError("Payment record not found.");
    }

    const events = await prisma.stripeWebhookEvent.findMany({
      where: {
        OR: [
          { relatedPaymentId: payment.id },
          ...(payment.invoiceId ? [{ relatedInvoiceId: payment.invoiceId }] : []),
        ],
      },
      select: {
        id: true,
        eventId: true,
        eventType: true,
        mode: true,
        signatureVerified: true,
        processingStatus: true,
        errorMessage: true,
        processedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    });

    return { payment, events };
  },
};
