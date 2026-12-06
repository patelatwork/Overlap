"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CalendarPlus, Download, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar, Button, Eyebrow } from "./ui";
import { founderIndex } from "@/lib/data";
import { actions, getState } from "@/lib/store";
import { buildEvents, defaultSlot, downloadIcs, googleCalendarUrl } from "@/lib/calendar";
import type { Meeting } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");
const toDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const toTime = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export interface MeetingTarget {
  founderId: string;
  meeting?: Meeting; // edit an existing one
}

/**
 * Book (or edit) a call with a founder. Saving also moves the outreach card to "Meeting".
 * Calendar export is one click (Google link or .ics); the founder is never invited from here.
 */
export function MeetingDialog({ target, onClose }: { target: MeetingTarget | null; onClose: () => void }) {
  return (
    <Dialog.Root open={Boolean(target)} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/20 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-[460px] -translate-x-1/2 -translate-y-1/2 card p-0 shadow-lift outline-none bg-paper">
          {target && <Body key={target.meeting?.id ?? target.founderId} target={target} onClose={onClose} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Body({ target, onClose }: { target: MeetingTarget; onClose: () => void }) {
  const h = founderIndex.get(target.founderId);
  const m = target.meeting;
  const start = m?.startsAt ?? defaultSlot();
  const [date, setDate] = useState(toDate(start));
  const [time, setTime] = useState(toTime(start));
  const [duration, setDuration] = useState(m?.durationMin ?? 20);
  const [location, setLocation] = useState(m?.location ?? "Google Meet");
  const [notes, setNotes] = useState(m?.notes ?? "");
  const [id] = useState(() => m?.id ?? `${target.founderId}-${Date.now().toString(36)}`);
  if (!h) return null;

  const startsAt = new Date(`${date}T${time}`).getTime();
  const valid = Number.isFinite(startsAt);

  // timestamps (createdAt/updatedAt) are stamped by the store when saved
  function current(): Meeting {
    return {
      id,
      founderId: target.founderId,
      startsAt,
      durationMin: duration,
      title: `Coffee chat: ${h!.founder.name} (${h!.startup.name})`,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
      createdAt: m?.createdAt ?? 0,
      updatedAt: 0,
    };
  }

  function save() {
    if (!valid) return;
    const meeting = current();
    actions.upsertMeeting(meeting);
    const when = new Date(startsAt).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    const draft = getState().drafts[target.founderId];
    if (draft && draft.status !== "meeting") {
      actions.patchDraft(target.founderId, { status: "meeting", followUpAt: undefined }, `Call booked for ${when}`);
    } else if (draft) {
      actions.patchDraft(target.founderId, {}, m ? `Call moved to ${when}` : `Call booked for ${when}`);
    }
    toast.success(m ? "Meeting updated" : "Meeting booked", { description: when });
    onClose();
  }

  function remove() {
    if (!m) return;
    actions.removeMeeting(m.id);
    if (getState().drafts[target.founderId]) actions.patchDraft(target.founderId, {}, "Call cancelled");
    toast("Meeting removed");
    onClose();
  }

  const preview = valid ? buildEvents({}, { [id]: current() })[0] : null;

  return (
    <div>
      <div className="flex items-center justify-between px-5 h-12 border-b border-line">
        <Eyebrow>{m ? "Edit meeting" : "Book a call"}</Eyebrow>
        <Dialog.Close className="h-8 w-8 grid place-items-center rounded-full hover:bg-paper-2" aria-label="Close">
          <X size={16} />
        </Dialog.Close>
      </div>
      <div className="p-5 space-y-4">
        <div className="flex items-center gap-3">
          <Avatar name={h.founder.name} size={40} />
          <div>
            <Dialog.Title className="font-medium">{h.founder.name}</Dialog.Title>
            <Dialog.Description className="text-[12.5px] text-ink-3">
              {h.founder.role} · {h.startup.name}
            </Dialog.Description>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto_auto] gap-2">
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </Field>
          <Field label="Time">
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input" />
          </Field>
          <Field label="Length">
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="input">
              {[15, 20, 30, 45, 60].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Where">
          <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Google Meet, phone, a café in Koramangala…" className="input" />
        </Field>
        <Field label="Notes (prep, questions, what you learned)">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Ask how they hire interns; mention the UPI tracker project." className="input resize-none py-2" />
        </Field>

        {preview && (
          <div className="flex flex-wrap gap-2">
            <a
              href={googleCalendarUrl(preview)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 h-8 px-3 rounded-full border border-line-2 bg-card hover:bg-paper-2 text-[13px] font-medium"
            >
              <CalendarPlus size={14} /> Add to Google Calendar
            </a>
            <Button variant="outline" size="sm" type="button" onClick={() => downloadIcs([preview], "overlap-meeting.ics")}>
              <Download size={14} /> .ics (Outlook, Apple)
            </Button>
          </div>
        )}
        <p className="text-[11.5px] text-ink-3">The event goes on your calendar only. Overlap never invites or emails the founder.</p>
      </div>
      <div className="flex items-center gap-2 px-5 py-3 border-t border-line">
        {m && (
          <Button variant="danger" size="sm" onClick={remove}>
            <Trash2 size={14} /> Remove
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={save} disabled={!valid}>
            {m ? "Save" : "Book call"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11.5px] text-ink-3">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

