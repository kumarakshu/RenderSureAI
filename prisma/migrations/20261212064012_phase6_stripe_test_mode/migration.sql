-- AlterTable
ALTER TABLE "StripeWebhookEvent" ADD COLUMN "relatedInvoiceId" TEXT;
ALTER TABLE "StripeWebhookEvent" ADD COLUMN "relatedPaymentId" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "quoteId" TEXT,
    "invoiceId" TEXT,
    "mode" TEXT NOT NULL DEFAULT 'OFFLINE_DEMO',
    "paymentProvider" TEXT NOT NULL DEFAULT 'OFFLINE_DEMO',
    "stripeCustomerId" TEXT,
    "providerSessionId" TEXT NOT NULL,
    "providerPaymentIntentId" TEXT,
    "providerStatus" TEXT,
    "checkoutUrl" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "paidAt" DATETIME,
    "reversedAt" DATETIME,
    "failureReason" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Payment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Payment_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "RenderingQuote" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Payment" ("amountMinor", "companyId", "createdAt", "currency", "failureReason", "id", "idempotencyKey", "invoiceId", "mode", "notes", "paidAt", "providerPaymentIntentId", "providerSessionId", "quoteId", "reversedAt", "status", "updatedAt") SELECT "amountMinor", "companyId", "createdAt", "currency", "failureReason", "id", "idempotencyKey", "invoiceId", "mode", "notes", "paidAt", "providerPaymentIntentId", "providerSessionId", "quoteId", "reversedAt", "status", "updatedAt" FROM "Payment";
DROP TABLE "Payment";
ALTER TABLE "new_Payment" RENAME TO "Payment";
CREATE UNIQUE INDEX "Payment_providerSessionId_key" ON "Payment"("providerSessionId");
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");
CREATE INDEX "Payment_companyId_status_idx" ON "Payment"("companyId", "status");
CREATE INDEX "Payment_invoiceId_idx" ON "Payment"("invoiceId");
CREATE INDEX "Payment_providerPaymentIntentId_idx" ON "Payment"("providerPaymentIntentId");
CREATE INDEX "Payment_mode_status_idx" ON "Payment"("mode", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "StripeWebhookEvent_relatedInvoiceId_idx" ON "StripeWebhookEvent"("relatedInvoiceId");
