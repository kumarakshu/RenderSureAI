"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  DollarSign,
  Film,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeading } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { HeroGpuRig } from "@/components/marketing/HeroGpuRig";
import { GPUClusterVisualizer } from "@/components/gpu/GPUClusterVisualizer";
import {
  CapacityAllocationPreviewBar,
  CopilotPreviewWidget,
  InteractiveDeadlineEngineDemo,
  InteractivePricingDemo,
  TransparentBillingPreviewCard,
} from "@/components/marketing/InteractiveDemos";
import { RevealOnScroll } from "@/components/animations/MotionPrimitives";
import { DEMO_CLUSTERS } from "@/lib/demo/mock-data";
import { staggerContainer, textReveal } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

const PROBLEM_CARDS = [
  {
    title: "Flat-Rate & Opaque Pricing",
    problem: "Hidden node surcharges and vague hourly ranges wreck fixed-bid VFX margins.",
    solution: "Itemized 5-part deterministic quotes locked before checkout.",
    icon: <DollarSign className="h-5 w-5 text-violet-300" />,
  },
  {
    title: "Inefficient GPU Allocation",
    problem: "Static FIFO queues trap urgent shots behind low-priority batch jobs.",
    solution: "Lane-aware cluster partitioning across STANDARD, PRIORITY, and RUSH.",
    icon: <Cpu className="h-5 w-5 text-cyan-300" />,
  },
  {
    title: "Unrealistic Delivery Promises",
    problem: "Legacy farms accept every upload, letting deadlines slip silently.",
    solution: "Deadline Guarantee Engine rejects impossible timelines before payment.",
    icon: <Clock className="h-5 w-5 text-emerald-300" />,
  },
  {
    title: "Confusing Usage Billing",
    problem: "Delayed CSV statements disconnect rendered frames from Stripe charges.",
    solution: "Real-time GPU-minute metering reconciled against quoted estimates.",
    icon: <Activity className="h-5 w-5 text-blue-300" />,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Submit your rendering project",
    desc: "Upload scene metadata, engine (Cycles, Arnold, Redshift, Unreal), resolution, sample depth, and target deadline.",
  },
  {
    step: "02",
    title: "Estimate compute requirements",
    desc: "Deterministic compute modeling calculates GPU-minutes and VRAM tier without opaque guesswork.",
  },
  {
    step: "03",
    title: "Secure deadline-aware GPU capacity",
    desc: "The Deadline Guarantee Engine verifies slot availability, locks a quote, and reserves non-preemptible GPUs.",
  },
  {
    step: "04",
    title: "Track rendering and transparent billing",
    desc: "Monitor live frame telemetry, SLA compliance buffers, and reconciled usage invoices in one portal.",
  },
];

const USE_CASES = [
  {
    studio: "Episodic VFX Studios",
    badge: "RUSH & PRIORITY",
    title: "Zero missed compositing cutoffs",
    copy: "Lock dedicated H100/RTX 6000 Ada capacity for overnight shot turnarounds with contractual SLA buffer tracking.",
    icon: <Film className="h-5 w-5 text-cyan-300" />,
  },
  {
    studio: "ArchViz Agencies",
    badge: "8K STILLS & FLYTHROUGHS",
    title: "Protect fixed-bid project margins",
    copy: "Know exact render costs before client sign-off and receive automatic credits whenever scenes finish under estimate.",
    icon: <Layers className="h-5 w-5 text-violet-300" />,
  },
  {
    studio: "3D Animation & Motion Labs",
    badge: "USAGE TRANSPARENCY",
    title: "Scale compute without DevOps",
    copy: "Move seamlessly between Stripe Test Mode and studio billing workflows with deterministic Copilot explanations.",
    icon: <Zap className="h-5 w-5 text-emerald-300" />,
  },
];

const FAQ_ITEMS = [
  {
    q: "Why does RenderSure AI reject some deadlines instead of queueing them anyway?",
    a: "Accepting an impossible deadline hurts your studio most when a client delivery is on the line. Our Deadline Guarantee Engine evaluates active reservations and node parallelism upfront, rejecting infeasible timelines with exact math and the earliest achievable alternative.",
  },
  {
    q: "Does AI decide my rendering price?",
    a: "Never. Pricing is 100% deterministic integer math based on estimated GPU-minutes, resolution/sample complexity, cluster load, and lane priority. RenderSure Copilot only explains those verified line items.",
  },
  {
    q: "How does SLA protection work if hardware degrades mid-render?",
    a: "Every confirmed job is monitored against its promised delivery window. If infrastructure delays breach the lane's grace period, an SLA Case is opened and tiered compensation credits are calculated and verified against SLA Policy rules.",
  },
  {
    q: "Can I evaluate the billing & checkout flows without live credit cards?",
    a: "Yes. RenderSure AI supports both official Stripe Test Mode and a zero-credential Offline Demo Mode with simulated Checkout and HMAC-verified webhooks.",
  },
];

export function LandingPageContent() {
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="relative overflow-hidden">
      {/* HERO SECTION */}
      <section className="relative pt-12 pb-20 sm:pt-20 sm:pb-28 bg-hero-radial bg-infra-grid">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="mx-auto max-w-4xl text-center"
          >
            <motion.div variants={textReveal} custom={0} className="mb-6 flex justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-medium text-violet-200">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                <span>Render Smarter. Price Fairer. Deliver On Time.</span>
              </span>
            </motion.div>

            <motion.h1
              variants={textReveal}
              custom={0.08}
              className="type-display-xl text-[var(--text-primary)]"
            >
              Your Rendering Deadlines Deserve More Than{" "}
              <span className="bg-gradient-to-r from-violet-300 via-cyan-300 to-blue-300 bg-clip-text text-transparent">
                Guesswork.
              </span>
            </motion.h1>

            <motion.p
              variants={textReveal}
              custom={0.16}
              className="mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-[var(--text-secondary)]"
            >
              Intelligent GPU scheduling, deadline-aware pricing, and transparent usage billing
              — all in one rendering platform.
            </motion.p>

            <motion.div
              variants={textReveal}
              custom={0.24}
              className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5"
            >
              <Link href="/register" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Start Rendering
                </Button>
              </Link>
              <Link href="/dashboard" className="w-full sm:w-auto">
                <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                  Explore Live Demo
                </Button>
              </Link>
            </motion.div>

            <motion.p
              variants={textReveal}
              custom={0.32}
              className="mt-5 text-xs font-medium tracking-wide text-[var(--text-tertiary)]"
            >
              Built for studios where every frame and every deadline matters.
            </motion.p>
          </motion.div>

          {/* HERO VISUALIZATION */}
          <div className="mt-14">
            <HeroGpuRig />
          </div>
        </div>
      </section>

      {/* TRUST & PROBLEM SECTION */}
      <section className="py-20 border-t border-[var(--border-subtle)] bg-[#070B17]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 flex flex-col items-center justify-between gap-4 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4 sm:flex-row">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              Designed for Global Production Pipelines
            </span>
            <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-mono-tabular text-[var(--text-secondary)]">
              <span>VFX STUDIOS</span>
              <span className="text-slate-700">•</span>
              <span>3D ANIMATION HOUSES</span>
              <span className="text-slate-700">•</span>
              <span>ARCHVIZ AGENCIES</span>
              <span className="text-slate-700">•</span>
              <span className="text-cyan-300">99.4% DEMO SLA BENCHMARK</span>
            </div>
          </div>

          <RevealOnScroll>
            <SectionHeading
              eyebrow="Why Legacy Render Farms Fail Studios"
              title="Eliminate opaque queues, surprise bills, and silent deadline slips."
              description="RenderSure AI replaces blind job submission with deterministic infrastructure intelligence across scheduling, pricing, and usage billing."
              align="center"
            />
          </RevealOnScroll>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PROBLEM_CARDS.map((item, idx) => (
              <RevealOnScroll key={item.title} delay={idx * 0.06}>
                <Card interactive className="h-full p-6 flex flex-col justify-between gap-4">
                  <div>
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
                      {item.icon}
                    </div>
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-rose-300/85">
                      Problem: {item.problem}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[var(--border-subtle)]">
                    <p className="text-xs leading-relaxed text-emerald-300/95">
                      RenderSure: {item.solution}
                    </p>
                  </div>
                </Card>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-24 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealOnScroll>
            <SectionHeading
              eyebrow="How RenderSure Works"
              title="Four deterministic steps from scene submission to reconciled invoice."
              description="Click each stage to inspect how compute estimation, capacity reservation, and transparent metering connect."
            />
          </RevealOnScroll>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-4">
            {WORKFLOW_STEPS.map((s, idx) => {
              const active = activeStep === idx;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={cn(
                    "text-left rounded-[14px] border p-5 transition-all cursor-pointer",
                    active
                      ? "border-violet-400/55 bg-[#121A31] shadow-[var(--elevation-hover)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-bold text-cyan-300">
                      STEP {s.step}
                    </span>
                    {active && <span className="h-2 w-2 rounded-full bg-violet-400" />}
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-white">{s.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {s.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* DYNAMIC PRICING SECTION */}
      <section className="py-24 border-t border-[var(--border-subtle)] bg-[#070B17]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <RevealOnScroll>
            <SectionHeading
              eyebrow="Explainable Dynamic Pricing"
              title="Three service lanes. Zero black-box multipliers."
              description="Choose STANDARD, PRIORITY, or RUSH based on your delivery window. Adjust parameters below to preview our deterministic pricing breakdown."
            />
          </RevealOnScroll>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                lane: "STANDARD",
                mult: "1.00x Base Rate",
                buffer: "30m SLA Grace · Up to 4 GPUs",
                desc: "Ideal for overnight lookdev and flexible sequence batches.",
              },
              {
                lane: "PRIORITY",
                mult: "1.35x Lane Multiplier",
                buffer: "15m SLA Grace · Up to 8 GPUs",
                desc: "Preemptive scheduling for episodic dailies and studio milestones.",
              },
              {
                lane: "RUSH",
                mult: "1.85x Lane Multiplier",
                buffer: "5m SLA Grace · Up to 16 GPUs",
                desc: "Maximum parallelism and dedicated buffer for urgent client deliveries.",
              },
            ].map((item) => (
              <Card key={item.lane} className="p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <StatusBadge label={item.lane} />
                  <span className="font-mono-tabular text-xs font-semibold text-white">
                    {item.mult}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-secondary)]">{item.desc}</p>
                <span className="text-xs font-mono-tabular text-cyan-300">{item.buffer}</span>
              </Card>
            ))}
          </div>

          <InteractivePricingDemo />
        </div>
      </section>

      {/* GPU INFRASTRUCTURE VISUALIZATION */}
      <section className="py-24 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealOnScroll>
            <SectionHeading
              eyebrow="Simulated GPU Capacity Matrix"
              title="Real-time cluster telemetry across dedicated lanes."
              description="Inspect individual simulated GPU nodes, active workloads, deadline-reserved slots, and instant headroom."
            />
          </RevealOnScroll>

          <div className="mt-10">
            <GPUClusterVisualizer clusters={DEMO_CLUSTERS} />
            <CapacityAllocationPreviewBar />
          </div>
        </div>
      </section>

      {/* DEADLINE GUARANTEE ENGINE */}
      <section className="py-24 border-t border-[var(--border-subtle)] bg-[#070B17]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <RevealOnScroll>
            <SectionHeading
              eyebrow="Signature Differentiator"
              title="The Deadline Guarantee Engine"
              description="We mathematically verify whether your deadline is achievable before locking capacity or taking payment. Impossible deadlines are rejected clearly."
              align="center"
            />
          </RevealOnScroll>

          <InteractiveDeadlineEngineDemo />
        </div>
      </section>

      {/* TRANSPARENT BILLING */}
      <section className="py-24 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <SectionHeading
                eyebrow="Usage Billing Transparency"
                title="Pay for what you reserve. Get credited when scenes finish faster."
                description="Every Stripe Test Mode or Offline Demo invoice reconciles reserved quotes against actual metered GPU-minutes and SLA policy credits."
              />
              <ul className="space-y-3 text-sm text-[var(--text-secondary)]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  <span>Integer minor-unit accounting prevents rounding drift.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="h-4 w-4 text-violet-400 mt-0.5 shrink-0" />
                  <span>Locked quotes shield studios from platform congestion spikes.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-cyan-400 mt-0.5 shrink-0" />
                  <span>Full parity between Stripe Test Mode and Offline Demo Mode.</span>
                </li>
              </ul>
            </div>
            <div className="lg:col-span-7">
              <TransparentBillingPreviewCard />
            </div>
          </div>
        </div>
      </section>

      {/* RENDERSURE COPILOT */}
      <section className="py-24 border-t border-[var(--border-subtle)] bg-[#070B17]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <RevealOnScroll>
            <SectionHeading
              eyebrow="RenderSure Copilot"
              title="Plain-English clarity grounded in your exact telemetry."
              description="Our local deterministic assistant explains quote breakdowns, deadline rejections, and reconciled invoices — without external paid AI APIs."
            />
          </RevealOnScroll>
          <CopilotPreviewWidget />
        </div>
      </section>

      {/* USE CASES */}
      <section className="py-24 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealOnScroll>
            <SectionHeading
              eyebrow="Built for Creative Pipelines"
              title="Trusted workflows for deadline-critical production teams."
              align="center"
            />
          </RevealOnScroll>
          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {USE_CASES.map((u) => (
              <Card key={u.studio} interactive className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)]">
                    {u.icon}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-cyan-300">{u.badge}</span>
                </div>
                <div>
                  <span className="text-xs font-medium text-[var(--text-tertiary)]">{u.studio}</span>
                  <h3 className="mt-1 text-base font-semibold text-white">{u.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {u.copy}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 border-t border-[var(--border-subtle)] bg-[#070B17]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <SectionHeading title="Frequently Asked Questions" align="center" />
          <div className="mt-10 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Card key={item.q} className="overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-white hover:bg-white/[0.02] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 text-[var(--text-secondary)] shrink-0 transition-transform",
                        isOpen && "rotate-180"
                      )}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm leading-relaxed text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-3">
                      {item.a}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="py-24 border-t border-[var(--border-subtle)]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[24px] border border-violet-400/30 bg-gradient-to-br from-[#121936] via-[#0B1022] to-[#081526] px-6 py-14 text-center sm:px-12 shadow-[0_24px_80px_-20px_rgba(124,58,237,0.4)]">
            <h2 className="type-display-md text-white">
              Stop Guessing. Start Rendering With Confidence.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm sm:text-base text-[var(--text-secondary)]">
              Explore the interactive Customer Studio Portal, test the Deadline Guarantee Engine, or
              inspect the Enterprise Operations Console.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link href="/dashboard/jobs/new">
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Start Your First Render
                </Button>
              </Link>
              <Link href="/admin">
                <Button size="lg" variant="secondary">
                  Inspect Admin Ops Console
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
