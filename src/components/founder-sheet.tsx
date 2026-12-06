"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { motion } from "motion/react";
import { ArrowUpRight, Building2, CheckCircle2, CircleDashed, GraduationCap, Briefcase, PenLine, X, MapPin, Plus, Check } from "lucide-react";
import Link from "next/link";
import { Avatar, Button, Eyebrow, ReasonPill, ScoreRing } from "./ui";
import { OverlapMap } from "./overlap-map";
import { EmailFinderPanel } from "./email-finder-panel";
import { emailCheckFor, factChecksFor } from "@/lib/data";
import { STAGES, SECTORS } from "@/lib/taxonomy";
import type { Match, UserProfile } from "@/lib/types";
import { actions, useAppState } from "@/lib/store";

export function FounderSheet({ match, user, onClose }: { match: Match | null; user: UserProfile; onClose: () => void }) {
  const queued = useAppState((s) => (match ? s.shortlist.includes(match.founder.id) || Boolean(s.drafts[match.founder.id]) : false));
  return (
    <Dialog.Root open={Boolean(match)} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/20 backdrop-blur-[2px] data-[state=open]:animate-in" />
        <Dialog.Content className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[620px] bg-paper border-l border-line shadow-lift overflow-y-auto outline-none">
          {match && <SheetBody match={match} user={user} queued={queued} onClose={onClose} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SheetBody({ match, user, queued, onClose }: { match: Match; user: UserProfile; queued: boolean; onClose: () => void }) {
  const { founder: f, startup: s } = match;
  const checks = factChecksFor(f.id);
  const verified = (fact: string) => checks.find((c) => c.fact === fact);
  return (
    <motion.div initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 30 }}>
      <div className="sticky top-0 z-10 bg-paper/90 backdrop-blur border-b border-line px-6 h-14 flex items-center justify-between">
        <Eyebrow>Profile</Eyebrow>
        <Dialog.Close className="h-8 w-8 grid place-items-center rounded-full hover:bg-paper-2" aria-label="Close">
          <X size={16} />
        </Dialog.Close>
      </div>
      <div className="p-6">
        <div className="flex items-start gap-4">
          <Avatar name={f.name} size={64} />
          <div className="flex-1 min-w-0">
            <Dialog.Title className="font-display text-[34px] leading-none">{f.name}</Dialog.Title>
            <Dialog.Description className="text-ink-2 mt-1.5">
              {f.role} · <b className="text-ink font-medium">{s.name}</b>
            </Dialog.Description>
            <div className="flex items-center gap-3 mt-2 text-[12.5px] text-ink-3">
              {f.city && (
                <span className="flex items-center gap-1">
                  <MapPin size={12} /> {f.city}
                </span>
              )}
              {f.links.linkedin && (
                <a href={f.links.linkedin} target="_blank" rel="noreferrer" className="hover:text-ink flex items-center gap-0.5">
                  LinkedIn <ArrowUpRight size={11} />
                </a>
              )}
              {f.links.x && (
                <a href={f.links.x} target="_blank" rel="noreferrer" className="hover:text-ink flex items-center gap-0.5">
                  X <ArrowUpRight size={11} />
                </a>
              )}
            </div>
          </div>
          <ScoreRing score={match.score} size={56} />
        </div>

        <p className="mt-5 text-[15px] leading-relaxed">{f.bio}</p>

        <div className="mt-6 card p-4">
          <div className="flex items-center justify-between">
            <Eyebrow>Overlap map</Eyebrow>
            <span className="text-[12px] text-ink-3">score {match.score} / 100</span>
          </div>
          <OverlapMap match={match} user={user} />
          <div className="space-y-2 mt-1">
            {match.reasons.map((r) => (
              <div key={r.label + r.kind} className="flex items-start gap-3 text-[13px]">
                <ReasonPill kind={r.kind}>{r.label}</ReasonPill>
                <span className="text-ink-2 flex-1">{r.detail}</span>
                <span className="font-mono text-[11px] text-ink-3">+{r.weight}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <Eyebrow>Background</Eyebrow>
          <ol className="mt-3 relative border-l border-line ml-2 space-y-4">
            {f.education.map((e) => (
              <TimelineItem key={e.school} icon={<GraduationCap size={13} />} title={e.school} sub={[e.degree, e.field, e.year].filter(Boolean).join(" · ")} check={verified(e.school)} />
            ))}
            {f.experience.map((r) => (
              <TimelineItem key={r.company} icon={<Briefcase size={13} />} title={r.company} sub={r.title} check={verified(r.company)} />
            ))}
            <TimelineItem icon={<Building2 size={13} />} title={`${s.name}, ${f.role}`} sub={`since ${s.founded}`} current />
          </ol>
          {!f.education.length && !f.experience.length && <p className="text-sm text-ink-3 mt-2">No public education/work history in our sources yet.</p>}
        </div>

        <div className="mt-6 card p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-medium flex items-center gap-2">
                <img src={`https://www.google.com/s2/favicons?domain=${s.domain}&sz=64`} alt="" className="h-5 w-5 rounded" />
                {s.name}
              </div>
              <div className="text-[13.5px] text-ink-2 mt-1">{s.description}</div>
            </div>
            <a href={`https://${s.domain}`} target="_blank" rel="noreferrer" className="text-ink-3 hover:text-ink shrink-0">
              <ArrowUpRight size={16} />
            </a>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4 text-[12.5px]">
            <Stat k="Stage" v={STAGES[s.stage]} />
            <Stat k="Founded" v={String(s.founded)} />
            <Stat k="HQ" v={s.city} />
            <Stat k="Team" v={s.teamSize ?? "–"} />
            <Stat k="Last raise" v={s.lastRaise ?? "–"} className="col-span-2" />
          </div>
          <div className="flex flex-wrap gap-1 mt-3">
            {s.sectors.map((x) => (
              <span key={x} className="text-[11px] rounded-full border border-line px-2 py-0.5 text-ink-2">
                {SECTORS[x]?.label ?? x}
              </span>
            ))}
            {s.stack.map((x) => (
              <span key={x} className="text-[11px] rounded-full bg-paper-2 px-2 py-0.5 text-ink-3 font-mono">
                {x}
              </span>
            ))}
          </div>
          <div className="mt-3 text-[12.5px] text-ink-3 italic">Why it&apos;s on the list: {s.whyWorkHere}</div>
          {s.hiringUrl && (
            <a href={s.hiringUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[12.5px] text-green hover:underline">
              ● Careers page <ArrowUpRight size={11} />
            </a>
          )}
        </div>

        <div className="mt-6">
          <EmailFinderPanel key={f.id} founderId={f.id} initial={emailCheckFor(f.id)} />
        </div>

        <div className="mt-6">
          <Eyebrow>Sources</Eyebrow>
          <ul className="mt-2 space-y-1 text-[13px]">
            {f.sources.map((src) => (
              <li key={src.url}>
                <a href={src.url} target="_blank" rel="noreferrer" className="text-ink-2 hover:text-ink underline decoration-line-2 underline-offset-2">
                  {src.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="sticky bottom-0 bg-paper/95 backdrop-blur border-t border-line p-4 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={() => actions.toggleShortlist(f.id)}>
          {queued ? <Check size={15} /> : <Plus size={15} />} {queued ? "In review queue" : "Add to queue"}
        </Button>
        <Link href={`/review?f=${f.id}`} className="flex-1" onClick={() => !queued && actions.toggleShortlist(f.id)}>
          <Button variant="accent" className="w-full">
            <PenLine size={15} /> Write email
          </Button>
        </Link>
      </div>
    </motion.div>
  );
}

function TimelineItem({ icon, title, sub, check, current }: { icon: React.ReactNode; title: string; sub?: string; check?: { verified: boolean; source?: string }; current?: boolean }) {
  return (
    <li className="ml-5 relative">
      <span className={`absolute -left-[29px] top-0.5 h-[18px] w-[18px] rounded-full grid place-items-center border ${current ? "bg-accent text-white border-accent" : "bg-card border-line text-ink-3"}`}>{icon}</span>
      <div className="flex items-center gap-2">
        <span className="font-medium text-[14px]">{title}</span>
        {check &&
          (check.verified ? (
            <a href={check.source} target="_blank" rel="noreferrer" title="Verified against cited source" className="inline-flex items-center gap-0.5 text-[11px] text-green">
              <CheckCircle2 size={12} /> verified
            </a>
          ) : (
            <span title="Cited, but not found automatically in the source text" className="inline-flex items-center gap-0.5 text-[11px] text-amber">
              <CircleDashed size={12} /> unverified
            </span>
          ))}
      </div>
      {sub && <div className="text-[12.5px] text-ink-3">{sub}</div>}
    </li>
  );
}

function Stat({ k, v, className }: { k: string; v: string; className?: string }) {
  return (
    <div className={className}>
      <div className="text-ink-3 text-[11px] uppercase tracking-wider font-mono">{k}</div>
      <div className="text-ink mt-0.5">{v}</div>
    </div>
  );
}
