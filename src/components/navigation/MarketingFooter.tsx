import React from "react";
import Link from "next/link";
import { RenderSureLogo } from "@/components/shared/RenderSureLogo";

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Deadline Guarantee Engine", href: "/how-it-works" },
      { label: "Dynamic Pricing Lanes", href: "/pricing" },
      { label: "GPU Capacity Explorer", href: "/capacity" },
      { label: "SLA Credit Protection", href: "/sla-protection" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "Customer Studio Portal", href: "/dashboard" },
      { label: "Admin Operations Console", href: "/admin" },
      { label: "New Render Feasibility", href: "/dashboard/jobs/new" },
      { label: "RenderSure Copilot", href: "/dashboard/assistant" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About RenderSure AI", href: "/about" },
      { label: "Studio Onboarding", href: "/register" },
      { label: "Operator Sign In", href: "/login" },
      { label: "Demo Control Center", href: "/admin/demo-center" },
    ],
  },
  {
    title: "Documentation & Contact",
    links: [
      { label: "Architecture Specs (Phase 1)", href: "/about" },
      { label: "Stripe Test & Offline Mode", href: "/dashboard/billing" },
      { label: "Contact: Demo Inquiries Placeholder", href: "/about" },
      { label: "Terms & SLA Policy (Placeholder)", href: "/sla-protection" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[#04060D]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <RenderSureLogo href="/" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[var(--text-secondary)]">
              Render Smarter. Price Fairer. Deliver On Time. Deterministic GPU scheduling and
              transparent usage billing for international VFX and 3D studios.
            </p>
            <p className="mt-4 text-xs text-[var(--text-tertiary)]">
              Phase 2 Frontend Preview · All metrics & telemetry shown are local demonstration data.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-4">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  {col.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-tertiary)] sm:flex-row sm:items-center">
          <p>© 2026 RenderSure AI (Local Preview Build). Legal & privacy terms placeholder.</p>
          <p className="font-mono-tabular">Zero-Budget Localhost Architecture · Stripe Test / Offline Demo Ready</p>
        </div>
      </div>
    </footer>
  );
}
