import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  sqliteConfigured?: boolean;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Ensures SQLite runs in WAL mode with foreign keys and busy_timeout enforced.
 * Safe to call repeatedly across server requests and tests.
 */
export async function ensureSqliteHardened(client: PrismaClient = prisma): Promise<void> {
  if (globalForPrisma.sqliteConfigured && client === prisma) {
    return;
  }
  await client.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
  await client.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
  await client.$executeRawUnsafe("PRAGMA foreign_keys = ON;");
  if (client === prisma) {
    globalForPrisma.sqliteConfigured = true;
  }
}

export async function verifySqlitePragmas(client: PrismaClient = prisma): Promise<{
  journalMode: string;
  foreignKeys: number;
  busyTimeout: number;
}> {
  await ensureSqliteHardened(client);
  const jm = await client.$queryRawUnsafe<Array<{ journal_mode: string }>>(
    "PRAGMA journal_mode;"
  );
  const fk = await client.$queryRawUnsafe<Array<{ foreign_keys: number }>>(
    "PRAGMA foreign_keys;"
  );
  const bt = await client.$queryRawUnsafe<Array<{ timeout: number }>>(
    "PRAGMA busy_timeout;"
  );

  return {
    journalMode: String(jm[0]?.journal_mode ?? "unknown").toLowerCase(),
    foreignKeys: Number(fk[0]?.foreign_keys ?? 0),
    busyTimeout: Number(bt[0]?.timeout ?? 0),
  };
}
