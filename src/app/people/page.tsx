"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, Check, Plus, Search, SlidersHorizontal } from "lucide-react";
import { Nav } from "@/components/nav";
import { Avatar, Button, Eyebrow, ReasonPill, ScoreRing } from "@/components/ui";
import { FounderSheet } from "@/components/founder-sheet";
import { startups } from "@/lib/data";
import { rank } from "@/lib/match";
import { actions, useAppState, useHydrated } from "@/lib/store";
import { SECTORS, STAGES, canonCity } from "@/lib/taxonomy";
import { cn } from "@/lib/cn";

export default function PeoplePage() {
  return (
    <Suspense>
      <People />
    </Suspense>
  );
}

function People() {
  const hydrated = useHydrated();
  const profile = useAppState((s) => s.profile);
  const shortlist = useAppState((s) => s.shortlist);
  const drafts = useAppState((s) => s.drafts);
  const router = useRouter();
  const params = useSearchParams();
  const openId = params.get("p");

  const [q, setQ] = useState("");
  const [sector, setSector] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [onlyOverlap, setOnlyOverlap] = useState(false);

  const ranked = useMemo(() => (profile ? rank(profile, startups) : []), [profile]);
  const filtered = ranked.filter((m) => {
    if (q && !`${m.founder.name} ${m.startup.name} ${m.startup.oneLiner}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (sector && !m.startup.sectors.includes(sector)) return false;
    if (stage && m.startup.stage !== stage) return false;
    if (city && canonCity(m.startup.city) !== city) return false;
    if (onlyOverlap && !m.reasons.some((r) => r.kind === "school" || r.kind === "company")) return false;
    return true;
  });
  const open = ranked.find((m) => m.founder.id === openId) ?? null;

  const summary = useMemo(() => {
    const school = new Map<string, number>();
    const company = new Map<string, number>();
    ranked.forEach((m) =>
      m.reasons.forEach((r) => {
        if (r.kind === "school" && r.label.startsWith("Both")) school.set(r.label, (school.get(r.label) ?? 0) + 1);
        if (r.kind === "company") company.set(r.label, (company.get(r.label) ?? 0) + 1);
      }),
    );
    return [...school.entries(), ...company.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [ranked]);

  if (hydrated && !profile) {
    return (
      <>
        <Nav />
        <main className="mx-auto max-w-xl px-5 py-24 text-center">
          <h1 className="font-display text-4xl">First, tell us about you.</h1>
          <p className="text-ink-2 mt-3">Matching needs your background. It takes about a minute, or one click with the sample profile.</p>
          <Link href="/onboard">
            <Button className="mt-6" size="lg">
              Add my background <ArrowRight size={16} />
            </Button>
          </Link>
        </main>
      </>
    );
  }

  const cities = Array.from(new Set(startups.map((s) => canonCity(s.city))));
  const usedSectors = Array.from(new Set(startups.flatMap((s) => s.sectors)));

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1280px] px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Step 02 · Find the right people</Eyebrow>
            <h1 className="font-display text-5xl mt-2 leading-none">
              {ranked.length} founders, <em className="text-accent">ranked by what you share</em>.
            </h1>
            {summary.length > 0 && (
              <p className="text-ink-2 mt-3 text-[15px]">
                Your strongest threads:{" "}
                {summary.map(([label, n], i) => (
                  <span key={label}>
                    <b className="text-ink font-medium">{label.replace("Both ", "")}</b> <span className="text-ink-3">×{n}</span>
                    {i < summary.length - 1 ? " · " : ""}
                  </span>
                ))}
              </p>
            )}
          </div>
          <Link href="/review">
            <Button variant="primary" disabled={!shortlist.length}>
              Review {shortlist.length || ""} drafts <ArrowRight size={15} />
            </Button>
          </Link>
        </div>

        <div className="mt-8 grid lg:grid-cols-[230px_1fr] gap-8">
          <aside className="space-y-6 lg:sticky lg:top-20 self-start">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or company" className="w-full h-9 rounded-full border border-line bg-card pl-8 pr-3 text-sm outline-none focus:border-ink-3" />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={onlyOverlap} onChange={(e) => setOnlyOverlap(e.target.checked)} className="accent-[var(--accent)]" />
              Shared school or company only
            </label>
            <FilterGroup title="Sector" options={usedSectors.map((k) => [k, SECTORS[k]?.label ?? k])} value={sector} onChange={setSector} />
            <FilterGroup title="Stage" options={Object.entries(STAGES)} value={stage} onChange={setStage} />
            <FilterGroup title="City" options={cities.map((c) => [c, c])} value={city} onChange={setCity} />
            <div className="text-[12px] text-ink-3 flex items-center gap-1.5">
              <SlidersHorizontal size={12} /> {filtered.length} of {ranked.length} shown
            </div>
          </aside>

          <section className="space-y-2.5">
            {!hydrated &&
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card p-5 flex gap-4">
                  <div className="skeleton h-11 w-11 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-48" />
                    <div className="skeleton h-3 w-80" />
                  </div>
                </div>
              ))}
            {filtered.map((m, i) => {
              const inQ = shortlist.includes(m.founder.id) || Boolean(drafts[m.founder.id]);
              const top = m.reasons[0];
              return (
                <motion.div
                  key={m.founder.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 12) * 0.03 }}
                  onClick={() => router.push(`/people?p=${m.founder.id}`, { scroll: false })}
                  className="card group p-4 sm:p-5 flex items-center gap-4 cursor-pointer hover:border-line-2 hover:-translate-y-px hover:shadow-lift transition-all"
                >
                  <span className="hidden sm:block font-mono text-[11px] text-ink-3 w-5 text-right">{ranked.indexOf(m) + 1}</span>
                  <Avatar name={m.founder.name} size={44} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-medium text-[15.5px]">{m.founder.name}</span>
                      <span className="text-ink-3 text-[13px]">
                        {m.founder.role} · <span className="text-ink-2">{m.startup.name}</span>
                      </span>
                    </div>
                    <div className="text-[13px] text-ink-2 mt-0.5 truncate">{top ? top.detail : m.startup.oneLiner}</div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {m.reasons.slice(0, 4).map((r) => (
                        <ReasonPill key={r.kind + r.label} kind={r.kind}>
                          {r.label}
                        </ReasonPill>
                      ))}
                    </div>
                  </div>
                  <ScoreRing score={m.score} />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      actions.toggleShortlist(m.founder.id);
                    }}
                    className={cn(
                      "h-9 w-9 shrink-0 rounded-full grid place-items-center border transition-colors",
                      inQ ? "bg-ink text-paper border-ink" : "border-line text-ink-3 hover:text-ink hover:border-ink-3",
                    )}
                    aria-label={inQ ? "Remove from queue" : "Add to review queue"}
                    title={inQ ? "In review queue" : "Add to review queue"}
                  >
                    {inQ ? <Check size={15} /> : <Plus size={15} />}
                  </button>
                </motion.div>
              );
            })}
            {hydrated && filtered.length === 0 && <div className="text-center text-ink-3 py-20">No founders match these filters.</div>}
          </section>
        </div>
      </main>
      {profile && <FounderSheet match={open} user={profile} onClose={() => router.push("/people", { scroll: false })} />}
    </>
  );
}

function FilterGroup({ title, options, value, onChange }: { title: string; options: [string, string][]; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <div>
      <Eyebrow>{title}</Eyebrow>
      <div className="mt-2 flex flex-wrap gap-1">
        {options.map(([k, label]) => (
          <button
            key={k}
            onClick={() => onChange(value === k ? null : k)}
            className={cn("h-7 rounded-full px-2.5 text-[12px] border", value === k ? "bg-ink text-paper border-ink" : "border-line text-ink-2 hover:border-ink-3")}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
