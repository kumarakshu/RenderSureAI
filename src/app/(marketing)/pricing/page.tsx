import React from "react";
import { Card, SectionHeading } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  InteractivePricingDemo,
  TransparentBillingPreviewCard,
} from "@/components/marketing/InteractiveDemos";

const LANES = [
  {
    lane: "STANDARD",
    multiplier: "1.00x",
    maxNodes: "Up to 4 GPUs",
    grace: "30 min SLA grace",
    reservationFee: "3% lock fee",
    bestFor: "Overnight sequences, lookdev iterations, cost-optimized runs",
  },
  {
    lane: "PRIORITY",
    multiplier: "1.35x",
    maxNodes: "Up to 8 GPUs",
    grace: "15 min SLA grace",
    reservationFee: "5% lock fee",
    bestFor: "Client review dailies, episodic VFX milestones, agency pitches",
  },
  {
    lane: "RUSH",
    multiplier: "1.85x",
    maxNodes: "Up to 16 GPUs",
    grace: "5 min SLA grace",
    reservationFee: "7% lock fee",
    bestFor: "Broadcast cutoffs, urgent revisions, maximum GPU parallelism",
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-16">
      <SectionHeading
        eyebrow="Transparent Deterministic Pricing"
        title="Predictable GPU Compute Across Three Guaranteed Lanes"
        description="Every quote is calculated deterministically in integer minor units from compute minutes, complexity, cluster load, and lane priority — never AI guesswork."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {LANES.map((item) => (
          <Card key={item.lane} interactive className="p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <StatusBadge label={item.lane} />
                <span className="font-mono-tabular text-lg font-bold text-white">
                  {item.multiplier}
                </span>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">{item.bestFor}</p>
            </div>
            <ul className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs font-mono-tabular text-[var(--text-secondary)]">
              <li>Parallelism: {item.maxNodes}</li>
              <li>Protection: {item.grace}</li>
              <li>Reservation: {item.reservationFee}</li>
            </ul>
          </Card>
        ))}
      </div>

      <InteractivePricingDemo />
      <TransparentBillingPreviewCard />
    </div>
  );
}
