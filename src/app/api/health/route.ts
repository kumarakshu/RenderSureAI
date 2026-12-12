import { NextResponse } from "next/server";
import { ensureSqliteHardened, isSqliteDatabaseUrl, prisma } from "@/lib/db";
import { StripeConfigurationService } from "@/services/stripe/stripe-config.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSqliteHardened();
    await prisma.$queryRawUnsafe("SELECT 1");

    const capability = StripeConfigurationService.getSafeCapabilityStatus();

    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        dialect: isSqliteDatabaseUrl() ? "sqlite" : "postgresql",
        paymentMode: capability.mode,
        stripeState: capability.configurationState,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
      },
      { status: 503 }
    );
  }
}
