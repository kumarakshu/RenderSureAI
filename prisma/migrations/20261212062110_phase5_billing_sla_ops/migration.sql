-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "notes" TEXT;
ALTER TABLE "Payment" ADD COLUMN "reversedAt" DATETIME;

-- AlterTable
ALTER TABLE "SLACase" ADD COLUMN "breachEvidenceJson" TEXT;
ALTER TABLE "SLACase" ADD COLUMN "evaluatedAt" DATETIME;
ALTER TABLE "SLACase" ADD COLUMN "resolvedAt" DATETIME;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Compensation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slaCaseId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "compensationType" TEXT NOT NULL,
    "creditPctApplied" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" DATETIME,
    "approvedById" TEXT,
    "issuedAt" DATETIME,
    "appliedAt" DATETIME,
    "rejectionReason" TEXT,
    "notes" TEXT,
    "isDemoCredit" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Compensation_slaCaseId_fkey" FOREIGN KEY ("slaCaseId") REFERENCES "SLACase" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Compensation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Compensation_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Compensation" ("amountMinor", "approvedById", "companyId", "compensationType", "createdAt", "creditPctApplied", "currency", "id", "invoiceId", "issuedAt", "notes", "slaCaseId", "status", "updatedAt") SELECT "amountMinor", "approvedById", "companyId", "compensationType", "createdAt", "creditPctApplied", "currency", "id", "invoiceId", "issuedAt", "notes", "slaCaseId", "status", "updatedAt" FROM "Compensation";
DROP TABLE "Compensation";
ALTER TABLE "new_Compensation" RENAME TO "Compensation";
CREATE UNIQUE INDEX "Compensation_slaCaseId_key" ON "Compensation"("slaCaseId");
CREATE INDEX "Compensation_companyId_status_idx" ON "Compensation"("companyId", "status");
CREATE TABLE "new_Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "jobId" TEXT,
    "invoiceNumber" TEXT NOT NULL,
    "stripeInvoiceId" TEXT,
    "status" TEXT NOT NULL,
    "quotedMinor" INTEGER NOT NULL,
    "actualUsageMinor" INTEGER NOT NULL,
    "subtotalMinor" INTEGER NOT NULL DEFAULT 0,
    "taxMinor" INTEGER NOT NULL DEFAULT 0,
    "adjustmentMinor" INTEGER NOT NULL DEFAULT 0,
    "slaCreditMinor" INTEGER NOT NULL DEFAULT 0,
    "amountPaidMinor" INTEGER NOT NULL DEFAULT 0,
    "totalMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "billingPeriodStart" DATETIME,
    "billingPeriodEnd" DATETIME,
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" DATETIME,
    "paidAt" DATETIME,
    "voidedAt" DATETIME,
    "voidReason" TEXT,
    "reconciledAt" DATETIME,
    "isDemo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Invoice_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Invoice_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Invoice" ("actualUsageMinor", "adjustmentMinor", "companyId", "createdAt", "currency", "id", "invoiceNumber", "issuedAt", "jobId", "paidAt", "quotedMinor", "slaCreditMinor", "status", "stripeInvoiceId", "totalMinor", "updatedAt") SELECT "actualUsageMinor", "adjustmentMinor", "companyId", "createdAt", "currency", "id", "invoiceNumber", "issuedAt", "jobId", "paidAt", "quotedMinor", "slaCreditMinor", "status", "stripeInvoiceId", "totalMinor", "updatedAt" FROM "Invoice";
DROP TABLE "Invoice";
ALTER TABLE "new_Invoice" RENAME TO "Invoice";
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");
CREATE UNIQUE INDEX "Invoice_stripeInvoiceId_key" ON "Invoice"("stripeInvoiceId");
CREATE INDEX "Invoice_companyId_status_idx" ON "Invoice"("companyId", "status");
CREATE TABLE "new_RenderingUsage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "gpuResourceId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "idempotencyKey" TEXT,
    "usageType" TEXT NOT NULL DEFAULT 'RENDER_EXECUTION',
    "framesRendered" INTEGER NOT NULL,
    "gpuMinutesConsumed" REAL NOT NULL,
    "billableMinutes" INTEGER NOT NULL,
    "unitRateMinor" INTEGER NOT NULL,
    "computedCostMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "recordedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RenderingUsage_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RenderingUsage_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RenderingUsage_gpuResourceId_fkey" FOREIGN KEY ("gpuResourceId") REFERENCES "GPUResource" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RenderingUsage_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_RenderingUsage" ("billableMinutes", "companyId", "computedCostMinor", "currency", "framesRendered", "gpuMinutesConsumed", "gpuResourceId", "id", "idempotencyKey", "jobId", "recordedAt", "unitRateMinor", "usageType") SELECT "billableMinutes", "companyId", "computedCostMinor", "currency", "framesRendered", "gpuMinutesConsumed", "gpuResourceId", "id", "idempotencyKey", "jobId", "recordedAt", "unitRateMinor", "usageType" FROM "RenderingUsage";
DROP TABLE "RenderingUsage";
ALTER TABLE "new_RenderingUsage" RENAME TO "RenderingUsage";
CREATE UNIQUE INDEX "RenderingUsage_idempotencyKey_key" ON "RenderingUsage"("idempotencyKey");
CREATE INDEX "RenderingUsage_companyId_recordedAt_idx" ON "RenderingUsage"("companyId", "recordedAt");
CREATE INDEX "RenderingUsage_jobId_idx" ON "RenderingUsage"("jobId");
CREATE INDEX "RenderingUsage_invoiceId_idx" ON "RenderingUsage"("invoiceId");
CREATE INDEX "RenderingUsage_companyId_invoiceId_idx" ON "RenderingUsage"("companyId", "invoiceId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Payment_invoiceId_idx" ON "Payment"("invoiceId");
