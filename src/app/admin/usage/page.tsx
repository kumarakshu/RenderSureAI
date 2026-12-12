import React from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { UsageAreaChart } from "@/components/charts/RenderCharts";

export default function AdminUsagePage() {
  return (
    <div className="space-y-6">
      <PageHeading
        title="Platform Usage Billing"
        description="Aggregate metered GPU-minutes and UsageMeterEvent sync status across studios."
        badge={<DemoDataBadge />}
      />
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="type-section-title text-white">Global Compute Consumption</h2>
          <DemoDataBadge label="Simulated Meter Events" />
        </div>
        <UsageAreaChart height={300} />
      </Card>
    </div>
  );
}
