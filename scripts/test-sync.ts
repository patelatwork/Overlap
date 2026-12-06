/**
 * Exercises the real sync SQL (src/lib/server/workspace-repo.ts) against an embedded Postgres (PGlite),
 * so the database layer is tested without a Neon account. Run: npx tsx scripts/test-sync.ts
 */
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { ensureSchema, pull, push, workspaceId, type Query } from "../src/lib/server/workspace-repo";

const pg = new PGlite();
const q: Query = async (text, params) => (await pg.query(text, params ?? [])).rows as Record<string, unknown>[];

const ws = workspaceId("test-token-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
const draft = (status: string, updatedAt: number, extra = {}) => ({
  id: "ritesh-arora", founderId: "ritesh-arora", startupId: "browserstack", subject: "Hi", body: "…",
  claims: [], engine: "llm", tone: "warm", status, history: [], updatedAt, ...extra,
});

async function main() {
  await ensureSchema(q);
  await ensureSchema(q); // idempotent

  // empty workspace
  assert.deepEqual((await pull(q, ws)).drafts, []);

  // push state + draft + meeting
  await push(q, ws, {
    state: { data: { profile: { name: "Test" }, shortlist: ["a"], dismissed: [] }, updatedAt: 100 },
    drafts: [{ founderId: "ritesh-arora", data: draft("sent", 200, { sentAt: 1_765_000_000_000 }), updatedAt: 200, deleted: false }],
    meetings: [{ id: "m1", data: { id: "m1", founderId: "ritesh-arora", startsAt: 1_765_500_000_000, title: "Coffee chat" }, updatedAt: 300, deleted: false }],
  });
  let r = await pull(q, ws);
  assert.equal(r.state.updatedAt, 100);
  assert.equal((r.state.data as { profile: { name: string } }).profile.name, "Test");
  assert.equal(r.drafts.length, 1);
  assert.equal(r.drafts[0].data!.status, "sent");
  assert.equal(r.meetings[0].data!.title, "Coffee chat");

  // typed columns are filled for querying
  const [row] = await q(`SELECT status, startup_id, sent_at IS NOT NULL AS has_sent FROM outreach WHERE workspace_id = $1`, [ws]);
  assert.deepEqual(row, { status: "sent", startup_id: "browserstack", has_sent: true });

  // stale write is ignored (last-write-wins by updatedAt)
  await push(q, ws, { drafts: [{ founderId: "ritesh-arora", data: draft("drafted", 150), updatedAt: 150, deleted: false }], meetings: [] });
  assert.equal((await pull(q, ws)).drafts[0].data!.status, "sent");
  await push(q, ws, { state: { data: { profile: null }, updatedAt: 50 }, drafts: [], meetings: [] });
  assert.equal((await pull(q, ws)).state.updatedAt, 100);

  // newer write wins
  await push(q, ws, { drafts: [{ founderId: "ritesh-arora", data: draft("replied", 400), updatedAt: 400, deleted: false }], meetings: [] });
  assert.equal((await pull(q, ws)).drafts[0].data!.status, "replied");

  // delete = tombstone
  await push(q, ws, { drafts: [], meetings: [{ id: "m1", data: null, updatedAt: 500, deleted: true }] });
  r = await pull(q, ws);
  assert.equal(r.meetings[0].deleted, true);
  assert.equal(r.meetings[0].data, null);

  // workspaces are isolated
  const other = workspaceId("other-token-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
  assert.equal((await pull(q, other)).drafts.length, 0);

  console.log("sync SQL: all checks passed");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
