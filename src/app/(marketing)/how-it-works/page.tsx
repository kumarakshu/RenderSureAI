import React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Card, SectionHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { InteractiveDeadlineEngineDemo } from "@/components/marketing/InteractiveDemos";

const STAGES = [
  {
    num: "01",
    title: "Scene & Deadline Ingestion",
    detail:
      "Studio submits frame count, resolution, samples, render engine, and a hard delivery timestamp. Local file validation checks size and format integrity.",
  },
  {
    num: "02",
    title: "Deterministic Compute & Feasibility Gate",
    detail:
      "SchedulingService evaluates healthy GPU nodes, active CapacityReservations, lane concurrency caps, and SLA safety buffers. Impossible deadlines are rejected upfront.",
  },
  {
    num: "03",
    title: "Locked Quote & Atomic Capacity Hold",
    detail:
      "PricingService computes 5 transparent line items in integer minor units. Checkout places an overlap-free HELD reservation promoted to CONFIRMED upon Stripe or Demo payment.",
  },
  {
    num: "04",
    title: "Execution, Metering & SLA Verification",
    detail:
      "Render Simulator streams frame progress, records RenderingUsage, reconciles final Invoice adjustments, and monitors promisedDeliveryAt for SLA protection.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-16">
      <SectionHeading
        eyebrow="4-Stage Deterministic Pipeline"
        title="How RenderSure AI Guarantees Your Delivery Window"
        description="Every stage between scene submission and invoice settlement is backed by deterministic scheduling math and atomic capacity locks."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {STAGES.map((stage) => (
          <Card key={stage.num} interactive className="p-6 space-y-3">
            <span className="font-mono-tabular text-xs font-bold text-cyan-300">
              STAGE {stage.num}
            </span>
            <h3 className="text-lg font-semibold text-white">{stage.title}</h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{stage.detail}</p>
          </Card>
        ))}
      </div>

      <InteractiveDeadlineEngineDemo />

      <Card className="p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-violet-400/25">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Zero Double-Booking Guarantee</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Try creating a new job in the Customer Portal preview to walk through the full workflow.
          </p>
        </div>
        <Link href="/dashboard/jobs/new">
          <Button rightIcon={<ArrowRight className="h-4 w-4" />}>Launch Job Wizard Preview</Button>
        </Link>
      </Card>
    </div>
  );
}
