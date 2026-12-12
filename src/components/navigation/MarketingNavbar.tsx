"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { RenderSureLogo } from "@/components/shared/RenderSureLogo";
import { Button } from "@/components/ui/Button";
import { scaleIn, slideIn } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

const PLATFORM_LINKS = [
  { href: "/how-it-works", label: "How It Works", desc: "4-stage deterministic pipeline" },
  { href: "/capacity", label: "Live Capacity", desc: "Simulated GPU cluster matrix" },
  { href: "/about", label: "Platform Architecture", desc: "Zero-guesswork infrastructure thesis" },
];

const NAV_LINKS = [
  { href: "/how-it-works", label: "How It Works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/capacity", label: "Infrastructure" },
  { href: "/sla-protection", label: "SLA Protection" },
];

export function MarketingNavbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [platformOpen, setPlatformOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const closeMenus = () => {
    setMobileOpen(false);
    setPlatformOpen(false);
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-all duration-300",
        scrolled
          ? "bg-[#060913]/88 backdrop-blur-md border-b border-[var(--border-subtle)] shadow-[0_8px_32px_rgba(0,0,0,0.45)]"
          : "bg-transparent border-b border-transparent"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <RenderSureLogo href="/" />

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
          <div
            className="relative"
            onMouseEnter={() => setPlatformOpen(true)}
            onMouseLeave={() => setPlatformOpen(false)}
          >
            <button
              type="button"
              aria-expanded={platformOpen}
              onClick={() => setPlatformOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <span>Platform</span>
              <ChevronDown
                className={cn("h-3.5 w-3.5 transition-transform", platformOpen && "rotate-180")}
              />
            </button>
            <AnimatePresence>
              {platformOpen && (
                <motion.div
                  variants={scaleIn}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="absolute left-0 top-full mt-1 w-64 rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-2 shadow-[var(--elevation-modal)]"
                >
                  {PLATFORM_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMenus}
                      className="block rounded-[10px] px-3 py-2.5 hover:bg-white/5 transition-colors"
                    >
                      <span className="block text-sm font-medium text-[var(--text-primary)]">
                        {item.label}
                      </span>
                      <span className="block text-xs text-[var(--text-tertiary)]">{item.desc}</span>
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "text-[var(--text-primary)] bg-white/5"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="hidden lg:flex items-center gap-3">
          <Link
            href="/dashboard"
            className="text-xs font-medium text-cyan-300 hover:text-cyan-200 px-2.5 py-1.5 rounded-lg border border-cyan-400/20 bg-cyan-500/10 transition-colors"
          >
            Demo Portal
          </Link>
          <Link
            href="/login"
            className="px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            Log In
          </Link>
          <Link href="/register">
            <Button size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              Start Rendering
            </Button>
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            variants={slideIn("right")}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="lg:hidden border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-4 pb-6 pt-3 shadow-2xl"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMenus}
                  className={cn(
                    "rounded-[10px] px-3.5 py-2.5 text-sm font-medium transition-colors",
                    pathname === link.href
                      ? "bg-violet-500/15 text-white"
                      : "text-[var(--text-secondary)] hover:bg-white/5 hover:text-white"
                  )}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/about"
                onClick={closeMenus}
                className="rounded-[10px] px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-white/5 hover:text-white"
              >
                Platform & Architecture
              </Link>
              <Link
                href="/dashboard"
                onClick={closeMenus}
                className="rounded-[10px] px-3.5 py-2.5 text-sm font-medium text-cyan-300 hover:bg-cyan-500/10"
              >
                Explore Customer Demo Dashboard
              </Link>
              <Link
                href="/admin"
                onClick={closeMenus}
                className="rounded-[10px] px-3.5 py-2.5 text-sm font-medium text-amber-300 hover:bg-amber-500/10"
              >
                Explore Admin Ops Console
              </Link>
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2.5 pt-4 border-t border-[var(--border-subtle)]">
              <Link href="/login" className="w-full">
                <Button variant="secondary" className="w-full">
                  Log In
                </Button>
              </Link>
              <Link href="/register" className="w-full">
                <Button className="w-full">Start Rendering</Button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
