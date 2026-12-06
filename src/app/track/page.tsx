"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, BellRing, Download, Copy, ChevronRight, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Nav } from "@/components/nav";
import { Avatar, Button, Eyebrow } from "@/components/ui";
import { MeetingDialog, type MeetingTarget } from "@/components/meeting-dialog";
import { followUpText } from "@/lib/calendar";
import { founderIndex } from "@/lib/data";
import { actions, useAppState, useHydrated } from "@/lib/store";
import type { Draft, Meeting, OutreachStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

const COLS: { id: OutreachStatus; label: string; hint: string; dot: string }[] = [
  { id: "sent", label: "Sent", hint: "Waiting for a reply", dot: "bg-blue" },
  { id: "replied", label: "Replied", hint: "They wrote back", dot: "bg-amber" },
  { id: "meeting", label: "Meeting", hint: "Call booked", dot: "bg-accent" },
  { id: "closed", label: "Closed", hint: "Offer, no, or parked", dot: "bg-ink-3" },
];
const DAY = 86_400_000;

export default function Track() {
  const hydrated = useHydrated();
  const drafts = useAppState((s) => s.drafts);
  const profile = useAppState((s) => s.profile);
  const meetings = useAppState((s) => s.meetings);
  const [booking, setBooking] = useState<MeetingTarget | null>(null);
  const sent = useMemo(() => Object.values(drafts).filter((d) => d.status !== "drafted").sort((a, b) => (b.sentAt ?? 0) - (a.sentAt ?? 0)), [drafts]);
  const [open, setOpen] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  // time is read after mount (not during prerender), refreshed every minute
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [drafts]);
  const nextMeeting = (founderId: string) =>
    Object.values(meetings)
      .filter((m) => m.founderId === founderId)
      .sort((a, b) => a.startsAt - b.startsAt)
      .find((m) => !now || m.startsAt + m.durationMin * 60_000 >= now);
  const due = sent.filter((d) => d.status === "sent" && now > 0 && d.followUpAt && d.followUpAt <= now);
  const replied = sent.filter((d) => d.status !== "sent").length;
  const stats = [
    { k: "Sent", v: sent.length },
    { k: "Reply rate", v: sent.length ? `${Math.round((100 * replied) / sent.length)}%` : "–" },
    { k: "Meetings", v: sent.filter((d) => d.status === "meeting").length },
    { k: "Follow-ups due", v: due.length },
  ];

  function move(id: string, to: OutreachStatus) {
    const d = drafts[id];
    if (!d || d.status === to) return;
    // moving to Meeting asks for the time, so it lands on the calendar
    if (to === "meeting" && !nextMeeting(id)) {
      setBooking({ founderId: id });
      return;
    }
    actions.patchDraft(id, { status: to, followUpAt: to === "sent" ? Date.now() + 4 * DAY : undefined }, `Moved to ${to}`);
  }

  function onDragEnd(e: DragEndEvent) {
    if (e.over) move(String(e.active.id), e.over.id as OutreachStatus);
  }

  function followUp(d: Draft) {
    const h = founderIndex.get(d.founderId);
    if (!h) return;
    navigator.clipboard.writeText(followUpText(h.founder.name.split(" ")[0], profile?.name ?? ""));
    actions.patchDraft(d.founderId, { followUpAt: Date.now() + 5 * DAY }, "Follow-up copied, next nudge in 5 days");
    toast.success("Follow-up copied to clipboard");
  }

  function exportCsv() {
    const rows = [["Founder", "Company", "Status", "Sent", "Subject", "Founder email (not sent)"]];
    sent.forEach((d) => {
      const h = founderIndex.get(d.founderId)!;
      rows.push([h.founder.name, h.startup.name, d.status, d.sentAt ? new Date(d.sentAt).toISOString().slice(0, 10) : "", d.subject, ""]);
    });
    const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "overlap-outreach.csv";
    a.click();
  }

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1280px] px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Step 04 · Track outreach</Eyebrow>
            <h1 className="font-display text-5xl mt-2 leading-none">Who you reached, and what happened next.</h1>
          </div>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!sent.length}>
            <Download size={14} /> Export CSV
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-8">
          {stats.map((s) => (
            <div key={s.k} className="card p-4">
              <Eyebrow>{s.k}</Eyebrow>
              <div className="font-display text-4xl mt-1 tabular-nums">{s.v}</div>
            </div>
          ))}
        </div>

        {due.length > 0 && (
          <div className="mt-4 card p-3 px-4 flex items-center gap-3 bg-amber-soft border-amber/30">
            <BellRing size={16} className="text-amber" />
            <span className="text-sm">
              {due.length} founder{due.length > 1 ? "s haven't" : " hasn't"} replied in 4+ days. A short, polite nudge roughly doubles reply rates.
            </span>
          </div>
        )}

        {hydrated && !sent.length ? (
          <div className="text-center py-24">
            <p className="text-ink-2">Nothing sent yet. Test-sends from the review screen land here.</p>
            <Link href="/review">
              <Button className="mt-5">
                Go to review <ArrowRight size={15} />
              </Button>
            </Link>
          </div>
        ) : (
          <DndContext sensors={sensors} onDragEnd={onDragEnd}>
            <div className="grid md:grid-cols-4 gap-4 mt-8">
              {COLS.map((col) => (
                <Column key={col.id} col={col} count={sent.filter((d) => d.status === col.id).length}>
                  {sent
                    .filter((d) => d.status === col.id)
                    .map((d) => (
                      <Card
                        key={d.founderId}
                        d={d}
                        now={now}
                        meeting={nextMeeting(d.founderId)}
                        open={open === d.founderId}
                        onToggle={() => setOpen(open === d.founderId ? null : d.founderId)}
                        onMove={move}
                        onFollowUp={followUp}
                        onBook={(m) => setBooking({ founderId: d.founderId, meeting: m })}
                      />
                    ))}
                </Column>
              ))}
            </div>
          </DndContext>
        )}
        <MeetingDialog target={booking} onClose={() => setBooking(null)} />
        <p className="text-[12px] text-ink-3 mt-6">Drag cards between columns. In sandbox mode replies aren&apos;t detected automatically; with Gmail connected, we would watch the thread (see the methodology doc).</p>
      </main>
    </>
  );
}

function Column({ col, count, children }: { col: (typeof COLS)[number]; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  return (
    <div ref={setNodeRef} className={cn("rounded-2xl p-2 min-h-[320px] transition-colors", isOver ? "bg-accent-soft" : "bg-paper-2/60")}>
      <div className="flex items-center gap-2 px-2 py-2">
        <span className={cn("h-2 w-2 rounded-full", col.dot)} />
        <span className="font-medium text-sm">{col.label}</span>
        <span className="font-mono text-[11px] text-ink-3">{count}</span>
        <span className="ml-auto text-[11px] text-ink-3">{col.hint}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Card({
  d,
  now,
  meeting,
  open,
  onToggle,
  onMove,
  onFollowUp,
  onBook,
}: {
  d: Draft;
  now: number;
  meeting?: Meeting;
  open: boolean;
  onToggle: () => void;
  onMove: (id: string, to: OutreachStatus) => void;
  onFollowUp: (d: Draft) => void;
  onBook: (m?: Meeting) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: d.founderId });
  const h = founderIndex.get(d.founderId);
  if (!h) return null;
  const dueIn = d.followUpAt && now ? Math.ceil((d.followUpAt - now) / DAY) : null;
  return (
    <motion.div
      layout
      ref={setNodeRef}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 50 } : undefined}
      className={cn("card p-3 cursor-grab active:cursor-grabbing", isDragging && "shadow-lift rotate-1")}
      {...attributes}
      {...listeners}
    >
      <div className="flex items-center gap-2.5">
        <Avatar name={h.founder.name} size={30} />
        <div className="flex-1 min-w-0">
          <div className="text-[13.5px] font-medium truncate">{h.founder.name}</div>
          <div className="text-[11.5px] text-ink-3 truncate">{h.startup.name}</div>
        </div>
        <button onPointerDown={(e) => e.stopPropagation()} onClick={onToggle} className="text-ink-3 hover:text-ink">
          <ChevronRight size={15} className={cn("transition-transform", open && "rotate-90")} />
        </button>
      </div>
      <div className="mt-2 text-[12px] text-ink-2 line-clamp-1">{d.subject}</div>
      <div className="mt-2 flex items-center gap-2 text-[11px]">
        <span className="text-ink-3">{d.sentAt ? new Date(d.sentAt).toLocaleDateString([], { day: "numeric", month: "short" }) : ""}</span>
        {d.status === "sent" && dueIn !== null && (
          <span className={cn("rounded-full px-1.5 py-0.5", dueIn <= 0 ? "bg-amber-soft text-amber" : "bg-paper-2 text-ink-3")}>{dueIn <= 0 ? "follow-up due" : `nudge in ${dueIn}d`}</span>
        )}
        {meeting && (
          <span className="rounded-full px-1.5 py-0.5 bg-accent-soft text-accent flex items-center gap-1">
            <CalendarClock size={10} />
            {new Date(meeting.startsAt).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
          </span>
        )}
      </div>
      {open && (
        <div className="mt-3 pt-3 border-t border-line space-y-2" onPointerDown={(e) => e.stopPropagation()}>
          <div className="text-[11.5px] text-ink-3 space-y-0.5">
            {d.history.map((x) => (
              <div key={x.at}>
                {new Date(x.at).toLocaleDateString([], { day: "numeric", month: "short" })} · {x.event}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {COLS.filter((c) => c.id !== d.status).map((c) => (
              <button key={c.id} onClick={() => onMove(d.founderId, c.id)} className="text-[11px] rounded-full border border-line px-2 py-0.5 hover:border-ink-3">
                → {c.label}
              </button>
            ))}
            <button onClick={() => onBook(meeting)} className="text-[11px] rounded-full border border-line px-2 py-0.5 hover:border-ink-3 flex items-center gap-1">
              <CalendarClock size={10} /> {meeting ? "Edit call" : "Book call"}
            </button>
            {d.status === "sent" && (
              <button onClick={() => onFollowUp(d)} className="text-[11px] rounded-full border border-line px-2 py-0.5 hover:border-ink-3 flex items-center gap-1">
                <Copy size={10} /> Follow-up
              </button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
