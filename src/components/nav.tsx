"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun, Command } from "lucide-react";
import { SyncButton } from "./sync-button";
import { Logo } from "./ui";
import { actions, useAppState } from "@/lib/store";
import { cn } from "@/lib/cn";

const STEPS = [
  { href: "/onboard", label: "You", n: 1 },
  { href: "/people", label: "People", n: 2 },
  { href: "/review", label: "Review", n: 3 },
  { href: "/track", label: "Track", n: 4 },
  { href: "/calendar", label: "Calendar", n: 5 },
];

export function Nav() {
  const path = usePathname();
  const theme = useAppState((s) => s.theme);
  const queued = useAppState((s) => new Set([...s.shortlist, ...Object.values(s.drafts).filter((d) => d.status === "drafted").map((d) => d.founderId)]).size);
  const sent = useAppState((s) => Object.values(s.drafts).filter((d) => d.status !== "drafted").length);
  const calls = useAppState((s) => Object.keys(s.meetings).length);
  const badge = (href: string) => (href === "/review" ? queued || null : href === "/track" ? sent || null : href === "/calendar" ? calls || null : null);

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-paper/75 border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 h-14 flex items-center gap-6">
        <Link href="/" className="flex items-center gap-2 font-display text-[22px] leading-none">
          <Logo /> Overlap
        </Link>
        <nav className="hidden md:flex items-center gap-1 ml-4">
          {STEPS.map((s) => {
            const active = path.startsWith(s.href);
            const b = badge(s.href);
            return (
              <Link
                key={s.href}
                href={s.href}
                className={cn(
                  "relative flex items-center gap-2 rounded-full px-3 h-8 text-[13.5px] transition-colors",
                  active ? "bg-ink text-paper" : "text-ink-2 hover:text-ink hover:bg-paper-2",
                )}
              >
                <span className={cn("font-mono text-[10.5px]", active ? "text-paper/60" : "text-ink-3")}>0{s.n}</span>
                {s.label}
                {b ? (
                  <span className={cn("ml-0.5 rounded-full px-1.5 text-[10.5px] font-mono", active ? "bg-paper/20" : "bg-accent text-white")}>
                    {b}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <SyncButton />
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("open-cmdk"))}
            className="hidden sm:flex items-center gap-2 h-8 rounded-full border border-line px-3 text-[12.5px] text-ink-3 hover:text-ink hover:border-line-2"
          >
            <Command size={13} /> Search <kbd>Ctrl K</kbd>
          </button>
          <button onClick={actions.toggleTheme} className="h-8 w-8 grid place-items-center rounded-full text-ink-2 hover:bg-paper-2" aria-label="Toggle theme">
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}
