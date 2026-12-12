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

export function isSqliteDatabaseUrl(url = process.env.DATABASE_URL ?? ""): boolean {
  const normalized = url.trim().toLowerCase();
  if (!normalized) return true;
  return normalized.startsWith("file:");
}

/**
 * Ensures SQLite runs in WAL mode with foreign keys and busy_timeout enforced.
 * Safely skips PRAGMA commands when connected to PostgreSQL in production.
 */
export async function ensureSqliteHardened(client: PrismaClient = prisma): Promise<void> {
  if (!isSqliteDatabaseUrl()) {
    return;
  }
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
  if (!isSqliteDatabaseUrl()) {
    return {
      journalMode: "postgresql",
      foreignKeys: 1,
      busyTimeout: 0,
    };
  }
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
