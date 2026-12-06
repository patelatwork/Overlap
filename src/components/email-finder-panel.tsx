"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Check, Loader2, Mail, RefreshCw, X, Info } from "lucide-react";
import type { EmailCheck } from "@/lib/email-finder";
import { cn } from "@/lib/cn";

export function EmailFinderPanel({ founderId, initial }: { founderId: string; initial?: EmailCheck }) {
  const [data, setData] = useState<EmailCheck | undefined>(initial);
  const [running, setRunning] = useState(false);
  const [shown, setShown] = useState(initial ? 99 : 0);

  async function rerun() {
    setRunning(true);
    setShown(0);
    try {
      const r = await fetch(`/api/email-check?founder=${founderId}`);
      const j: EmailCheck = await r.json();
      setData(j);
      for (let i = 1; i <= j.steps.length; i++) {
        await new Promise((r) => setTimeout(r, 260));
        setShown(i);
      }
    } finally {
      setRunning(false);
    }
  }

  const best = data?.best;
  const conf = best?.confidence ?? 0;
  return (
    <div className="rounded-xl border border-line bg-paper/40 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Mail size={15} className="text-ink-3" /> Founder email
        </div>
        <button onClick={rerun} disabled={running} className="flex items-center gap-1.5 text-[12px] text-ink-3 hover:text-ink disabled:opacity-50">
          {running ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} Re-run live
        </button>
      </div>
      {best && (
        <div className="mt-3 flex items-center gap-3">
          <code className="font-mono text-[13.5px] bg-card border border-line rounded-md px-2 py-1">{best.email}</code>
          <div className="flex-1">
            <div className="h-1.5 rounded-full bg-line overflow-hidden">
              <motion.div className={cn("h-full rounded-full", conf >= 80 ? "bg-green" : conf >= 55 ? "bg-amber" : "bg-red")} initial={{ width: 0 }} animate={{ width: `${conf}%` }} transition={{ duration: 0.8 }} />
            </div>
          </div>
          <span className="font-mono text-[12px] tabular-nums text-ink-2">{conf}%</span>
        </div>
      )}
      <div className="mt-3 space-y-1">
        {data?.steps.map((s, i) => (
          <motion.div key={s.label} initial={false} animate={{ opacity: i < shown ? 1 : 0.25 }} className="flex items-start gap-2 text-[12.5px]">
            <span className="mt-0.5">
              {i >= shown && running ? <Loader2 size={12} className="animate-spin text-ink-3" /> : s.label.startsWith("SMTP") ? <Info size={12} className="text-ink-3" /> : s.ok ? <Check size={12} className="text-green" /> : <X size={12} className="text-amber" />}
            </span>
            <span className="text-ink-2 w-36 shrink-0">{s.label}</span>
            <span className="text-ink-3">{s.detail}</span>
          </motion.div>
        ))}
      </div>
      {data && data.candidates.length > 1 && (
        <details className="mt-3 text-[12px]">
          <summary className="cursor-pointer text-ink-3 hover:text-ink">Other candidates ({data.candidates.length - 1})</summary>
          <div className="mt-2 space-y-1">
            {data.candidates.slice(1, 6).map((c) => (
              <div key={c.email} className="flex justify-between font-mono text-ink-2">
                <span>{c.email}</span>
                <span className="text-ink-3">{c.confidence}%</span>
              </div>
            ))}
          </div>
        </details>
      )}
      <p className="mt-3 text-[11.5px] text-ink-3 leading-relaxed">
        Sandbox: emails go to <b>your own inbox</b>, never to this founder. Confidence is capped until a mailbox-level check runs.
      </p>
    </div>
  );
}
