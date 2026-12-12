import { ensureSqliteHardened, prisma } from "@/lib/db";
import { assertPermission, type AuthenticatedActor } from "@/lib/auth/rbac";

export const StripeEventService = {
  async findByStripeEventId(eventId: string) {
    await ensureSqliteHardened();
    return prisma.stripeWebhookEvent.findUnique({
      where: { eventId },
    });
  },

  async recordReceivedEvent(params: {
    eventId: string;
    eventType: string;
    mode?: "STRIPE_TEST" | "OFFLINE_DEMO";
    signatureVerified: boolean;
    safePayloadSummaryJson: string;
    relatedInvoiceId?: string | null;
    relatedPaymentId?: string | null;
  }) {
    await ensureSqliteHardened();
    return prisma.stripeWebhookEvent.upsert({
      where: { eventId: params.eventId },
      update: {},
      create: {
        eventId: params.eventId,
        eventType: params.eventType,
        mode: params.mode ?? "STRIPE_TEST",
        signatureVerified: params.signatureVerified,
        processingStatus: "RECEIVED",
        relatedInvoiceId: params.relatedInvoiceId ?? null,
        relatedPaymentId: params.relatedPaymentId ?? null,
        payloadJson: params.safePayloadSummaryJson,
      },
    });
  },

  async listSafeWebhookEvents(actor: AuthenticatedActor, limit = 50) {
    await ensureSqliteHardened();
    assertPermission(actor, "ADMIN_BILLING_OPERATIONS");
    return prisma.stripeWebhookEvent.findMany({
      select: {
        id: true,
        eventId: true,
        eventType: true,
        mode: true,
        signatureVerified: true,
        processingStatus: true,
        relatedInvoiceId: true,
        relatedPaymentId: true,
        errorMessage: true,
        processedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(100, Math.max(1, limit)),
    });
  },
};
