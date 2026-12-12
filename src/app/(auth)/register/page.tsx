"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight } from "lucide-react";
import { RenderSureLogo } from "@/components/shared/RenderSureLogo";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { DemoDataBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";

export default function RegisterPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [studioType, setStudioType] = useState("VFX");
  const [defaultCurrency, setDefaultCurrency] = useState("USD");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          companyName,
          studioType,
          defaultCurrency,
          password,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "Registration failed.");
        return;
      }

      pushToast({
        tone: "success",
        title: "Studio Workspace Created",
        description: `Signed in as ${data.user.companyName}`,
      });
      router.push(data.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setErrorMsg("Unable to reach registration server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] bg-hero-radial bg-infra-grid flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <RenderSureLogo href="/" />
          <DemoDataBadge label="SQLite + scrypt Auth" />
        </div>

        <Card className="p-6 sm:p-8 space-y-5 border-[var(--border-default)]">
          <div>
            <h1 className="type-page-title text-white">Create Your Studio Workspace</h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Onboard your VFX, 3D animation, or ArchViz studio securely.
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  Work Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@studio.com"
                  className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-company" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Company / Studio Name
              </label>
              <input
                id="reg-company"
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Apex Frame Studios"
                className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-type" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  Studio Focus
                </label>
                <select
                  id="reg-type"
                  value={studioType}
                  onChange={(e) => setStudioType(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white"
                >
                  <option value="VFX">VFX Studio</option>
                  <option value="ANIMATION">3D Animation</option>
                  <option value="ARCHVIZ">ArchViz Agency</option>
                  <option value="CREATIVE">Creative Production</option>
                </select>
              </div>
              <div>
                <label htmlFor="reg-currency" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  Billing Currency
                </label>
                <select
                  id="reg-currency"
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-pass" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  Password (10+ chars, Aa1)
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-confirm" className="block text-xs text-[var(--text-secondary)] mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-10 w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-inset)] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {submitting ? "Creating Studio Workspace..." : "Create Studio Account"}
            </Button>
          </form>
        </Card>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          Already registered?{" "}
          <Link href="/login" className="text-cyan-300 hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
