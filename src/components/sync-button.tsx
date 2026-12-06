"use client";
import { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, HardDrive, Loader2, Copy, Check } from "lucide-react";
import { useSyncStatus } from "@/lib/sync";
import { restoreLink } from "@/lib/workspace";
import { cn } from "@/lib/cn";

const LABEL = {
  starting: "Connecting…",
  syncing: "Saving…",
  synced: "Saved to cloud",
  offline: "Offline · saved on this device",
  local: "Saved on this device",
} as const;

/** Cloud status in the nav, with the private restore link for opening this workspace on another device. */
export function SyncButton() {
  const { mode } = useSyncStatus();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const Icon = mode === "syncing" || mode === "starting" ? Loader2 : mode === "synced" ? Cloud : mode === "offline" ? CloudOff : HardDrive;
  const cloud = mode === "synced" || mode === "syncing" || mode === "offline";

  async function copy() {
    await navigator.clipboard.writeText(restoreLink());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn("h-8 flex items-center gap-1.5 rounded-full px-2.5 text-[12.5px] text-ink-3 hover:text-ink hover:bg-paper-2", mode === "offline" && "text-amber")}
        aria-label={LABEL[mode]}
        title={LABEL[mode]}
      >
        <Icon size={15} className={cn((mode === "syncing" || mode === "starting") && "animate-spin")} />
        <span className="hidden lg:inline">{LABEL[mode]}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-50 w-[320px] card p-4 shadow-lift bg-paper text-[13px]">
          {cloud ? (
            <>
              <div className="font-medium">Your work is backed up</div>
              <p className="text-ink-2 mt-1">
                Profile, drafts, sent emails, pipeline and meetings are saved to the cloud as you go. No account needed: this browser holds a private key to
                your workspace.
              </p>
              <div className="mt-3 text-[11.5px] text-ink-3">Restore link · open it on another device, or after clearing your browser</div>
              <button onClick={copy} className="mt-1.5 w-full flex items-center justify-between gap-2 rounded-lg border border-line px-3 h-9 hover:border-ink-3">
                <span className="font-mono text-[11.5px] truncate">…/restore#••••••••••••</span>
                {copied ? <Check size={14} className="text-green" /> : <Copy size={14} />}
              </button>
              <p className="text-[11.5px] text-ink-3 mt-2">Treat it like a password: anyone with the link can open your workspace.</p>
            </>
          ) : (
            <>
              <div className="font-medium">Saved in this browser</div>
              <p className="text-ink-2 mt-1">
                Everything stays on this device and survives closing the tab. This deployment has no cloud database, so clearing browser data or switching
                devices starts fresh.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
