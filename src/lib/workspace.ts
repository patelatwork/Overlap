"use client";
/**
 * The browser's private workspace token (the "key" to its cloud copy) and the record of what was last synced.
 * No accounts: whoever holds the token holds the workspace, which is why the restore link is shown as a secret.
 */
const TOKEN_KEY = "overlap:workspace";
const SNAP_KEY = "overlap:sync";
export const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

/** Versions the server is known to have, so only changed rows are pushed. */
export interface Snapshot {
  stateHash: string;
  stateUpdatedAt: number; // server version of profile/shortlist
  localStateAt: number; // when profile/shortlist last changed on this device
  drafts: Record<string, number>; // founderId → updatedAt
  meetings: Record<string, number>; // meeting id → updatedAt
}
export const EMPTY_SNAPSHOT: Snapshot = { stateHash: "", stateUpdatedAt: 0, localStateAt: 0, drafts: {}, meetings: {} };

function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function getToken(): string {
  let t = localStorage.getItem(TOKEN_KEY);
  if (!t || !TOKEN_RE.test(t)) {
    t = randomToken();
    localStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}

export function setToken(t: string) {
  localStorage.setItem(TOKEN_KEY, t);
  saveSnapshot(EMPTY_SNAPSHOT);
}

export function newWorkspace() {
  setToken(randomToken());
}

export function loadSnapshot(): Snapshot {
  try {
    return { ...EMPTY_SNAPSHOT, ...JSON.parse(localStorage.getItem(SNAP_KEY) || "{}") };
  } catch {
    return { ...EMPTY_SNAPSHOT };
  }
}

export function saveSnapshot(s: Snapshot) {
  localStorage.setItem(SNAP_KEY, JSON.stringify(s));
}

export function restoreLink() {
  return `${window.location.origin}/restore#${getToken()}`;
}
