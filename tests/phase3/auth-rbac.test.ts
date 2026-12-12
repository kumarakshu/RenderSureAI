import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { AuthService } from "../../src/services/auth/auth.service";
import { SystemSettingService } from "../../src/services/system/system-setting.service";
import { CompanyService } from "../../src/services/companies/company.service";
import {
  assertAdminAccess,
  assertCompanyAccess,
  assertPermission,
  assertRole,
} from "../../src/lib/auth/rbac";
import { hashSessionToken } from "../../src/lib/security/session-crypto";
import { clearRateLimits } from "../../src/lib/security/rate-limit";

test.before(async () => {
  clearRateLimits();
  await seedDatabase(prisma);
});

test("Auth: registers a new studio owner, hashes session token, and rejects duplicates", async () => {
  clearRateLimits();
  const uniqueEmail = `founder.${Date.now()}@apexrender.test`;

  const reg = await AuthService.register({
    fullName: "Jordan Reyes",
    email: uniqueEmail.toUpperCase(), // verify normalization
    companyName: "Apex Render Lab",
    password: "StrongStudio!Pass2026",
    ipAddress: "127.0.0.10",
  });

  assert.equal(reg.actor.email, uniqueEmail);
  assert.equal(reg.actor.role, "CUSTOMER_OWNER");
  assert.ok(reg.actor.companyId);

  // Verify raw session token is NOT stored in DB (only SHA-256 hash)
  const dbSession = await prisma.session.findUnique({
    where: { id: reg.actor.sessionId },
  });
  assert.ok(dbSession);
  assert.notEqual(dbSession.tokenHash, reg.rawToken);
  assert.equal(dbSession.tokenHash, hashSessionToken(reg.rawToken));

  // Verify duplicate email fails cleanly
  await assert.rejects(
    () =>
      AuthService.register({
        fullName: "Duplicate User",
        email: uniqueEmail,
        companyName: "Another Co",
        password: "StrongStudio!Pass2026",
        ipAddress: "127.0.0.10",
      }),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 409
  );
});

test("Auth: login, session validation, logout revocation, and expiration checks", async () => {
  clearRateLimits();
  const loginRes = await AuthService.login({
    email: "maya@nebulavfx.demo",
    password: "RenderSure!Studio2026",
    ipAddress: "127.0.0.11",
  });

  const validActor = await AuthService.validateSession(loginRes.rawToken);
  assert.ok(validActor);
  assert.equal(validActor.email, "maya@nebulavfx.demo");
  assert.equal(validActor.role, "CUSTOMER_OWNER");

  // Invalid password uses generic message
  await assert.rejects(
    () =>
      AuthService.login({
        email: "maya@nebulavfx.demo",
        password: "WrongPassword!999",
        ipAddress: "127.0.0.12",
      }),
    (err: unknown) =>
      (err as { message?: string }).message === "Invalid email or password."
  );

  // Logout revokes session immediately
  await AuthService.logout(loginRes.rawToken, "127.0.0.11");
  const afterLogout = await AuthService.validateSession(loginRes.rawToken);
  assert.equal(afterLogout, null);

  // Expired session returns null
  const loginRes2 = await AuthService.login({
    email: "liam@nebulavfx.demo",
    password: "RenderSure!Artist2026",
    ipAddress: "127.0.0.13",
  });
  await prisma.session.update({
    where: { id: loginRes2.actor.sessionId },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });
  assert.equal(await AuthService.validateSession(loginRes2.rawToken), null);
});

test("RBAC: enforces all 4 roles and blocks privilege escalation", async () => {
  clearRateLimits();
  const member = (
    await AuthService.login({
      email: "liam@nebulavfx.demo",
      password: "RenderSure!Artist2026",
      ipAddress: "127.0.0.21",
    })
  ).actor;

  const owner = (
    await AuthService.login({
      email: "maya@nebulavfx.demo",
      password: "RenderSure!Studio2026",
      ipAddress: "127.0.0.22",
    })
  ).actor;

  const operator = (
    await AuthService.login({
      email: "elena.ops@rendersure.demo",
      password: "RenderSure!Ops2026",
      ipAddress: "127.0.0.23",
    })
  ).actor;

  const superAdmin = (
    await AuthService.login({
      email: "superadmin@rendersure.demo",
      password: "RenderSure!Root2026",
      ipAddress: "127.0.0.24",
    })
  ).actor;

  // Customer member cannot access admin or modify company settings
  assert.throws(() => assertAdminAccess(member));
  assert.throws(() => assertPermission(member, "COMPANY_SETTINGS_WRITE"));
  await assert.rejects(
    () => CompanyService.updatePermittedSettings(member, { name: "Hijack Name" }),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 403
  );

  // Customer owner CAN access company settings write, CANNOT access admin
  assertPermission(owner, "COMPANY_SETTINGS_WRITE");
  assert.throws(() => assertAdminAccess(owner));
  assertCompanyAccess(owner, owner.companyId!);

  // Admin operator CAN view admin settings, CANNOT mutate SUPER_ADMIN settings
  assertAdminAccess(operator);
  assertRole(operator, ["ADMIN_OPERATOR", "SUPER_ADMIN"]);
  await assert.rejects(
    () =>
      SystemSettingService.updateSetting(operator, {
        key: "pricing.base_rate_minor",
        valueJson: "25",
      }),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 403
  );

  // Super admin CAN mutate system settings
  assertPermission(superAdmin, "ADMIN_SETTINGS_WRITE");
  const updated = await SystemSettingService.updateSetting(superAdmin, {
    key: "pricing.base_rate_minor",
    valueJson: "18",
    reason: "Automated RBAC verification",
  });
  assert.equal(updated.valueJson, "18");
});
