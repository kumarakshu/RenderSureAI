"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { slideIn } from "@/lib/animations/presets";
import { cn } from "@/lib/utils/cn";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: "info" | "success" | "warning" | "error";
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((t) => {
            const tone = t.tone ?? "info";
            const icon =
              tone === "success" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : tone === "warning" || tone === "error" ? (
                <AlertTriangle
                  className={cn(
                    "h-4 w-4 shrink-0",
                    tone === "error" ? "text-rose-400" : "text-amber-400"
                  )}
                />
              ) : (
                <Info className="h-4 w-4 text-cyan-400 shrink-0" />
              );

            return (
              <motion.div
                key={t.id}
                variants={slideIn("right")}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="pointer-events-auto relative overflow-hidden rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5 shadow-[var(--elevation-modal)]"
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">{icon}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">{t.title}</p>
                    {t.description && (
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {t.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => dismiss(t.id)}
                    className="rounded-md p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      pushToast: () => undefined,
    };
  }
  return ctx;
}
