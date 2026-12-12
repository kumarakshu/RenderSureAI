import React from "react";
import Link from "next/link";
import { RenderSureLogo } from "@/components/shared/RenderSureLogo";

const FOOTER_GROUPS = [
  {
    title: "Platform",
    links: [
      { label: "How It Works", href: "/how-it-works" },
      { label: "Pricing", href: "/pricing" },
      { label: "Infrastructure", href: "/capacity" },
      { label: "SLA Protection", href: "/sla-protection" },
    ],
  },
  {
    title: "Workspaces",
    links: [
      { label: "Customer Portal", href: "/dashboard" },
      { label: "Admin Console", href: "/admin" },
      { label: "Log In", href: "/login" },
      { label: "Get Started", href: "/register" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] glass-surface">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2.5 max-w-xs">
            <RenderSureLogo href="/" />
            <p className="text-xs text-[var(--text-secondary)]">
              Render Smarter. Price Fairer. Deliver On Time.
            </p>
          </div>

          <div className="flex gap-12">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">{group.title}</h3>
                <ul className="space-y-1.5">
                  {group.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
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

        <div className="mt-8 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-5 text-[11px] text-[var(--text-tertiary)] sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 RenderSure AI</p>
          <p className="font-mono-tabular">Simulated GPU Execution · Test Mode & Offline Demo Ready</p>
        </div>
      </div>
    </footer>
  );
}
