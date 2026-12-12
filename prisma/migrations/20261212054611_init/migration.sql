-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "studioType" TEXT NOT NULL DEFAULT 'VFX',
    "billingEmail" TEXT NOT NULL,
    "defaultCurrency" TEXT NOT NULL DEFAULT 'USD',
    "countryCode" TEXT NOT NULL DEFAULT 'US',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'CUSTOMER_OWNER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RenderingJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "jobCode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "engine" TEXT NOT NULL,
    "resolutionWidth" INTEGER NOT NULL,
    "resolutionHeight" INTEGER NOT NULL,
    "totalFrames" INTEGER NOT NULL,
    "completedFrames" INTEGER NOT NULL DEFAULT 0,
    "samplesPerFrame" INTEGER NOT NULL,
    "complexityScore" REAL NOT NULL DEFAULT 1.0,
    "lane" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "requestedDeadlineAt" DATETIME NOT NULL,
    "promisedDeliveryAt" DATETIME,
    "estimatedGpuMinutes" INTEGER NOT NULL,
    "actualGpuMinutes" INTEGER NOT NULL DEFAULT 0,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 2,
    "version" INTEGER NOT NULL DEFAULT 1,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RenderingJob_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RenderingJob_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RenderingAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storedPath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "checksumSha256" TEXT NOT NULL,
    "assetType" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RenderingAsset_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RenderingAsset_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RenderingQuote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "quoteCode" TEXT NOT NULL,
    "lane" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "isFeasible" BOOLEAN NOT NULL,
    "rejectionReason" TEXT,
    "suggestedAlternativeAt" DATETIME,
    "estimatedGpuMinutes" INTEGER NOT NULL,
    "estimatedQueueWaitMinutes" INTEGER NOT NULL,
    "estimatedRenderMinutes" INTEGER NOT NULL,
    "projectedDeliveryAt" DATETIME,
    "utilizationAtQuotePct" REAL NOT NULL,
    "subtotalMinor" INTEGER NOT NULL,
    "marginMinor" INTEGER NOT NULL,
    "totalMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "pricingFormulaVersion" TEXT NOT NULL DEFAULT 'v1.0',
    "expiresAt" DATETIME NOT NULL,
    "acceptedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RenderingQuote_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RenderingQuote_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteLineItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "quoteId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "unit" TEXT NOT NULL,
    "unitPriceMinor" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    CONSTRAINT "QuoteLineItem_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "RenderingQuote" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GPUCluster" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "gpuModel" TEXT NOT NULL,
    "vramGbPerNode" INTEGER NOT NULL,
    "totalNodes" INTEGER NOT NULL,
    "speedMultiplier" REAL NOT NULL DEFAULT 1.0,
    "supportedLanes" TEXT NOT NULL,
    "healthStatus" TEXT NOT NULL DEFAULT 'HEALTHY',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "GPUResource" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clusterId" TEXT NOT NULL,
    "nodeCode" TEXT NOT NULL,
    "vramGb" INTEGER NOT NULL,
    "computeUnits" INTEGER NOT NULL DEFAULT 100,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "currentJobId" TEXT,
    "simulatedTempC" INTEGER NOT NULL DEFAULT 42,
    "simulatedLoadPct" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GPUResource_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "GPUCluster" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GPUCapacitySnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clusterId" TEXT NOT NULL,
    "totalNodes" INTEGER NOT NULL,
    "availableNodes" INTEGER NOT NULL,
    "activeNodes" INTEGER NOT NULL,
    "reservedNodes" INTEGER NOT NULL,
    "offlineNodes" INTEGER NOT NULL,
    "utilizationPct" REAL NOT NULL,
    "queueDepthJobs" INTEGER NOT NULL,
    "capturedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GPUCapacitySnapshot_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "GPUCluster" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CapacityReservation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "gpuResourceId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "windowStartAt" DATETIME NOT NULL,
    "windowEndAt" DATETIME NOT NULL,
    "reservedMinutes" INTEGER NOT NULL,
    "releasedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CapacityReservation_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CapacityReservation_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "RenderingQuote" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CapacityReservation_gpuResourceId_fkey" FOREIGN KEY ("gpuResourceId") REFERENCES "GPUResource" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CapacityReservation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "JobEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadataJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JobEvent_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "JobEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RenderingUsage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "gpuResourceId" TEXT NOT NULL,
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

-- CreateTable
CREATE TABLE "StripeCustomer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "stripeCustomerId" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'OFFLINE_DEMO',
    "defaultPaymentMethod" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StripeCustomer_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "quoteId" TEXT,
    "invoiceId" TEXT,
    "mode" TEXT NOT NULL DEFAULT 'OFFLINE_DEMO',
    "providerSessionId" TEXT NOT NULL,
    "providerPaymentIntentId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "paidAt" DATETIME,
    "failureReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Payment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Payment_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "RenderingQuote" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "jobId" TEXT,
    "invoiceNumber" TEXT NOT NULL,
    "stripeInvoiceId" TEXT,
    "status" TEXT NOT NULL,
    "quotedMinor" INTEGER NOT NULL,
    "actualUsageMinor" INTEGER NOT NULL,
    "adjustmentMinor" INTEGER NOT NULL DEFAULT 0,
    "slaCreditMinor" INTEGER NOT NULL DEFAULT 0,
    "totalMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Invoice_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Invoice_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InvoiceLineItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceId" TEXT NOT NULL,
    "itemType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "unitMinor" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    CONSTRAINT "InvoiceLineItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StripeWebhookEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "signatureVerified" BOOLEAN NOT NULL,
    "processingStatus" TEXT NOT NULL,
    "payloadJson" TEXT NOT NULL,
    "errorMessage" TEXT,
    "processedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "UsageMeterEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "renderingUsageId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "meterName" TEXT NOT NULL DEFAULT 'gpu_compute_minutes',
    "quantity" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "syncStatus" TEXT NOT NULL,
    "providerEventId" TEXT,
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UsageMeterEvent_renderingUsageId_fkey" FOREIGN KEY ("renderingUsageId") REFERENCES "RenderingUsage" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "UsageMeterEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SLAPolicy" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lane" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "graceMinutes" INTEGER NOT NULL,
    "tier1DelayMinutes" INTEGER NOT NULL,
    "tier1CreditPct" INTEGER NOT NULL,
    "tier2DelayMinutes" INTEGER NOT NULL,
    "tier2CreditPct" INTEGER NOT NULL,
    "maxCreditPct" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SLACase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "promisedDeliveryAt" DATETIME NOT NULL,
    "actualDeliveryAt" DATETIME,
    "delayMinutes" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "rootCause" TEXT,
    "detectedAt" DATETIME,
    "verifiedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SLACase_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "RenderingJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SLACase_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SLACase_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "SLAPolicy" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Compensation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slaCaseId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "compensationType" TEXT NOT NULL,
    "creditPctApplied" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL,
    "approvedById" TEXT,
    "issuedAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Compensation_slaCaseId_fkey" FOREIGN KEY ("slaCaseId") REFERENCES "SLACase" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Compensation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Compensation_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorUserId" TEXT,
    "companyId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "metadataJson" TEXT NOT NULL,
    "ipAddress" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "actionUrl" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Notification_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "valueJson" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "updatedById" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "DemoScenario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "configJson" TEXT NOT NULL,
    "lastTriggeredAt" DATETIME,
    "triggerCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");

-- CreateIndex
CREATE INDEX "Company_status_idx" ON "Company"("status");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_companyId_role_idx" ON "User"("companyId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_expiresAt_idx" ON "Session"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "RenderingJob_jobCode_key" ON "RenderingJob"("jobCode");

-- CreateIndex
CREATE INDEX "RenderingJob_companyId_status_idx" ON "RenderingJob"("companyId", "status");

-- CreateIndex
CREATE INDEX "RenderingJob_status_lane_promisedDeliveryAt_idx" ON "RenderingJob"("status", "lane", "promisedDeliveryAt");

-- CreateIndex
CREATE INDEX "RenderingAsset_jobId_idx" ON "RenderingAsset"("jobId");

-- CreateIndex
CREATE INDEX "RenderingAsset_companyId_idx" ON "RenderingAsset"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "RenderingQuote_quoteCode_key" ON "RenderingQuote"("quoteCode");

-- CreateIndex
CREATE INDEX "RenderingQuote_jobId_status_idx" ON "RenderingQuote"("jobId", "status");

-- CreateIndex
CREATE INDEX "RenderingQuote_companyId_createdAt_idx" ON "RenderingQuote"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "QuoteLineItem_quoteId_sortOrder_idx" ON "QuoteLineItem"("quoteId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "GPUCluster_code_key" ON "GPUCluster"("code");

-- CreateIndex
CREATE INDEX "GPUCluster_healthStatus_region_idx" ON "GPUCluster"("healthStatus", "region");

-- CreateIndex
CREATE UNIQUE INDEX "GPUResource_nodeCode_key" ON "GPUResource"("nodeCode");

-- CreateIndex
CREATE INDEX "GPUResource_clusterId_status_idx" ON "GPUResource"("clusterId", "status");

-- CreateIndex
CREATE INDEX "GPUCapacitySnapshot_clusterId_capturedAt_idx" ON "GPUCapacitySnapshot"("clusterId", "capturedAt");

-- CreateIndex
CREATE INDEX "GPUCapacitySnapshot_capturedAt_idx" ON "GPUCapacitySnapshot"("capturedAt");

-- CreateIndex
CREATE INDEX "CapacityReservation_gpuResourceId_status_windowStartAt_windowEndAt_idx" ON "CapacityReservation"("gpuResourceId", "status", "windowStartAt", "windowEndAt");

-- CreateIndex
CREATE INDEX "CapacityReservation_jobId_status_idx" ON "CapacityReservation"("jobId", "status");

-- CreateIndex
CREATE INDEX "CapacityReservation_companyId_idx" ON "CapacityReservation"("companyId");

-- CreateIndex
CREATE INDEX "JobEvent_jobId_createdAt_idx" ON "JobEvent"("jobId", "createdAt");

-- CreateIndex
CREATE INDEX "JobEvent_companyId_idx" ON "JobEvent"("companyId");

-- CreateIndex
CREATE INDEX "RenderingUsage_companyId_recordedAt_idx" ON "RenderingUsage"("companyId", "recordedAt");

-- CreateIndex
CREATE INDEX "RenderingUsage_jobId_idx" ON "RenderingUsage"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "StripeCustomer_companyId_key" ON "StripeCustomer"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "StripeCustomer_stripeCustomerId_key" ON "StripeCustomer"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_providerSessionId_key" ON "Payment"("providerSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Payment_companyId_status_idx" ON "Payment"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_stripeInvoiceId_key" ON "Invoice"("stripeInvoiceId");

-- CreateIndex
CREATE INDEX "Invoice_companyId_status_idx" ON "Invoice"("companyId", "status");

-- CreateIndex
CREATE INDEX "InvoiceLineItem_invoiceId_sortOrder_idx" ON "InvoiceLineItem"("invoiceId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "StripeWebhookEvent_eventId_key" ON "StripeWebhookEvent"("eventId");

-- CreateIndex
CREATE INDEX "StripeWebhookEvent_processingStatus_createdAt_idx" ON "StripeWebhookEvent"("processingStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UsageMeterEvent_idempotencyKey_key" ON "UsageMeterEvent"("idempotencyKey");

-- CreateIndex
CREATE INDEX "UsageMeterEvent_syncStatus_createdAt_idx" ON "UsageMeterEvent"("syncStatus", "createdAt");

-- CreateIndex
CREATE INDEX "UsageMeterEvent_companyId_idx" ON "UsageMeterEvent"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "SLAPolicy_lane_key" ON "SLAPolicy"("lane");

-- CreateIndex
CREATE UNIQUE INDEX "SLACase_jobId_key" ON "SLACase"("jobId");

-- CreateIndex
CREATE INDEX "SLACase_companyId_status_idx" ON "SLACase"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Compensation_slaCaseId_key" ON "Compensation"("slaCaseId");

-- CreateIndex
CREATE INDEX "Compensation_companyId_status_idx" ON "Compensation"("companyId", "status");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_companyId_createdAt_idx" ON "AuditLog"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_companyId_idx" ON "Notification"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "DemoScenario_code_key" ON "DemoScenario"("code");
