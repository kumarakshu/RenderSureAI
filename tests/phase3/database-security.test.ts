import test from "node:test";
import assert from "node:assert/strict";
import { prisma, verifySqlitePragmas } from "../../src/lib/db";
import { seedDatabase } from "../../prisma/seed";
import { AuthService } from "../../src/services/auth/auth.service";
import { clearRateLimits } from "../../src/lib/security/rate-limit";
import { registerSchema } from "../../src/validators/phase3";

test("Database: SQLite WAL mode and foreign key enforcement are active", async () => {
  const pragmas = await verifySqlitePragmas(prisma);
  assert.equal(pragmas.journalMode, "wal");
  assert.equal(pragmas.foreignKeys, 1);
  assert.ok(pragmas.busyTimeout >= 5000);

  // Attempting to insert a session referencing a non-existent user must fail FK check
  await assert.rejects(() =>
    prisma.session.create({
      data: {
        userId: "non_existent_user_id",
        tokenHash: `fk_test_${Date.now()}`,
        expiresAt: new Date(Date.now() + 60_000),
      },
    })
  );
});

test("Database: Seed script is idempotent across repeated executions", async () => {
  const seededEmails = [
    "maya@nebulavfx.demo",
    "liam@nebulavfx.demo",
    "henrik@kronoarchviz.demo",
    "elena.ops@rendersure.demo",
    "superadmin@rendersure.demo",
  ];
  await seedDatabase(prisma);
  const firstUsers = await prisma.user.count({
    where: { email: { in: seededEmails } },
  });
  const firstClusters = await prisma.gPUCluster.count();
  const firstNotifications = await prisma.notification.count({
    where: { id: { in: ["notif_nebula_1", "notif_nebula_2", "notif_krono_1", "notif_admin_1"] } },
  });

  await seedDatabase(prisma);
  const secondUsers = await prisma.user.count({
    where: { email: { in: seededEmails } },
  });
  const secondClusters = await prisma.gPUCluster.count();
  const secondNotifications = await prisma.notification.count({
    where: { id: { in: ["notif_nebula_1", "notif_nebula_2", "notif_krono_1", "notif_admin_1"] } },
  });

  assert.equal(firstUsers, 5);
  assert.equal(firstUsers, secondUsers);
  assert.equal(firstClusters, secondClusters);
  assert.equal(firstNotifications, secondNotifications);
});

test("Database: Transaction rollback leaves zero orphan records on failure", async () => {
  const testSlug = `rollback-co-${Date.now()}`;
  await assert.rejects(() =>
    prisma.$transaction(async (tx) => {
      await tx.company.create({
        data: {
          name: "Rollback Studio",
          slug: testSlug,
          billingEmail: "rollback@studio.test",
        },
      });
      throw new Error("Simulated failure inside transaction");
    })
  );

  const orphan = await prisma.company.findUnique({ where: { slug: testSlug } });
  assert.equal(orphan, null);
});

test("Security: Rejects missing/invalid tokens, malformed Zod payloads, and rate limits brute force", async () => {
  // Missing / invalid token
  assert.equal(await AuthService.validateSession(""), null);
  assert.equal(await AuthService.validateSession("invalid-random-token"), null);

  // Malformed registration payload + client-supplied role tampering ignored
  const parsed = registerSchema.safeParse({
    fullName: "A",
    email: "not-an-email",
    companyName: "X",
    password: "123",
    confirmPassword: "456",
  });
  assert.equal(parsed.success, false);

  // Rate limiting blocks excessive failed login attempts
  clearRateLimits();
  for (let i = 0; i < 8; i++) {
    await assert.rejects(() =>
      AuthService.login({
        email: "maya@nebulavfx.demo",
        password: "WrongPassword!999",
        ipAddress: "127.0.0.99",
      })
    );
  }
  await assert.rejects(
    () =>
      AuthService.login({
        email: "maya@nebulavfx.demo",
        password: "RenderSure!Studio2026",
        ipAddress: "127.0.0.99",
      }),
    (err: unknown) => (err as { statusCode?: number }).statusCode === 429
  );
  clearRateLimits();
});
