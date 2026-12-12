import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { isSqliteDatabaseUrl, ensureSqliteHardened, verifySqlitePragmas } from "../../src/lib/db";
import { GET as getHealth } from "../../src/app/api/health/route";

test("Database dialect detection separates SQLite file URLs from PostgreSQL URLs", () => {
  assert.equal(isSqliteDatabaseUrl("file:../data/rendersure.db"), true);
  assert.equal(isSqliteDatabaseUrl("file:./data/test.db"), true);
  assert.equal(isSqliteDatabaseUrl("postgresql://user:pass@localhost:5432/rendersure"), false);
  assert.equal(isSqliteDatabaseUrl("postgres://user:pass@host.onrender.com:5432/db"), false);
});

test("PostgreSQL DATABASE_URL skips SQLite PRAGMA queries safely", async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/rendersure?schema=public";

  let rawCalls = 0;
  const mockClient = {
    $queryRawUnsafe: async () => {
      rawCalls += 1;
      return [];
    },
  } as unknown as PrismaClient;

  try {
    await ensureSqliteHardened(mockClient);
    const pragmaStatus = await verifySqlitePragmas(mockClient);
    assert.equal(rawCalls, 0);
    assert.equal(pragmaStatus.journalMode, "postgresql");
  } finally {
    process.env.DATABASE_URL = prevDbUrl;
  }
});

test("PostgreSQL Prisma schema and baseline migration stay aligned with 26 models and isolated directory", () => {
  const root = process.cwd();
  const sqliteSchema = fs.readFileSync(path.join(root, "prisma", "schema.prisma"), "utf8");
  const pgSchema = fs.readFileSync(
    path.join(root, "prisma", "postgres", "schema.prisma"),
    "utf8"
  );
  const lockFile = fs.readFileSync(
    path.join(root, "prisma", "postgres", "migrations", "migration_lock.toml"),
    "utf8"
  );
  const sqliteLockFile = fs.readFileSync(
    path.join(root, "prisma", "migrations", "migration_lock.toml"),
    "utf8"
  );
  const pgMigration = fs.readFileSync(
    path.join(
      root,
      "prisma",
      "postgres",
      "migrations",
      "20261212073000_init_postgres",
      "migration.sql"
    ),
    "utf8"
  );

  const sqliteModels = Array.from(sqliteSchema.matchAll(/^model\s+(\w+)\s+\{/gm)).map((m) => m[1]);
  const pgModels = Array.from(pgSchema.matchAll(/^model\s+(\w+)\s+\{/gm)).map((m) => m[1]);

  assert.equal(sqliteModels.length, 26);
  assert.deepEqual(pgModels, sqliteModels);
  assert.match(pgSchema, /provider\s*=\s*"postgresql"/);
  assert.match(lockFile, /provider\s*=\s*"postgresql"/);
  assert.match(sqliteLockFile, /provider\s*=\s*"sqlite"/);
  assert.ok(!pgMigration.includes("DATETIME"), "Postgres DDL must not use SQLite DATETIME");
  assert.match(pgMigration, /CREATE TABLE "Company"/);
  assert.match(pgMigration, /CREATE TABLE "StripeWebhookEvent"/);
});

test("render.yaml references existing package.json scripts and installs devDependencies for build", () => {
  const root = process.cwd();
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")) as {
    scripts: Record<string, string>;
  };
  const renderYaml = fs.readFileSync(path.join(root, "render.yaml"), "utf8");

  assert.ok(pkg.scripts["build:render"], "build:render script must exist");
  assert.ok(pkg.scripts["start:render"], "start:render script must exist");
  assert.match(pkg.scripts["build:render"], /--schema=prisma\/postgres\/schema\.prisma/);
  assert.match(pkg.scripts["start:render"], /--schema=prisma\/postgres\/schema\.prisma/);
  assert.match(renderYaml, /buildCommand:\s*npm ci --include=dev && npm run build:render/);
  assert.match(renderYaml, /startCommand:\s*npm run start:render/);
  assert.match(renderYaml, /healthCheckPath:\s*\/api\/health/);
});

test("GET /api/health returns database connectivity and safe payment mode without leaking secrets", async () => {
  const res = await getHealth();
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.status, "ok");
  assert.equal(body.database, "connected");
  assert.ok(body.dialect === "sqlite" || body.dialect === "postgresql");
  assert.ok(body.paymentMode === "OFFLINE_DEMO_MODE" || body.paymentMode === "STRIPE_TEST_MODE");

  const serialized = JSON.stringify(body);
  assert.ok(!serialized.includes("sk_test_"));
  assert.ok(!serialized.includes("sk_live_"));
  assert.ok(!serialized.includes("whsec_"));
  assert.ok(!serialized.includes("SESSION_SECRET"));
});
