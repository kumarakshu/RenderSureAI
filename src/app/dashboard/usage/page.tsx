"use client";

import React, { useState } from "react";
import { Card, PageHeading } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { SpendByLaneChart, UsageAreaChart } from "@/components/charts/RenderCharts";
import { Activity, Cpu, DollarSign } from "lucide-react";

export default function DashboardUsagePage() {
  const [range, setRange] = useState("7d");

  return (
    <div className="space-y-6">
      <PageHeading
        title="Usage Analytics"
        description="Granular GPU-minute metering across rendering lanes and engines."
        badge={<DemoDataBadge />}
        actions={
          <Tabs
            layoutId="usage-range-tabs"
            value={range}
            onChange={setRange}
            options={[
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "90d", label: "90 Days" },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label={`Metered Compute (${range})`}
          numericValue={range === "7d" ? 19540 : range === "30d" ? 64210 : 182400}
          suffix=" GPU-min"
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="Avg Cost / GPU-Min"
          value="$0.21"
          subtitle="Weighted across Standard/Priority/Rush"
          icon={<DollarSign className="h-4 w-4" />}
        />
        <MetricCard
          label="Meter Sync Status"
          value="100% Synced"
          delta="Offline Demo"
          deltaTone="positive"
          subtitle="UsageMeterEvent local ledger"
          icon={<Activity className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="type-section-title text-white">Daily GPU-Minutes by Lane</h2>
            <DemoDataBadge />
          </div>
          <UsageAreaChart height={290} />
        </Card>
        <Card className="p-6 lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="type-section-title text-white">Spend Distribution</h2>
            <DemoDataBadge />
          </div>
          <SpendByLaneChart height={240} />
        </Card>
      </div>
    </div>
  );
}
