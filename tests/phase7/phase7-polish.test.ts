import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import { DemoControlService } from "../../src/services/demo/demo-control.service";
import { CopilotService } from "../../src/services/copilot/copilot.service";
import { AuditLogService } from "../../src/services/audit/audit-log.service";
import { ForbiddenError } from "../../src/lib/errors";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("Phase 7 DemoControlService: admin executes real SQLite scenarios & customer blocked", async () => {
  clearRateLimits();

  const mayaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.30.1",
    })
  ).actor;

  const superAdmin = (
    await AuthService.login({
      email: "superadmin@rendersure.demo",
      password: "RenderSure!Root2026",
      ipAddress: "127.0.30.2",
    })
  ).actor;

  // Customer blocked from Demo Center actions
  await assert.rejects(
    () => DemoControlService.runScenario(mayaOwner, "PEAK_SURGE_TEST"),
    ForbiddenError
  );

  const surge = await DemoControlService.runScenario(superAdmin, "PEAK_SURGE_TEST");
  assert.equal(surge.scenarioCode, "PEAK_SURGE_TEST");
  assert.ok(surge.affectedCount >= 1);

  const fail = await DemoControlService.runScenario(superAdmin, "GPU_FAILURE_RECOVERY");
  assert.equal(fail.scenarioCode, "GPU_FAILURE_RECOVERY");

  const sla = await DemoControlService.runScenario(superAdmin, "SLA_BREACH_CREDIT");
  assert.equal(sla.scenarioCode, "SLA_BREACH_CREDIT");

  const reset = await DemoControlService.runScenario(superAdmin, "RESET_DEMO_STATE");
  assert.equal(reset.scenarioCode, "RESET_DEMO_STATE");

  // Confirm CLUSTER-B restored to HEALTHY
  const clusterB = await prisma.gPUCluster.findUniqueOrThrow({ where: { code: "CLUSTER-B" } });
  assert.equal(clusterB.healthStatus, "HEALTHY");
});

test("Phase 7 CopilotService: deterministic tenant-isolated SQLite answers & AuditLog redaction", async () => {
  clearRateLimits();

  const mayaOwner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.30.3",
    })
  ).actor;

  const kronoOwner = (
    await AuthService.login({
      email: "henrik@kronoarchviz.demo",
      password: "RenderSure!Krono2026",
      ipAddress: "127.0.30.4",
    })
  ).actor;

  const mayaInvReply = await CopilotService.answerStudioQuestion(
    mayaOwner,
    "Summarize my invoices and Stripe payment mode"
  );
  assert.equal(mayaInvReply.intent, "INVOICE");
  assert.ok(mayaInvReply.answer.includes("Nebula VFX"));
  assert.equal(JSON.stringify(mayaInvReply).includes("INV-DEMO-0205"), false); // Krono invoice must NOT leak

  const kronoInvReply = await CopilotService.answerStudioQuestion(
    kronoOwner,
    "Summarize my invoices"
  );
  assert.equal(kronoInvReply.intent, "INVOICE");
  assert.ok(kronoInvReply.answer.includes("Krono ArchViz"));
  assert.equal(JSON.stringify(kronoInvReply).includes("INV-DEMO-0112"), false); // Nebula invoice must NOT leak

  const capReply = await CopilotService.answerStudioQuestion(mayaOwner, "Inspect GPU cluster capacity");
  assert.equal(capReply.intent, "CAPACITY");
  assert.ok(capReply.facts.length >= 3);

  // Verify AuditLog redacts Stripe secret keys
  const log = await AuditLogService.record({
    action: "PHASE7_REDACTION_CHECK",
    entityType: "System",
    entityId: "audit-check",
    metadata: {
      STRIPE_SECRET_KEY: "sk_test_never_log_me",
      STRIPE_WEBHOOK_SECRET: "whsec_never_log_me",
      safeField: "ok",
    },
  });
  const parsed = JSON.parse(log.metadataJson);
  assert.equal(parsed.STRIPE_SECRET_KEY, "[REDACTED]");
  assert.equal(parsed.STRIPE_WEBHOOK_SECRET, "[REDACTED]");
  assert.equal(parsed.safeField, "ok");
});
