"use client";
/**
 * Cloud sync: mirrors the local store to Postgres (via /api/sync) under this browser's workspace token.
 *
 *  - Local-first: the app never waits on the network; edits land in localStorage at once.
 *  - On start (and when the tab regains focus) we pull and merge: per row, the newer `updatedAt` wins.
 *  - About a second after any edit we push only the rows that differ from the last synced versions.
 *  - If the deployment has no DATABASE_URL, /api/sync answers 501 and we stay "local only".
 */
import { useSyncExternalStore } from "react";
import { getState, setState, subscribe, type AppState } from "./store";
import type { Draft, Meeting, UserProfile } from "./types";
import { EMPTY_SNAPSHOT, getToken, loadSnapshot, saveSnapshot, type Snapshot } from "./workspace";

export type SyncMode = "starting" | "local" | "syncing" | "synced" | "offline";
interface SyncStatus {
  mode: SyncMode;
  at: number;
}

let status: SyncStatus = { mode: "starting", at: 0 };
const statusListeners = new Set<() => void>();
function setStatus(mode: SyncMode) {
  status = { mode, at: Date.now() };
  statusListeners.forEach((l) => l());
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => (statusListeners.add(l), () => statusListeners.delete(l)),
    () => status,
    () => status,
  );
}

/* What part of the store is synced (theme stays per-device). */
interface SyncedState {
  profile: UserProfile | null;
  shortlist: string[];
  dismissed: string[];
}
const syncedState = (s: AppState): SyncedState => ({ profile: s.profile, shortlist: s.shortlist, dismissed: s.dismissed });
const hash = (v: unknown) => JSON.stringify(v);

interface PullRow<T> {
  data: T | null;
  updatedAt: number;
  deleted: boolean;
}
interface PullResponse {
  enabled: boolean;
  state: { data: SyncedState | null; updatedAt: number };
  drafts: (PullRow<Draft> & { founderId: string })[];
  meetings: (PullRow<Meeting> & { id: string })[];
}

let started = false;
let enabled = false;
let pushing = false;
let paused = false; // true while a restore swaps the workspace
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let lastPull = 0;

async function api(method: "GET" | "POST", body?: unknown) {
  return fetch("/api/sync", {
    method,
    headers: { "x-workspace-token": getToken(), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
}

/** Merge server rows into the local store. `replace` = restore: the server copy wins outright. */
function merge(res: PullResponse, replace: boolean) {
  const snap: Snapshot = replace ? { ...EMPTY_SNAPSHOT } : loadSnapshot();
  const cur = getState();
  const drafts = replace ? {} : { ...cur.drafts };
  const meetings = replace ? {} : { ...cur.meetings };

  function mergeRows<T extends { updatedAt: number }>(rows: (PullRow<T> & { key: string })[], local: Record<string, T>, versions: Record<string, number>) {
    for (const r of rows) {
      const l = local[r.key];
      if (r.deleted) {
        if (!l || l.updatedAt <= r.updatedAt) {
          delete local[r.key];
          delete versions[r.key];
        }
      } else if (r.data) {
        if (!l) {
          // missing locally: either never seen here (take it) or deleted here since the last sync (keep deleted)
          if (versions[r.key] === undefined || r.updatedAt > versions[r.key]) {
            local[r.key] = { ...r.data, updatedAt: r.updatedAt };
            versions[r.key] = r.updatedAt;
          }
        } else if (r.updatedAt >= l.updatedAt) {
          local[r.key] = { ...r.data, updatedAt: r.updatedAt };
          versions[r.key] = r.updatedAt;
        }
      }
    }
  }
  mergeRows(res.drafts.map((d) => ({ ...d, key: d.founderId })), drafts, snap.drafts);
  mergeRows(res.meetings.map((m) => ({ ...m, key: m.id })), meetings, snap.meetings);

  let synced = syncedState(cur);
  if (replace) synced = { profile: null, shortlist: [], dismissed: [] };
  const localChanged = !replace && hash(synced) !== snap.stateHash;
  if (res.state.data && res.state.updatedAt > snap.stateUpdatedAt && (!localChanged || res.state.updatedAt >= snap.localStateAt)) {
    synced = { profile: res.state.data.profile ?? null, shortlist: res.state.data.shortlist ?? [], dismissed: res.state.data.dismissed ?? [] };
    snap.stateHash = hash(synced);
    snap.stateUpdatedAt = res.state.updatedAt;
  }

  saveSnapshot(snap); // before setState, so the change listener doesn't see server data as a local edit
  setState((s) => ({ ...s, ...synced, drafts, meetings }));
}

async function pullNow(replace = false) {
  const r = await api("GET");
  if (r.status === 501) {
    enabled = false;
    setStatus("local");
    return false;
  }
  if (!r.ok) throw new Error(`pull ${r.status}`);
  enabled = true;
  merge((await r.json()) as PullResponse, replace);
  lastPull = Date.now();
  return true;
}

async function pushNow() {
  if (!enabled || pushing || paused) return;
  const snap = loadSnapshot();
  const s = getState();
  const now = Date.now();

  const st = syncedState(s);
  const stHash = hash(st);
  const state = stHash !== snap.stateHash ? { data: st, updatedAt: Math.max(now, snap.stateUpdatedAt + 1) } : undefined;

  const drafts = [
    ...Object.values(s.drafts)
      .filter((d) => snap.drafts[d.founderId] !== d.updatedAt)
      .map((d) => ({ founderId: d.founderId, data: d, updatedAt: d.updatedAt ?? now, deleted: false })),
    ...Object.keys(snap.drafts)
      .filter((id) => !s.drafts[id])
      .map((id) => ({ founderId: id, data: null, updatedAt: Math.max(now, snap.drafts[id] + 1), deleted: true })),
  ];
  const meetings = [
    ...Object.values(s.meetings)
      .filter((m) => snap.meetings[m.id] !== m.updatedAt)
      .map((m) => ({ id: m.id, data: m, updatedAt: m.updatedAt, deleted: false })),
    ...Object.keys(snap.meetings)
      .filter((id) => !s.meetings[id])
      .map((id) => ({ id, data: null, updatedAt: Math.max(now, snap.meetings[id] + 1), deleted: true })),
  ];
  if (!state && !drafts.length && !meetings.length) {
    setStatus("synced");
    return;
  }

  pushing = true;
  setStatus("syncing");
  try {
    const r = await api("POST", { state, drafts, meetings });
    if (!r.ok) throw new Error(`push ${r.status}`);
    const next = loadSnapshot();
    if (state) {
      next.stateHash = stHash;
      next.stateUpdatedAt = state.updatedAt;
    }
    for (const d of drafts) {
      if (d.deleted) delete next.drafts[d.founderId];
      else next.drafts[d.founderId] = d.updatedAt;
    }
    for (const m of meetings) {
      if (m.deleted) delete next.meetings[m.id];
      else next.meetings[m.id] = m.updatedAt;
    }
    saveSnapshot(next);
    setStatus("synced");
  } catch {
    setStatus("offline");
  } finally {
    pushing = false;
  }
  // edits made while the request was in flight
  schedulePush();
}

function schedulePush(delay = 1200) {
  if (!enabled) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, delay);
}

/** Called once from <Providers>. */
export function startSync() {
  if (started || typeof window === "undefined") return;
  started = true;

  // remember when profile/shortlist changed on this device (for conflict resolution)
  let lastHash = hash(syncedState(getState()));
  subscribe(() => {
    const h = hash(syncedState(getState()));
    if (h !== lastHash) {
      lastHash = h;
      const snap = loadSnapshot();
      if (h !== snap.stateHash) saveSnapshot({ ...snap, localStateAt: Date.now() });
    }
    schedulePush();
  });

  const refresh = () => {
    if (document.visibilityState !== "visible" || Date.now() - lastPull < 30_000) return;
    pullNow()
      .then((ok) => (ok ? pushNow() : undefined))
      .catch(() => setStatus("offline"));
  };
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("online", refresh);

  pullNow()
    .then((ok) => (ok ? pushNow() : undefined))
    .catch(() => setStatus("offline"));
}

/** Restore link: adopt the workspace and replace this device's data with the cloud copy. */
export async function restoreFromCloud(): Promise<"ok" | "disabled" | "error"> {
  paused = true;
  clearTimeout(pushTimer);
  while (pushing) await new Promise((r) => setTimeout(r, 50));
  try {
    const ok = await pullNow(true);
    if (!ok) return "disabled";
    setStatus("synced");
    return "ok";
  } catch {
    setStatus("offline");
    return "error";
  } finally {
    paused = false;
  }
}

/** Push immediately (e.g. right after a send), without waiting for the debounce. */
export function flushSync() {
  clearTimeout(pushTimer);
  void pushNow();
}
