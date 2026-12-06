"use client";
import { useSyncExternalStore } from "react";

/**
 * Current time, rounded to the minute and refreshed every minute. Returns 0 during prerender and hydration, so
 * server and client markup match; pages treat 0 as "time not known yet".
 */
const minute = () => Math.floor(Date.now() / 60_000) * 60_000;

function subscribe(cb: () => void) {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
}

export function useNow() {
  return useSyncExternalStore(subscribe, minute, () => 0);
}
