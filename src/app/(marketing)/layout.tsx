import React from "react";
import { MarketingNavbar } from "@/components/navigation/MarketingNavbar";
import { MarketingFooter } from "@/components/navigation/MarketingFooter";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)]">
      <MarketingNavbar />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
