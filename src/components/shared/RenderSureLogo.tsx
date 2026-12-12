import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function RenderSureLogo({
  href = "/",
  compact = false,
  className,
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span className="relative flex h-8 w-8 items-center justify-center rounded-[9px] border border-violet-400/35 bg-gradient-to-br from-violet-600/30 via-[#0D1323] to-cyan-500/25 shadow-[0_0_20px_-4px_rgba(124,58,237,0.6)]">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-white"
        >
          <path
            d="M12 2.5L20 7.1V16.9L12 21.5L4 16.9V7.1L12 2.5Z"
            stroke="url(#rs-logo-grad)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M12 7L16.5 9.6V14.4L12 17L7.5 14.4V9.6L12 7Z"
            fill="url(#rs-logo-fill)"
            fillOpacity="0.28"
            stroke="#22D3EE"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1.6" fill="#F8FAFC" />
          <defs>
            <linearGradient id="rs-logo-grad" x1="4" y1="2.5" x2="20" y2="21.5" gradientUnits="userSpaceOnUse">
              <stop stopColor="#8B5CF6" />
              <stop offset="1" stopColor="#22D3EE" />
            </linearGradient>
            <linearGradient id="rs-logo-fill" x1="7.5" y1="7" x2="16.5" y2="17" gradientUnits="userSpaceOnUse">
              <stop stopColor="#7C3AED" />
              <stop offset="1" stopColor="#06B6D4" />
            </linearGradient>
          </defs>
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
            RenderSure <span className="text-cyan-400 font-semibold">AI</span>
          </span>
          <span className="text-[10px] font-medium tracking-wider text-[var(--text-tertiary)] uppercase mt-0.5">
            Compute Guarantee
          </span>
        </span>
      )}
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} className="inline-flex items-center focus-visible:rounded-lg">
      {content}
    </Link>
  );
}
