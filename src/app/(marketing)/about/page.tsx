import React from "react";
import Link from "next/link";
import { ArrowRight, Cpu, Database, Lock, ShieldCheck } from "lucide-react";
import { Card, SectionHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <SectionHeading
        eyebrow="Architecture & Mission"
        title="Render Smarter. Price Fairer. Deliver On Time."
        description="RenderSure AI is engineered as an enterprise-grade, zero-budget-capable SaaS platform bringing deterministic scheduling and billing clarity to creative studios."
      />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {[
          {
            title: "Deterministic Scheduling",
            desc: "Deadline feasibility is computed mathematically before checkout — never guessed or silently queued.",
            icon: <Cpu className="h-5 w-5 text-cyan-300" />,
          },
          {
            title: "Integer Minor-Unit Ledger",
            desc: "Every quote, usage meter event, and invoice reconciles in exact minor units without floating-point drift.",
            icon: <Database className="h-5 w-5 text-violet-300" />,
          },
          {
            title: "Stripe Test + Offline Parity",
            desc: "Full checkout and webhook reconciliation works both with Stripe Test Mode and completely offline.",
            icon: <Lock className="h-5 w-5 text-emerald-300" />,
          },
          {
            title: "Zero-API Local Copilot",
            desc: "Rule-based grounded explanations cite real database records while never overriding pricing or SLA logic.",
            icon: <ShieldCheck className="h-5 w-5 text-blue-300" />,
          },
        ].map((p) => (
          <Card key={p.title} className="p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
              {p.icon}
            </div>
            <h3 className="text-base font-semibold text-white">{p.title}</h3>
            <p className="text-sm text-[var(--text-secondary)]">{p.desc}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard">
          <Button rightIcon={<ArrowRight className="h-4 w-4" />}>Open Customer Demo</Button>
        </Link>
        <Link href="/admin">
          <Button variant="secondary">Open Admin Console</Button>
        </Link>
      </div>
    </div>
  );
}
