"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowLeftRight,
  Bell,
  Bot,
  ChevronLeft,
  ChevronRight,
  Cpu,
  CreditCard,
  FileCheck2,
  FileText,
  FlaskConical,
  Gauge,
  LayoutDashboard,
  Layers,
  ListChecks,
  LogOut,
  Menu,
  PlusCircle,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  User,
  Users,
  X,
} from "lucide-react";
import { RenderSureLogo } from "@/components/shared/RenderSureLogo";
import { Breadcrumb, type BreadcrumbItem } from "@/components/ui/Breadcrumb";
import { SearchInput } from "@/components/ui/SearchInput";
import { Dropdown } from "@/components/ui/Dropdown";
import { DemoDataBadge, OpsConsoleBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { useSessionUser } from "@/components/auth/SessionProvider";
import { scaleIn, slideIn, SPRING_TACTILE } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
}

interface NotificationPreview {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export const CUSTOMER_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: "/dashboard/jobs", label: "Rendering Jobs", icon: <Layers className="h-4 w-4" /> },
  { href: "/dashboard/jobs/new", label: "New Rendering Job", icon: <PlusCircle className="h-4 w-4" /> },
  { href: "/dashboard/quotes", label: "Quotes", icon: <FileCheck2 className="h-4 w-4" /> },
  { href: "/dashboard/usage", label: "Usage", icon: <Activity className="h-4 w-4" /> },
  { href: "/dashboard/billing", label: "Billing", icon: <CreditCard className="h-4 w-4" /> },
  { href: "/dashboard/invoices", label: "Invoices", icon: <Receipt className="h-4 w-4" /> },
  { href: "/dashboard/sla", label: "SLA Protection", icon: <ShieldCheck className="h-4 w-4" /> },
  { href: "/dashboard/assistant", label: "RenderSure Copilot", icon: <Bot className="h-4 w-4" /> },
  { href: "/dashboard/notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  { href: "/dashboard/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Overview", icon: <Gauge className="h-4 w-4" /> },
  { href: "/admin/infrastructure", label: "GPU Infrastructure", icon: <Activity className="h-4 w-4" /> },
  { href: "/admin/clusters", label: "Clusters", icon: <Cpu className="h-4 w-4" /> },
  { href: "/admin/queue", label: "Job Queue", icon: <ListChecks className="h-4 w-4" /> },
  { href: "/admin/customers", label: "Customers", icon: <Users className="h-4 w-4" /> },
  { href: "/admin/pricing", label: "Pricing Rules", icon: <SlidersHorizontal className="h-4 w-4" /> },
  { href: "/admin/billing", label: "Billing", icon: <CreditCard className="h-4 w-4" /> },
  { href: "/admin/invoices", label: "Invoices", icon: <FileText className="h-4 w-4" /> },
  { href: "/admin/sla", label: "SLA Monitoring", icon: <ShieldCheck className="h-4 w-4" /> },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: <ScrollText className="h-4 w-4" /> },
  { href: "/admin/demo-center", label: "Demo Center", icon: <FlaskConical className="h-4 w-4" /> },
  { href: "/admin/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function WorkspaceShell({
  mode,
  children,
}: {
  mode: "customer" | "admin";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const sessionUser = useSessionUser();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<NotificationPreview[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(
    sessionUser?.unreadNotifications ?? 0
  );

  useEffect(() => {
    if (!notifOpen) return;
    fetch("/api/notifications", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.notifications) {
          setRecentNotifs(data.notifications.slice(0, 4));
          setUnreadCount(data.unreadCount ?? 0);
        }
      })
      .catch(() => undefined);
  }, [notifOpen]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navItems = useMemo(() => {
    const base = mode === "admin" ? ADMIN_NAV_ITEMS : CUSTOMER_NAV_ITEMS;
    if (mode === "customer" && unreadCount > 0) {
      return base.map((item) =>
        item.href === "/dashboard/notifications"
          ? { ...item, badge: String(unreadCount) }
          : item
      );
    }
    return base;
  }, [mode, unreadCount]);

  const filteredNav = useMemo(() => {
    if (!searchQuery.trim()) return navItems;
    const q = searchQuery.toLowerCase();
    return navItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [navItems, searchQuery]);

  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    const parts = pathname.split("/").filter(Boolean);
    const rootLabel = mode === "admin" ? "Admin Ops" : "Studio Portal";
    const rootHref = mode === "admin" ? "/admin" : "/dashboard";
    if (parts.length <= 1) return [{ label: rootLabel }];

    return [
      { label: rootLabel, href: rootHref },
      ...parts.slice(1).map((segment, idx) => {
        const href = "/" + parts.slice(0, idx + 2).join("/");
        const formatted = segment
          .replaceAll("-", " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());
        return {
          label: formatted,
          href: idx < parts.length - 2 ? href : undefined,
        };
      }),
    ];
  }, [pathname, mode]);

  const isRouteActive = (href: string) => {
    if (href === "/dashboard" || href === "/admin") {
      return pathname === href || (href === "/admin" && pathname === "/admin/overview");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const displayName = sessionUser?.fullName ?? (mode === "admin" ? "Operator" : "Studio User");
  const companyLabel = sessionUser?.companyName ?? "RenderSure Workspace";
  const currencyLabel = sessionUser?.companyCurrency ?? "USD";
  const canSwitchToAdmin =
    sessionUser?.role === "ADMIN_OPERATOR" || sessionUser?.role === "SUPER_ADMIN";

  const renderNavList = (onItemClick?: () => void) => (
    <nav
      aria-label={mode === "admin" ? "Admin navigation" : "Studio navigation"}
      className="flex-1 space-y-1 px-2.5 py-3 overflow-y-auto"
    >
      {filteredNav.map((item) => {
        const active = isRouteActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onItemClick}
            className={cn(
              "relative flex items-center justify-between gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "text-white"
                : "text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04]"
            )}
          >
            {active && (
              <motion.span
                layoutId={`sidebar-pill-${mode}`}
                transition={SPRING_TACTILE}
                className="absolute inset-0 rounded-[10px] border border-violet-400/35 bg-violet-500/15"
              />
            )}
            <span className="relative z-10 flex items-center gap-2.5 min-w-0">
              <span
                className={cn(
                  "shrink-0",
                  active ? "text-cyan-300" : "text-[var(--text-tertiary)]"
                )}
              >
                {item.icon}
              </span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && item.badge && (
              <span className="relative z-10 rounded-full bg-cyan-500/20 border border-cyan-400/30 px-1.5 py-0.2 text-[10px] font-mono-tabular text-cyan-200">
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col border-r border-[var(--border-subtle)] bg-[#080C18] shrink-0 transition-all duration-200 sticky top-0 h-screen",
          collapsed ? "w-[74px]" : "w-[252px]"
        )}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-[var(--border-subtle)]">
          <RenderSureLogo href="/" compact={collapsed} />
          <button
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-[var(--text-tertiary)] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {!collapsed && (
          <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
            {mode === "admin" ? (
              <div className="flex items-center justify-between">
                <OpsConsoleBadge />
                <span className="text-[11px] font-mono-tabular text-emerald-300">
                  {sessionUser?.role ?? "ADMIN"}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-white truncate">
                    {companyLabel}
                  </span>
                  <span className="block text-[11px] text-[var(--text-tertiary)]">
                    {sessionUser?.role ?? "CUSTOMER"} · {currencyLabel}
                  </span>
                </div>
                <DemoDataBadge label="Auth Live" />
              </div>
            )}
          </div>
        )}

        {renderNavList()}

        {canSwitchToAdmin && (
          <div className="border-t border-[var(--border-subtle)] p-3">
            <Link
              href={mode === "admin" ? "/dashboard" : "/admin"}
              className="flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-elevated)] transition-colors"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              {!collapsed && (
                <span>
                  {mode === "admin" ? "Switch to Studio View" : "Switch to Admin Ops"}
                </span>
              )}
            </Link>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-[#04060D]/80 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              variants={slideIn("left")}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#080C18] border-r border-[var(--border-default)] h-full"
            >
              <div className="flex h-16 items-center justify-between px-4 border-b border-[var(--border-subtle)]">
                <RenderSureLogo href="/" />
                <button
                  type="button"
                  aria-label="Close sidebar"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNavList(() => setMobileOpen(false))}
              {canSwitchToAdmin && (
                <div className="border-t border-[var(--border-subtle)] p-3">
                  <Link
                    href={mode === "admin" ? "/dashboard" : "/admin"}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-white"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5 text-cyan-300" />
                    <span>
                      {mode === "admin" ? "Switch to Studio View" : "Switch to Admin Ops"}
                    </span>
                  </Link>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[#060913]/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation drawer"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-white cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:block truncate">
              <Breadcrumb items={breadcrumbs} />
            </div>
            {mode === "admin" && (
              <div className="hidden md:block">
                <StatusBadge label="HEALTHY" pulse />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-40 sm:w-56">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Filter menu..."
                shortcutHint="⌘K"
              />
            </div>

            <div className="hidden md:flex">
              <DemoDataBadge label="Offline Demo Mode" />
            </div>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                aria-label="Toggle notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((v) => !v)}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-cyan-400 ring-2 ring-[#060913]" />
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    variants={scaleIn}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="absolute right-0 mt-2 w-80 rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 shadow-[var(--elevation-modal)] z-50"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                      <span className="text-xs font-semibold text-white">
                        Notifications ({unreadCount} unread)
                      </span>
                      <Link
                        href={mode === "admin" ? "/admin/sla" : "/dashboard/notifications"}
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] text-cyan-300 hover:underline"
                      >
                        View all
                      </Link>
                    </div>
                    <div className="space-y-2">
                      {recentNotifs.length === 0 ? (
                        <p className="text-xs text-[var(--text-tertiary)] py-2">
                          No recent notifications.
                        </p>
                      ) : (
                        recentNotifs.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-[10px] bg-[var(--bg-surface)] p-2.5 border border-[var(--border-subtle)]"
                          >
                            <p className="text-xs font-medium text-white">{n.title}</p>
                            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                              {n.message}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown */}
            <Dropdown
              trigger={
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500/25 border border-violet-400/40 text-[11px] font-bold text-violet-200">
                    {getInitials(displayName)}
                  </span>
                  <span className="hidden sm:inline text-xs font-medium text-white">
                    {displayName}
                  </span>
                </span>
              }
              items={[
                {
                  id: "profile",
                  label: mode === "admin" ? "System Settings" : "Profile & Sessions",
                  description: sessionUser?.email ?? "",
                  icon: <User className="h-4 w-4" />,
                  onSelect: () =>
                    router.push(mode === "admin" ? "/admin/settings" : "/dashboard/profile"),
                },
                ...(canSwitchToAdmin
                  ? [
                      {
                        id: "switch",
                        label:
                          mode === "admin"
                            ? "Open Customer Portal"
                            : "Open Admin Ops Console",
                        description: "Switch workspace view",
                        icon: <ArrowLeftRight className="h-4 w-4" />,
                        onSelect: () =>
                          router.push(mode === "admin" ? "/dashboard" : "/admin"),
                      },
                    ]
                  : []),
                {
                  id: "logout",
                  label: "Sign Out",
                  icon: <LogOut className="h-4 w-4" />,
                  danger: true,
                  onSelect: handleLogout,
                },
              ]}
            />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
