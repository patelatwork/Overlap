"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarPlus, ChevronLeft, ChevronRight, Copy, Download, MailCheck, MessageSquareReply, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Nav } from "@/components/nav";
import { Avatar, Button, Eyebrow } from "@/components/ui";
import { MeetingDialog, type MeetingTarget } from "@/components/meeting-dialog";
import { founderIndex } from "@/lib/data";
import { actions, useAppState, useHydrated } from "@/lib/store";
import { buildEvents, DAY, downloadIcs, followUpText, googleCalendarUrl, type CalEvent, type CalEventKind } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { useNow } from "@/lib/use-now";

const KIND: Record<CalEventKind, { label: string; chip: string; dot: string }> = {
  meeting: { label: "Call", chip: "bg-accent-soft text-accent", dot: "bg-accent" },
  followup: { label: "Follow-up", chip: "bg-amber-soft text-amber", dot: "bg-amber" },
  sent: { label: "Sent", chip: "bg-blue-soft text-blue", dot: "bg-blue" },
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const startOfDay = (ms: number) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const sameDay = (a: number, b: number) => startOfDay(a) === startOfDay(b);
const timeOf = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export default function CalendarPage() {
  const hydrated = useHydrated();
  const drafts = useAppState((s) => s.drafts);
  const meetings = useAppState((s) => s.meetings);
  const profile = useAppState((s) => s.profile);
  const events = useMemo(() => buildEvents(drafts, meetings), [drafts, meetings]);

  const now = useNow(); // 0 until hydrated
  const [chosenMonth, setMonth] = useState<{ y: number; m: number } | null>(null);
  const month = chosenMonth ?? (now ? { y: new Date(now).getFullYear(), m: new Date(now).getMonth() } : null);
  const [selected, setSelected] = useState<number | null>(null);
  const [dialog, setDialog] = useState<MeetingTarget | null>(null);
  const [picking, setPicking] = useState(false);

  const grid = useMemo(() => {
    if (!month) return [];
    const first = new Date(month.y, month.m, 1);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const weeks = Math.ceil((lead + new Date(month.y, month.m + 1, 0).getDate()) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(month.y, month.m, 1 - lead + i).getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month?.y, month?.m]);

  const today = now ? startOfDay(now) : 0;
  const overdue = events.filter((e) => e.kind === "followup" && now && e.at < today);
  const upcoming = events.filter((e) => e.kind !== "sent" && now && e.at >= today && e.at < today + 21 * DAY);
  const dayEvents = selected ? events.filter((e) => sameDay(e.at, selected)) : [];
  const exportable = events.filter((e) => e.kind !== "sent" && now && e.end >= today);
  const contacted = Object.values(drafts).filter((d) => d.status !== "drafted");

  function copyFollowUp(e: CalEvent) {
    const h = founderIndex.get(e.founderId);
    if (!h) return;
    navigator.clipboard.writeText(followUpText(h.founder.name.split(" ")[0], profile?.name ?? ""));
    actions.patchDraft(e.founderId, { followUpAt: Date.now() + 5 * DAY }, "Follow-up copied, next nudge in 5 days");
    toast.success("Follow-up copied", { description: "Paste it as a reply in the same thread. Next nudge in 5 days." });
  }

  function markReplied(e: CalEvent) {
    actions.patchDraft(e.founderId, { status: "replied", followUpAt: undefined }, "Marked as replied");
    toast.success("Moved to Replied");
  }

  const monthLabel = month ? new Date(month.y, month.m, 1).toLocaleDateString([], { month: "long", year: "numeric" }) : "";

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1280px] px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Step 05 · Calendar</Eyebrow>
            <h1 className="font-display text-5xl mt-2 leading-none">Calls booked, and who to nudge when.</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => downloadIcs(exportable, "overlap-calendar.ics")} disabled={!exportable.length}>
              <Download size={14} /> Export all (.ics)
            </Button>
            <Button size="sm" onClick={() => setPicking((p) => !p)} disabled={!contacted.length}>
              <Plus size={14} /> Book a call
            </Button>
          </div>
        </div>

        {picking && (
          <div className="card p-3 mt-4">
            <div className="text-[12.5px] text-ink-3 px-1 pb-2">Who did you book a call with?</div>
            <div className="flex flex-wrap gap-2">
              {contacted.map((d) => {
                const h = founderIndex.get(d.founderId);
                if (!h) return null;
                return (
                  <button
                    key={d.founderId}
                    onClick={() => {
                      setPicking(false);
                      setDialog({ founderId: d.founderId });
                    }}
                    className="flex items-center gap-2 rounded-full border border-line pl-1 pr-3 h-8 text-[13px] hover:border-ink-3"
                  >
                    <Avatar name={h.founder.name} size={24} /> {h.founder.name}
                    <span className="text-ink-3">· {h.startup.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {hydrated && !contacted.length && !Object.keys(meetings).length ? (
          <div className="text-center py-24">
            <p className="text-ink-2">Nothing on the calendar yet. Once you send an email, its follow-up dates and any calls you book show up here.</p>
            <Link href="/review">
              <Button className="mt-5">
                Go to review <ArrowRight size={15} />
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-[1fr_360px] gap-6 mt-8">
            {/* Month grid */}
            <section className="card p-4">
              <div className="flex items-center gap-2 mb-3">
                <h2 className="font-display text-2xl mr-auto">{monthLabel}</h2>
                <Button variant="ghost" size="sm" onClick={() => month && setMonth({ y: new Date(month.y, month.m - 1).getFullYear(), m: new Date(month.y, month.m - 1).getMonth() })} aria-label="Previous month">
                  <ChevronLeft size={16} />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const d = new Date();
                    setMonth({ y: d.getFullYear(), m: d.getMonth() });
                    setSelected(startOfDay(d.getTime()));
                  }}
                >
                  Today
                </Button>
                <Button variant="ghost" size="sm" onClick={() => month && setMonth({ y: new Date(month.y, month.m + 1).getFullYear(), m: new Date(month.y, month.m + 1).getMonth() })} aria-label="Next month">
                  <ChevronRight size={16} />
                </Button>
              </div>
              <div className="grid grid-cols-7 text-[11px] font-mono text-ink-3 uppercase tracking-wide">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="px-2 pb-2">
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 border-t border-l border-line rounded-lg overflow-hidden">
                {grid.map((day) => {
                  const inMonth = month && new Date(day).getMonth() === month.m;
                  const evs = events.filter((e) => sameDay(e.at, day));
                  return (
                    <button
                      key={day}
                      onClick={() => setSelected(day)}
                      className={cn(
                        "min-h-[92px] border-r border-b border-line p-1.5 text-left align-top transition-colors hover:bg-paper-2/70",
                        !inMonth && "bg-paper-2/40 text-ink-3",
                        selected === day && "bg-accent-soft/60",
                      )}
                    >
                      <div className={cn("text-[12px] font-mono h-6 w-6 grid place-items-center rounded-full", day === today && "bg-ink text-paper")}>{new Date(day).getDate()}</div>
                      <div className="mt-1 space-y-0.5">
                        {evs.slice(0, 3).map((e) => (
                          <div key={e.id} className={cn("truncate rounded px-1 text-[10.5px] leading-[16px]", KIND[e.kind].chip)}>
                            {e.kind === "meeting" ? `${timeOf(e.at)} ` : ""}
                            {founderIndex.get(e.founderId)?.founder.name.split(" ")[0] ?? ""}
                          </div>
                        ))}
                        {evs.length > 3 && <div className="text-[10.5px] text-ink-3 px-1">+{evs.length - 3} more</div>}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-4 mt-3 text-[11.5px] text-ink-3">
                {(Object.keys(KIND) as CalEventKind[]).map((k) => (
                  <span key={k} className="flex items-center gap-1.5">
                    <span className={cn("h-2 w-2 rounded-full", KIND[k].dot)} /> {k === "meeting" ? "Call booked" : k === "followup" ? "Follow-up due" : "Email sent"}
                  </span>
                ))}
              </div>
            </section>

            {/* Agenda */}
            <aside className="space-y-4">
              {selected && (
                <div className="card p-4">
                  <Eyebrow>{new Date(selected).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</Eyebrow>
                  {dayEvents.length ? (
                    <div className="mt-3 space-y-2">
                      {dayEvents.map((e) => (
                        <EventRow key={e.id} e={e} onEdit={setDialog} onCopy={copyFollowUp} onReplied={markReplied} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-[13px] text-ink-3 mt-2">Nothing on this day.</p>
                  )}
                </div>
              )}
              {overdue.length > 0 && (
                <div className="card p-4 border-amber/40">
                  <Eyebrow className="text-amber">Overdue follow-ups · {overdue.length}</Eyebrow>
                  <div className="mt-3 space-y-2">
                    {overdue.map((e) => (
                      <EventRow key={e.id} e={e} onEdit={setDialog} onCopy={copyFollowUp} onReplied={markReplied} />
                    ))}
                  </div>
                </div>
              )}
              <div className="card p-4">
                <Eyebrow>Next 3 weeks</Eyebrow>
                {upcoming.length ? (
                  <div className="mt-3 space-y-2">
                    {upcoming.map((e) => (
                      <EventRow key={e.id} e={e} showDate onEdit={setDialog} onCopy={copyFollowUp} onReplied={markReplied} />
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-ink-3 mt-2">No calls or follow-ups coming up.</p>
                )}
              </div>
              <p className="text-[11.5px] text-ink-3 px-1">
                Follow-ups are scheduled 4 days after you send, then every 5 days until they reply. Events go to your own calendar only; founders are never invited.
              </p>
            </aside>
          </div>
        )}
      </main>
      <MeetingDialog target={dialog} onClose={() => setDialog(null)} />
    </>
  );
}

function EventRow({
  e,
  showDate,
  onEdit,
  onCopy,
  onReplied,
}: {
  e: CalEvent;
  showDate?: boolean;
  onEdit: (t: MeetingTarget) => void;
  onCopy: (e: CalEvent) => void;
  onReplied: (e: CalEvent) => void;
}) {
  const h = founderIndex.get(e.founderId);
  if (!h) return null;
  const when = showDate
    ? new Date(e.at).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + (e.kind === "meeting" ? `, ${timeOf(e.at)}` : "")
    : e.kind === "meeting"
      ? timeOf(e.at)
      : "";
  return (
    <div className="rounded-xl border border-line p-2.5">
      <div className="flex items-center gap-2.5">
        <Avatar name={h.founder.name} size={28} />
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-medium truncate">{h.founder.name}</div>
          <div className="text-[11.5px] text-ink-3 truncate">
            {h.startup.name}
            {when && ` · ${when}`}
          </div>
        </div>
        <span className={cn("rounded-full px-2 py-0.5 text-[10.5px]", KIND[e.kind].chip)}>{KIND[e.kind].label}</span>
      </div>
      {e.meeting?.notes && <p className="text-[12px] text-ink-2 mt-2 line-clamp-2">{e.meeting.notes}</p>}
      {e.kind !== "sent" && (
        <div className="flex flex-wrap gap-1 mt-2">
          {e.kind === "meeting" && e.meeting && (
            <Pill onClick={() => onEdit({ founderId: e.founderId, meeting: e.meeting })}>
              <Pencil size={10} /> Edit / notes
            </Pill>
          )}
          {e.kind === "followup" && (
            <>
              <Pill onClick={() => onCopy(e)}>
                <Copy size={10} /> Copy nudge
              </Pill>
              <Pill onClick={() => onReplied(e)}>
                <MessageSquareReply size={10} /> They replied
              </Pill>
              <Pill onClick={() => onEdit({ founderId: e.founderId })}>
                <MailCheck size={10} /> Book call
              </Pill>
            </>
          )}
          <a href={googleCalendarUrl(e)} target="_blank" rel="noreferrer" className={PILL}>
            <CalendarPlus size={10} /> Google
          </a>
          <Pill onClick={() => downloadIcs([e], "overlap-event.ics")}>
            <Download size={10} /> .ics
          </Pill>
        </div>
      )}
    </div>
  );
}

const PILL = "text-[11px] rounded-full border border-line px-2 py-0.5 hover:border-ink-3 flex items-center gap-1";
function Pill({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={PILL}>
      {children}
    </button>
  );
}
