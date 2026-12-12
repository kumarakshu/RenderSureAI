"use client";

import React, { useState } from "react";
import { Bot, Send } from "lucide-react";
import { Card, PageHeading } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";

interface CopilotReply {
  intent: string;
  answer: string;
  facts: string[];
}

const QUICK_PROMPTS = [
  "Explain my latest quote",
  "Check deadlines & SLA status",
  "Summarize pending invoices",
  "Check GPU capacity",
];

export default function DashboardAssistantPage() {
  const { pushToast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ q: string; reply: CopilotReply }>>([]);

  const askCopilot = async (text: string) => {
    const clean = text.trim();
    if (clean.length < 2) return;
    setLoading(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: clean }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast({ tone: "error", title: json?.error?.message ?? "Request failed" });
        return;
      }
      setMessages((prev) => [...prev, { q: clean, reply: json }]);
      setPrompt("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeading title="RenderSure Copilot" />

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={loading}
            onClick={() => void askCopilot(p)}
            className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-violet)] transition-colors cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      <Card className="flex flex-col min-h-[380px] overflow-hidden">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[480px]">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-2">
              <Bot className="h-7 w-7 text-[var(--accent-violet)]" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Ask about your jobs, quotes, deadlines, or invoices.
              </p>
            </div>
          ) : (
            messages.map((item, idx) => (
              <div key={idx} className="space-y-2.5">
                <div className="flex justify-end">
                  <div className="rounded-[12px] bg-[var(--accent-violet-soft)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] max-w-[80%]">
                    {item.q}
                  </div>
                </div>
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-solid)] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--accent-violet)]">
                      Copilot
                    </span>
                    <StatusBadge label={item.reply.intent} />
                  </div>
                  <p className="text-[13px] leading-relaxed text-[var(--text-primary)]">
                    {item.reply.answer}
                  </p>
                  {item.reply.facts.length > 0 && (
                    <ul className="space-y-1 pt-2 border-t border-[var(--border-subtle)] text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                      {item.reply.facts.map((f, i) => (
                        <li key={i}>• {f}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askCopilot(prompt);
          }}
          className="border-t border-[var(--border-subtle)] p-3 flex gap-2 bg-[var(--bg-elevated)]/40"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a question..."
            className="flex-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-solid)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
          <Button
            type="submit"
            disabled={loading || prompt.trim().length < 2}
            rightIcon={<Send className="h-3.5 w-3.5" />}
          >
            Send
          </Button>
        </form>
      </Card>
    </div>
  );
}
