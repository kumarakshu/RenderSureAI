/**
 * Retries transient SQLite lock/concurrency errors (SQLITE_BUSY / Prisma P2034)
 * with small deterministic jittered backoff so concurrent reservations resolve cleanly.
 */
export async function withSqliteRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 4
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (error) {
      attempt += 1;
      const msg = error instanceof Error ? error.message.toLowerCase() : "";
      const code = (error as { code?: string })?.code ?? "";
      const isTransient =
        code === "P2034" ||
        msg.includes("sqlite_busy") ||
        msg.includes("database is locked") ||
        msg.includes("deadlock");

      if (!isTransient || attempt >= maxAttempts) {
        throw error;
      }

      const delayMs = 25 * attempt + Math.floor(Math.random() * 25);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
