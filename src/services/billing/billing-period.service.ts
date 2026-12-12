import { AppError } from "@/lib/errors";
import { systemClock, type IClock } from "@/lib/clock";

export interface BillingPeriodWindow {
  periodKey: string;
  start: Date;
  end: Date;
  timezone: "UTC";
}

export const BillingPeriodService = {
  resolvePeriod(periodKey?: string, clock: IClock = systemClock): BillingPeriodWindow {
    if (!periodKey) {
      const now = clock.now();
      const year = now.getUTCFullYear();
      const month = now.getUTCMonth();
      const start = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));
      return {
        periodKey: `${year}-${String(month + 1).padStart(2, "0")}`,
        start,
        end,
        timezone: "UTC",
      };
    }

    const match = /^(\d{4})-(\d{2})$/.exec(periodKey);
    if (!match) {
      throw new AppError("Invalid billing period. Expected YYYY-MM.", 400, "INVALID_PERIOD");
    }

    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex < 0 || monthIndex > 11) {
      throw new AppError("Billing period month must be between 01 and 12.", 400, "INVALID_PERIOD");
    }

    const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));

    return {
      periodKey,
      start,
      end,
      timezone: "UTC",
    };
  },
};
