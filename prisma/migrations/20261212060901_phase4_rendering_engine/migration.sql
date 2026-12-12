-- AlterTable
ALTER TABLE "RenderingJob" ADD COLUMN "assignedClusterCode" TEXT;
ALTER TABLE "RenderingJob" ADD COLUMN "failureReason" TEXT;
ALTER TABLE "RenderingJob" ADD COLUMN "queuePosition" INTEGER;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RenderingUsage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "gpuResourceId" TEXT NOT NULL,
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
    CONSTRAINT "RenderingUsage_gpuResourceId_fkey" FOREIGN KEY ("gpuResourceId") REFERENCES "GPUResource" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_RenderingUsage" ("billableMinutes", "companyId", "computedCostMinor", "currency", "framesRendered", "gpuMinutesConsumed", "gpuResourceId", "id", "jobId", "recordedAt", "unitRateMinor") SELECT "billableMinutes", "companyId", "computedCostMinor", "currency", "framesRendered", "gpuMinutesConsumed", "gpuResourceId", "id", "jobId", "recordedAt", "unitRateMinor" FROM "RenderingUsage";
DROP TABLE "RenderingUsage";
ALTER TABLE "new_RenderingUsage" RENAME TO "RenderingUsage";
CREATE UNIQUE INDEX "RenderingUsage_idempotencyKey_key" ON "RenderingUsage"("idempotencyKey");
CREATE INDEX "RenderingUsage_companyId_recordedAt_idx" ON "RenderingUsage"("companyId", "recordedAt");
CREATE INDEX "RenderingUsage_jobId_idx" ON "RenderingUsage"("jobId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
