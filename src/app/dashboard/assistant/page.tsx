import React from "react";
import { PageHeading } from "@/components/ui/Card";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { CopilotPreviewWidget } from "@/components/marketing/InteractiveDemos";

export default function DashboardAssistantPage() {
  return (
    <div className="space-y-6">
      <PageHeading
        title="RenderSure Copilot"
        description="Local deterministic assistant explaining quotes, deadline feasibility, invoices, and SLA math."
        badge={<DemoDataBadge label="Zero-API Local Rule Engine" />}
      />
      <CopilotPreviewWidget />
    </div>
  );
}
