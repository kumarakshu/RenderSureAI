"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Clock, Cpu, DollarSign, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeading } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { HeroGpuRig } from "@/components/marketing/HeroGpuRig";
import {
  InteractiveDeadlineEngineDemo,
  InteractivePricingDemo,
} from "@/components/marketing/InteractiveDemos";
import { staggerContainer, textReveal } from "@/lib/animations/presets";

const CAPABILITIES = [
  {
    title: "Deadline Guarantee Engine",
    desc: "Evaluates queue wait and cluster capacity before payment. Infeasible deadlines are rejected upfront.",
    icon: <Clock className="h-4 w-4 text-[var(--accent-violet)]" />,
  },
  {
    title: "Deterministic Pricing",
    desc: "Transparent quotes locked before scheduling using fixed compute and lane multipliers.",
    icon: <DollarSign className="h-4 w-4 text-[var(--accent-cyan)]" />,
  },
  {
    title: "Capacity Scheduling",
    desc: "Atomic GPU slot reservations across STANDARD, PRIORITY, and RUSH pools.",
    icon: <Cpu className="h-4 w-4 text-[var(--accent-violet)]" />,
  },
  {
    title: "Usage Billing & SLA",
    desc: "Reconciles metered usage into invoices with verified SLA compensation workflows.",
    icon: <ShieldCheck className="h-4 w-4 text-[var(--status-healthy)]" />,
  },
];

const WORKFLOW_STEPS = [
  { step: "01", title: "Configure scene", desc: "Set engine, resolution, frames, and target deadline." },
  { step: "02", title: "Verify feasibility", desc: "Check capacity and lock a deterministic quote." },
  { step: "03", title: "Reserve & run", desc: "Track simulated GPU allocation and frame progress." },
  { step: "04", title: "Settle transparently", desc: "Review metered invoices, SLA checks, and credits." },
];

export function LandingPageContent() {
  return (
    <div className="relative">
      {/* 1. HERO */}
      <section className="pt-14 pb-20 sm:pt-20 sm:pb-24 bg-hero-radial">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="mx-auto max-w-2xl text-center"
          >
            <motion.p
              variants={textReveal}
              custom={0}
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-violet)] mb-4"
            >
              RENDER INFRASTRUCTURE, REIMAGINED
            </motion.p>

            <motion.h1
              variants={textReveal}
              custom={0.06}
              className="type-display-xl text-[var(--text-primary)]"
            >
              Render smarter. Deliver with confidence.
            </motion.h1>

            <motion.p
              variants={textReveal}
              custom={0.12}
              className="mx-auto mt-4 max-w-xl text-sm sm:text-base text-[var(--text-secondary)]"
            >
              Intelligent pricing, deadline-aware scheduling and transparent rendering operations.
            </motion.p>

            <motion.div
              variants={textReveal}
              custom={0.18}
              className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3"
            >
              <Link href="/register" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Get Started
                </Button>
              </Link>
              <Link href="/how-it-works" className="w-full sm:w-auto">
                <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                  Explore Platform
                </Button>
              </Link>
            </motion.div>
          </motion.div>

          <div className="mt-12">
            <HeroGpuRig />
          </div>
        </div>
      </section>

      {/* 2. CORE PLATFORM CAPABILITIES */}
      <section className="py-20 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Platform"
            title="Built for deadline-critical rendering teams."
            align="center"
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((item) => (
              <Card key={item.title} className="p-5 space-y-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-elevated)]">
                  {item.icon}
                </div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section className="py-20 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading eyebrow="Workflow" title="From job request to verified invoice." />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2"
              >
                <span className="font-mono-tabular text-[11px] font-semibold text-[var(--accent-violet)]">
                  {s.step}
                </span>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">{s.title}</h3>
                <p className="text-xs text-[var(--text-secondary)]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. DEADLINE GUARANTEE ENGINE */}
      <section className="py-20 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Core Engine"
            title="Deadline Guarantee Engine"
            description="Test deadline feasibility against simulated cluster capacity before payment."
            align="center"
          />
          <InteractiveDeadlineEngineDemo />
        </div>
      </section>

      {/* 5. PRICING */}
      <section className="py-20 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Pricing"
            title="Three predictable priority lanes."
            description="Select STANDARD, PRIORITY, or RUSH based on your delivery window."
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { lane: "STANDARD", mult: "1.00x", meta: "30m SLA grace" },
              { lane: "PRIORITY", mult: "1.35x", meta: "15m SLA grace" },
              { lane: "RUSH", mult: "1.85x", meta: "5m SLA grace" },
            ].map((item) => (
              <Card key={item.lane} className="p-4 flex items-center justify-between">
                <div>
                  <StatusBadge label={item.lane} />
                  <p className="mt-2 text-xs font-mono-tabular text-[var(--text-secondary)]">
                    {item.meta}
                  </p>
                </div>
                <span className="font-mono-tabular text-lg font-semibold text-[var(--text-primary)]">
                  {item.mult}
                </span>
              </Card>
            ))}
          </div>
          <InteractivePricingDemo />
        </div>
      </section>

      {/* 6. FINAL CTA */}
      <section className="py-20 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[18px] glass-surface border border-[var(--border-subtle)] px-6 py-12 text-center shadow-[var(--elevation-card)] space-y-5">
            <h2 className="type-display-md text-[var(--text-primary)]">
              Render Smarter. Price Fairer. Deliver On Time.
            </h2>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/register">
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Get Started
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button size="lg" variant="secondary">
                  Explore Platform
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
