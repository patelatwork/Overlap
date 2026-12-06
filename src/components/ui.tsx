"use client";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ReasonKind } from "@/lib/types";

/* ── Logo: two overlapping circles, the overlap is the accent ── */
export function Logo({ className, size = 22 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <clipPath id="lo-a">
          <circle cx="9" cy="12" r="7" />
        </clipPath>
      </defs>
      <circle cx="9" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="15" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="15" cy="12" r="7" fill="var(--accent)" clipPath="url(#lo-a)" />
    </svg>
  );
}

/* ── Button ── */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "outline" | "accent" | "danger";
  size?: "sm" | "md" | "lg";
};
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = "primary", size = "md", className, ...p },
  ref,
) {
  return (
    <button
      ref={ref}
      {...p}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-[15px]",
        variant === "primary" && "bg-ink text-paper hover:opacity-90 shadow-card",
        variant === "accent" && "bg-accent text-white hover:brightness-105 shadow-card",
        variant === "outline" && "border border-line-2 bg-card hover:bg-paper-2 text-ink",
        variant === "ghost" && "text-ink-2 hover:text-ink hover:bg-paper-2",
        variant === "danger" && "text-red hover:bg-red-soft",
        className,
      )}
    />
  );
});

/* ── Reason pills, colour-coded by kind ── */
const KIND_STYLE: Record<ReasonKind, string> = {
  school: "bg-blue-soft text-blue",
  company: "bg-accent-soft text-accent",
  sector: "bg-paper-2 text-ink-2 border border-line",
  city: "bg-paper-2 text-ink-2 border border-line",
  skill: "bg-green-soft text-green",
  stage: "bg-paper-2 text-ink-3 border border-line",
  interest: "bg-amber-soft text-amber",
  hiring: "bg-green-soft text-green",
};
const KIND_ICON: Record<ReasonKind, string> = {
  school: "🎓",
  company: "💼",
  sector: "◆",
  city: "⌖",
  skill: "⌘",
  stage: "↗",
  interest: "✦",
  hiring: "●",
};
export function ReasonPill({ kind, children, className }: { kind: ReasonKind; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap", KIND_STYLE[kind], className)}>
      <span className="text-[10px] opacity-80">{KIND_ICON[kind]}</span>
      {children}
    </span>
  );
}

/* ── Avatar: initials on a deterministic warm gradient ── */
function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
export function Avatar({ name, size = 40, className }: { name: string; size?: number; className?: string }) {
  const h = hash(name);
  const hues = [18, 28, 210, 160, 265, 340, 45, 190];
  const a = hues[h % hues.length];
  const b = hues[(h >> 3) % hues.length];
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return (
    <div
      className={cn("shrink-0 rounded-full grid place-items-center font-medium text-white ring-2 ring-card", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, hsl(${a} 70% 58%), hsl(${b} 60% 42%))`,
      }}
    >
      {initials}
    </div>
  );
}

/* ── Score ring ── */
export function ScoreRing({ score, size = 44 }: { score: number; size?: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const color = score >= 70 ? "var(--accent)" : score >= 45 ? "var(--blue)" : "var(--ink-3)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="3" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-[12px] font-semibold tabular-nums">{score}</span>
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("font-mono text-[11px] uppercase tracking-[0.14em] text-ink-3", className)}>{children}</div>;
}

export function Chip({
  children,
  onRemove,
  className,
  tone = "default",
}: {
  children: ReactNode;
  onRemove?: () => void;
  className?: string;
  tone?: "default" | "accent" | "blue";
}) {
  return (
    <span
      className={cn(
        "group inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px]",
        tone === "default" && "border-line bg-card",
        tone === "accent" && "border-accent/30 bg-accent-soft text-accent",
        tone === "blue" && "border-blue/30 bg-blue-soft text-blue",
        className,
      )}
    >
      {children}
      {onRemove && (
        <button onClick={onRemove} className="text-ink-3 hover:text-red -mr-1 px-0.5" aria-label="Remove">
          ×
        </button>
      )}
    </span>
  );
}
