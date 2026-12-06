/**
 * Two-"device" test of the browser sync engine (src/lib/sync.ts) against a running server with a database.
 * Each run is one device with its own file-backed localStorage.
 *   npx tsx scripts/test-sync-client.ts <device-file.json> <step>   (server at SYNC_BASE, default http://localhost:3123)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [file, step] = process.argv.slice(2);
const BASE = process.env.SYNC_BASE ?? "http://localhost:3123";
const mem: Record<string, string> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const g = globalThis as Record<string, unknown>;
g.localStorage = {
  getItem: (k: string) => mem[k] ?? null,
  setItem: (k: string, v: string) => void (mem[k] = v),
  removeItem: (k: string) => void delete mem[k],
};
g.window = Object.assign(globalThis, { location: { search: "", pathname: "/", origin: BASE }, addEventListener() {}, removeEventListener() {} });
g.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {}, visibilityState: "visible" };
const realFetch = fetch;
g.fetch = (u: string, init?: RequestInit) => realFetch(BASE + u, init);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const { actions, getState } = await import("../src/lib/store");
  const sync = await import("../src/lib/sync");
  const ws = await import("../src/lib/workspace");

  if (step === "A1") {
    sync.startSync();
    await wait(800);
    actions.setProfile({ ...(await import("../src/lib/sample")).SAMPLE_PROFILE, name: "Device A" });
    const now = Date.now();
    actions.upsertDraft({ id: "ritesh-arora", founderId: "ritesh-arora", startupId: "browserstack", subject: "Hello", body: "b", claims: [], engine: "template", tone: "warm", status: "sent", sentAt: now, followUpAt: now + 4 * 86_400_000, history: [], updatedAt: now });
    actions.upsertMeeting({ id: "mt1", founderId: "ritesh-arora", startsAt: now + 86_400_000, durationMin: 20, title: "Coffee chat", createdAt: now, updatedAt: now });
    await wait(2500);
    console.log("A1 token-len", ws.getToken().length, "drafts", Object.keys(getState().drafts).length, "meetings", Object.keys(getState().meetings).length);
    writeFileSync(process.env.TOKEN_OUT!, ws.getToken());
  }
  if (step === "B1") {
    ws.setToken(readFileSync(process.env.TOKEN_OUT!, "utf8"));
    const r = await sync.restoreFromCloud();
    sync.startSync();
    const s = getState();
    console.log("B1 restore", r, "| profile", s.profile?.name, "| draft status", s.drafts["ritesh-arora"]?.status, "| meeting", s.meetings["mt1"]?.title);
    // B edits: mark replied, delete meeting
    await wait(500);
    actions.patchDraft("ritesh-arora", { status: "replied" }, "Marked replied on B");
    actions.removeMeeting("mt1");
    await wait(2500);
  }
  if (step === "A2") {
    sync.startSync();
    await wait(2500);
    const s = getState();
    console.log("A2 after B's edits | draft status", s.drafts["ritesh-arora"]?.status, "| meetings left", Object.keys(s.meetings).length, "| profile", s.profile?.name);
  }
  writeFileSync(file, JSON.stringify(mem));
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
