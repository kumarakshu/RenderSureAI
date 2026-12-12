"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight } from "lucide-react";
import { RenderSureLogo } from "@/components/shared/RenderSureLogo";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";

function sanitizeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "Authentication failed.");
        return;
      }

      pushToast({
        tone: "success",
        title: `Welcome back, ${data.user.fullName}`,
        description: `Signed in as ${data.user.role}`,
      });

      const nextPath = sanitizeNextPath(searchParams.get("next"));
      const destination =
        nextPath &&
        !(nextPath.startsWith("/admin") && data.redirectTo === "/dashboard")
          ? nextPath
          : data.redirectTo;

      router.push(destination);
      router.refresh();
    } catch {
      setErrorMsg("Unable to reach authentication server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] bg-hero-radial bg-infra-grid flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <RenderSureLogo href="/" />
          <DemoDataBadge label="SQLite + scrypt Auth" />
        </div>

        <Card className="p-6 sm:p-8 space-y-6 border-[var(--border-default)]">
          <div>
            <h1 className="type-page-title text-white">Sign in to RenderSure AI</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Access your Studio Rendering Portal or Enterprise Operations Console.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@studio.com"
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {submitting ? "Verifying Credentials..." : "Sign In"}
            </Button>
          </form>

          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2.5">
            <span className="block text-[11px] uppercase tracking-wider text-[var(--text-tertiary)]">
              Local Seed Demo Autofill (Real DB Auth)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fillDemo("maya@nebulavfx.demo", "RenderSure!Studio2026")}
              >
                Studio Owner
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fillDemo("elena.ops@rendersure.demo", "RenderSure!Ops2026")}
              >
                Admin Operator
              </Button>
            </div>
          </div>
        </Card>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          New studio?{" "}
          <Link href="/register" className="text-cyan-300 hover:underline font-medium">
            Create studio workspace
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
      <LoginFormContent />
    </Suspense>
  );
}
