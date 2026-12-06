/**
 * Calendar helpers: the events shown on /calendar, Google Calendar "add event" links and .ics files.
 * No OAuth and no keys: the user adds events to their own calendar with one click. Founders are never added as
 * attendees, so nothing is ever sent to them from here.
 */
import type { Draft, Meeting } from "./types";
import { founderIndex } from "./data";

export const DAY = 86_400_000;
export const MIN = 60_000;

export type CalEventKind = "meeting" | "followup" | "sent";
export interface CalEvent {
  id: string;
  kind: CalEventKind;
  at: number;
  end: number;
  founderId: string;
  title: string;
  meeting?: Meeting;
  draft?: Draft;
}

export function buildEvents(drafts: Record<string, Draft>, meetings: Record<string, Meeting>): CalEvent[] {
  const out: CalEvent[] = [];
  for (const m of Object.values(meetings)) {
    out.push({ id: `m:${m.id}`, kind: "meeting", at: m.startsAt, end: m.startsAt + m.durationMin * MIN, founderId: m.founderId, title: m.title, meeting: m });
  }
  for (const d of Object.values(drafts)) {
    const h = founderIndex.get(d.founderId);
    const name = h?.founder.name ?? d.founderId;
    if (d.sentAt && d.status !== "drafted") {
      out.push({ id: `s:${d.founderId}`, kind: "sent", at: d.sentAt, end: d.sentAt, founderId: d.founderId, title: `Emailed ${name}`, draft: d });
    }
    if (d.status === "sent" && d.followUpAt) {
      out.push({ id: `f:${d.founderId}`, kind: "followup", at: d.followUpAt, end: d.followUpAt + 15 * MIN, founderId: d.founderId, title: `Follow up with ${name}`, draft: d });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Text describing the event: who, which company, and the user's notes. */
export function eventDetails(e: CalEvent) {
  const h = founderIndex.get(e.founderId);
  const lines: string[] = [];
  if (h) lines.push(`${h.founder.name}, ${h.founder.role} at ${h.startup.name}`, h.startup.oneLiner);
  if (e.kind === "followup") lines.push("", "No reply yet. Send a short, polite nudge in the same thread (Overlap → Track → Follow-up).");
  if (e.meeting?.notes) lines.push("", "Notes:", e.meeting.notes);
  if (e.draft?.subject) lines.push("", `Thread: "${e.draft.subject}"`);
  lines.push("", "Planned with Overlap");
  return lines.join("\n");
}

const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function googleCalendarUrl(e: CalEvent) {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${utc(e.at)}/${utc(Math.max(e.end, e.at + 15 * MIN))}`,
    details: eventDetails(e),
  });
  if (e.meeting?.location) p.set("location", e.meeting.location);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** RFC 5545 line folding: lines over 75 octets continue on the next line after a space. */
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 73) {
    out.push(rest.slice(0, 73));
    rest = " " + rest.slice(73);
  }
  out.push(rest);
  return out.join("\r\n");
}

export function toIcs(events: CalEvent[]) {
  const now = utc(Date.now());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Overlap//Outreach calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    if (e.kind === "sent") continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id.replace(/[^A-Za-z0-9-]/g, "-")}@overlap`,
      `DTSTAMP:${now}`,
      `DTSTART:${utc(e.at)}`,
      `DTEND:${utc(Math.max(e.end, e.at + 15 * MIN))}`,
      fold(`SUMMARY:${esc(e.title)}`),
      fold(`DESCRIPTION:${esc(eventDetails(e))}`),
    );
    if (e.meeting?.location) lines.push(fold(`LOCATION:${esc(e.meeting.location)}`));
    lines.push("BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export function downloadIcs(events: CalEvent[], filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([toIcs(events)], { type: "text/calendar;charset=utf-8" }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** The nudge used on Track and Calendar. */
export function followUpText(founderFirstName: string, senderName: string) {
  return `Hi ${founderFirstName},\n\nBumping this in case it got buried. Happy to share more about what I've built, or to make it a quick 10-minute call at a time that suits you.\n\nThanks,\n${senderName}`;
}

/** Default slot for a new meeting: tomorrow 11:00 local time. */
export function defaultSlot() {
  const d = new Date(Date.now() + DAY);
  d.setHours(11, 0, 0, 0);
  return d.getTime();
}
