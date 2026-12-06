"use client";
/**
 * Local-first store: the user's profile, drafts, pipeline and meetings live in this browser (localStorage)
 * and work offline. When the deployment has a database, src/lib/sync.ts mirrors them to Postgres under a
 * private workspace token, so they survive a cleared browser and can be restored on another device.
 */
import { useSyncExternalStore } from "react";
import { UserProfileSchema, type Draft, type Meeting, type UserProfile } from "./types";
import { newWorkspace } from "./workspace";
import { SAMPLE_PROFILE } from "./sample";

const KEY = "overlap:v1";

export interface AppState {
  profile: UserProfile | null;
  drafts: Record<string, Draft>; // by founderId
  meetings: Record<string, Meeting>; // by meeting id
  shortlist: string[]; // founderIds queued for review
  dismissed: string[];
  theme: "light" | "dark";
}

export const EMPTY: AppState = { profile: null, drafts: {}, meetings: {}, shortlist: [], dismissed: [], theme: "light" };

let state: AppState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw);
      state = { ...EMPTY, ...j, profile: j.profile ? UserProfileSchema.parse(j.profile) : null };
    }
  } catch {
    state = EMPTY;
  }
  // ?demo=1 → load the sample persona with a few founders queued (one-link walkthrough for reviewers)
  const q = new URLSearchParams(window.location.search);
  if (q.get("demo") === "1" && !state.profile) {
    state = { ...state, profile: SAMPLE_PROFILE, shortlist: ["lalit-keshre", "ritesh-arora", "harshil-mathur"] };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }
  if (q.get("theme") === "dark") state = { ...state, theme: "dark" };
  document.documentElement.classList.toggle("dark", state.theme === "dark");
}

function emit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  listeners.forEach((l) => l());
}

export function setState(fn: (s: AppState) => AppState) {
  load();
  state = fn(state);
  emit();
}

export function getState() {
  load();
  return state;
}

export function subscribe(l: () => void) {
  load();
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAppState<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => sel(getState()),
    () => sel(EMPTY),
  );
}

/** true after the first client render: use to avoid flashing empty states before localStorage loads */
export function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/* actions */
export const actions = {
  setProfile(p: UserProfile) {
    setState((s) => ({ ...s, profile: p }));
  },
  toggleShortlist(id: string) {
    setState((s) => ({
      ...s,
      shortlist: s.shortlist.includes(id) ? s.shortlist.filter((x) => x !== id) : [...s.shortlist, id],
    }));
  },
  dismiss(id: string) {
    setState((s) => ({ ...s, dismissed: [...s.dismissed, id], shortlist: s.shortlist.filter((x) => x !== id) }));
  },
  upsertDraft(d: Draft) {
    setState((s) => ({ ...s, drafts: { ...s.drafts, [d.founderId]: d } }));
  },
  patchDraft(id: string, patch: Partial<Draft>, event?: string) {
    setState((s) => {
      const d = s.drafts[id];
      if (!d) return s;
      const history = event ? [...d.history, { at: Date.now(), event }] : d.history;
      return { ...s, drafts: { ...s.drafts, [id]: { ...d, ...patch, history, updatedAt: Date.now() } } };
    });
  },
  removeDraft(id: string) {
    setState((s) => {
      const { [id]: _, ...rest } = s.drafts;
      return { ...s, drafts: rest };
    });
  },
  upsertMeeting(m: Meeting) {
    const now = Date.now();
    setState((s) => ({ ...s, meetings: { ...s.meetings, [m.id]: { ...m, createdAt: m.createdAt || now, updatedAt: now } } }));
  },
  removeMeeting(id: string) {
    setState((s) => {
      const { [id]: _, ...rest } = s.meetings;
      return { ...s, meetings: rest };
    });
  },
  toggleTheme() {
    setState((s) => {
      const theme = s.theme === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", theme === "dark");
      return { ...s, theme };
    });
  },
  /** Start over: clears this device and starts a new workspace. The old one stays reachable via its restore link. */
  reset() {
    newWorkspace();
    setState((s) => ({ ...EMPTY, theme: s.theme }));
  },
};
