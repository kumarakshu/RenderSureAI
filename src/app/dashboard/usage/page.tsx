"use client";

import React, { useEffect, useState } from "react";
import { Activity, Cpu, DollarSign } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DemoDataBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingSkeleton } from "@/components/ui/EmptyState";
import { RealUsageComparisonChart } from "@/components/charts/RenderCharts";
import { formatMoneyMinor, type SupportedCurrency } from "@/lib/utils/format";

interface UsageRow {
  id: string;
  usageType: string;
  framesRendered: number;
  billableMinutes: number;
  computedCostMinor: number;
  currency: SupportedCurrency;
  recordedAt: string;
  job: { jobCode: string; title: string; lane: string };
  gpuResource: { nodeCode: string };
}

interface UsageJobSummary {
  id: string;
  jobCode: string;
  title: string;
  estimatedGpuMinutes: number;
  actualGpuMinutes: number;
}

interface UsageSummaryResponse {
  totalEstimatedGpuMinutes: number;
  totalActualSimulatedMinutes: number;
  retryComputeMinutes: number;
  totalSimulatedCostMinor: number;
  currency: SupportedCurrency;
  jobs: UsageJobSummary[];
  usages: UsageRow[];
}

export default function DashboardUsagePage() {
  const [summary, setSummary] = useState<UsageSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/rendering/usage", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSummary(data);
      })
      .finally(() => setLoading(false));
  }, []);

  const columns: DataTableColumn<UsageRow>[] = [
    {
      key: "job",
      header: "Job",
      render: (r) => (
        <div>
          <span className="font-mono-tabular text-xs font-semibold text-cyan-300 block">
            {r.job.jobCode}
          </span>
          <span className="text-xs text-white">{r.job.title}</span>
        </div>
      ),
    },
    { key: "type", header: "Type", render: (r) => <StatusBadge label={r.usageType} /> },
    {
      key: "node",
      header: "Simulated Node",
      render: (r) => <span className="font-mono-tabular text-xs">{r.gpuResource.nodeCode}</span>,
    },
    {
      key: "frames",
      header: "Frames",
      align: "right",
      render: (r) => <span className="font-mono-tabular text-xs">{r.framesRendered}</span>,
    },
    {
      key: "mins",
      header: "GPU-Min",
      align: "right",
      render: (r) => <span className="font-mono-tabular text-xs">{r.billableMinutes}</span>,
    },
    {
      key: "cost",
      header: "Computed",
      align: "right",
      render: (r) => (
        <span className="font-mono-tabular font-semibold text-white">
          {formatMoneyMinor(r.computedCostMinor, r.currency)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title="Usage Metering"
        description="Estimated compute vs. actual simulated GPU-minutes metered locally."
        badge={<DemoDataBadge label="LOCAL SIMULATION · DB LIVE" />}
      />

      {loading || !summary ? (
        <LoadingSkeleton lines={5} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <MetricCard
              label="Estimated Compute"
              numericValue={summary.totalEstimatedGpuMinutes}
              suffix=" GPU-min"
              subtitle="Across studio jobs"
              icon={<Cpu className="h-4 w-4" />}
            />
            <MetricCard
              label="Actual Simulated Usage"
              numericValue={summary.totalActualSimulatedMinutes}
              suffix=" GPU-min"
              delta={`${summary.retryComputeMinutes}m retry`}
              deltaTone="neutral"
              subtitle="Idempotent local meter events"
              icon={<Activity className="h-4 w-4" />}
            />
            <MetricCard
              label="Total Metered Value"
              value={formatMoneyMinor(summary.totalSimulatedCostMinor, summary.currency)}
              subtitle="Integer minor-unit ledger"
              icon={<DollarSign className="h-4 w-4" />}
            />
          </div>

          <DataTable
            columns={columns}
            rows={summary.usages}
            rowKey={(r) => r.id}
            emptyState={
              <EmptyState
                title="No metered usage recorded yet"
                description="Advance a simulated job tick to record GPU-minute usage batches."
              />
            }
          />

          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="type-section-title text-white">Estimated vs. Actual Simulated GPU-Minutes by Job</h2>
              <DemoDataBadge label="LOCAL SIMULATION · DB LIVE" />
            </div>
            {summary.jobs.length > 0 ? (
              <RealUsageComparisonChart
                height={240}
                data={summary.jobs.slice(0, 10).map((j) => ({
                  jobCode: j.jobCode,
                  estimatedMinutes: j.estimatedGpuMinutes,
                  actualMinutes: j.actualGpuMinutes,
                }))}
              />
            ) : (
              <EmptyState
                title="No jobs recorded yet"
                description="Create and run a simulated rendering job to compare estimated vs actual compute."
              />
            )}
          </Card>
        </>
      )}
    </div>
  );
}
