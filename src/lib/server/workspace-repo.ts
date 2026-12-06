/**
 * Workspace persistence (Postgres). Driver-agnostic: every function takes a `Query`, so the same SQL runs on
 * Neon in production and on an embedded Postgres (PGlite) in scripts/test-sync.ts.
 *
 * Identity model: no accounts. The browser holds a random secret token; we store only sha256(token) as the
 * workspace id, so a database leak does not reveal anyone's restore link.
 *
 * Conflict rule: last write wins per row, by the client's `updatedAt` (ms). Deletes are tombstones
 * (`deleted = true`) so a delete on one device reaches the others.
 */
import { createHash } from "node:crypto";
import { z } from "zod";

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS workspaces (
     id               TEXT PRIMARY KEY,               -- sha256(token), never the token itself
     state            JSONB,                          -- profile, shortlist, dismissed
     state_updated_at BIGINT NOT NULL DEFAULT 0,
     created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
     last_seen_at     TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS outreach (
     workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
     founder_id   TEXT NOT NULL,
     startup_id   TEXT,
     status       TEXT,                               -- drafted | sent | replied | meeting | closed
     subject      TEXT,
     sent_at      TIMESTAMPTZ,
     follow_up_at TIMESTAMPTZ,
     data         JSONB NOT NULL,                     -- full draft: body, claims (receipts), history
     updated_at   BIGINT NOT NULL,
     deleted      BOOLEAN NOT NULL DEFAULT false,
     PRIMARY KEY (workspace_id, founder_id)
   )`,
  `CREATE INDEX IF NOT EXISTS outreach_status_idx ON outreach (workspace_id, status)`,
  `CREATE TABLE IF NOT EXISTS meetings (
     workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
     id           TEXT NOT NULL,
     founder_id   TEXT,
     starts_at    TIMESTAMPTZ,
     data         JSONB NOT NULL,                     -- title, duration, location, notes
     updated_at   BIGINT NOT NULL,
     deleted      BOOLEAN NOT NULL DEFAULT false,
     PRIMARY KEY (workspace_id, id)
   )`,
  `CREATE INDEX IF NOT EXISTS meetings_starts_idx ON meetings (workspace_id, starts_at)`,
];

export const TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;
export const workspaceId = (token: string) => createHash("sha256").update(token).digest("hex");

const MAX_ITEMS = 500;
const Json = z.record(z.string(), z.unknown());

export const PushSchema = z.object({
  state: z.object({ data: Json, updatedAt: z.number().int().nonnegative() }).optional(),
  drafts: z
    .array(z.object({ founderId: z.string().max(120), data: Json.nullable(), updatedAt: z.number().int().nonnegative(), deleted: z.boolean() }))
    .max(MAX_ITEMS)
    .default([]),
  meetings: z
    .array(z.object({ id: z.string().max(120), data: Json.nullable(), updatedAt: z.number().int().nonnegative(), deleted: z.boolean() }))
    .max(MAX_ITEMS)
    .default([]),
});
export type PushPayload = z.infer<typeof PushSchema>;

export interface PullResult {
  state: { data: Record<string, unknown> | null; updatedAt: number };
  drafts: { founderId: string; data: Record<string, unknown> | null; updatedAt: number; deleted: boolean }[];
  meetings: { id: string; data: Record<string, unknown> | null; updatedAt: number; deleted: boolean }[];
}

export async function ensureSchema(q: Query) {
  for (const stmt of SCHEMA) await q(stmt);
}

const num = (v: unknown) => (v == null ? null : Number(v));
const str = (v: unknown) => (typeof v === "string" ? v : null);

export async function pull(q: Query, wsId: string): Promise<PullResult> {
  const [ws] = await q(`UPDATE workspaces SET last_seen_at = now() WHERE id = $1 RETURNING state, state_updated_at`, [wsId]);
  if (!ws) return { state: { data: null, updatedAt: 0 }, drafts: [], meetings: [] };
  const drafts = await q(`SELECT founder_id, data, updated_at, deleted FROM outreach WHERE workspace_id = $1`, [wsId]);
  const meetings = await q(`SELECT id, data, updated_at, deleted FROM meetings WHERE workspace_id = $1`, [wsId]);
  return {
    state: { data: (ws.state as Record<string, unknown>) ?? null, updatedAt: Number(ws.state_updated_at) },
    drafts: drafts.map((r) => ({ founderId: String(r.founder_id), data: r.deleted ? null : (r.data as Record<string, unknown>), updatedAt: Number(r.updated_at), deleted: Boolean(r.deleted) })),
    meetings: meetings.map((r) => ({ id: String(r.id), data: r.deleted ? null : (r.data as Record<string, unknown>), updatedAt: Number(r.updated_at), deleted: Boolean(r.deleted) })),
  };
}

export async function push(q: Query, wsId: string, p: PushPayload) {
  await q(`INSERT INTO workspaces (id) VALUES ($1) ON CONFLICT (id) DO UPDATE SET last_seen_at = now()`, [wsId]);

  if (p.state) {
    await q(
      `UPDATE workspaces SET state = $2::jsonb, state_updated_at = $3 WHERE id = $1 AND state_updated_at <= $3`,
      [wsId, JSON.stringify(p.state.data), p.state.updatedAt],
    );
  }

  if (p.drafts.length) {
    const rows = p.drafts.map((d) => ({
      founder_id: d.founderId,
      startup_id: str(d.data?.startupId),
      status: str(d.data?.status),
      subject: str(d.data?.subject)?.slice(0, 300) ?? null,
      sent_at: num(d.data?.sentAt),
      follow_up_at: num(d.data?.followUpAt),
      data: d.deleted ? {} : d.data,
      updated_at: d.updatedAt,
      deleted: d.deleted,
    }));
    await q(
      `INSERT INTO outreach (workspace_id, founder_id, startup_id, status, subject, sent_at, follow_up_at, data, updated_at, deleted)
       SELECT $1, x.founder_id, x.startup_id, x.status, x.subject,
              CASE WHEN x.sent_at IS NULL THEN NULL ELSE to_timestamp(x.sent_at / 1000.0) END,
              CASE WHEN x.follow_up_at IS NULL THEN NULL ELSE to_timestamp(x.follow_up_at / 1000.0) END,
              x.data, x.updated_at, x.deleted
       FROM jsonb_to_recordset($2::jsonb) AS x(founder_id TEXT, startup_id TEXT, status TEXT, subject TEXT,
            sent_at BIGINT, follow_up_at BIGINT, data JSONB, updated_at BIGINT, deleted BOOLEAN)
       ON CONFLICT (workspace_id, founder_id) DO UPDATE SET
         startup_id = EXCLUDED.startup_id, status = EXCLUDED.status, subject = EXCLUDED.subject,
         sent_at = EXCLUDED.sent_at, follow_up_at = EXCLUDED.follow_up_at, data = EXCLUDED.data,
         updated_at = EXCLUDED.updated_at, deleted = EXCLUDED.deleted
       WHERE outreach.updated_at <= EXCLUDED.updated_at`,
      [wsId, JSON.stringify(rows)],
    );
  }

  if (p.meetings.length) {
    const rows = p.meetings.map((m) => ({
      id: m.id,
      founder_id: str(m.data?.founderId),
      starts_at: num(m.data?.startsAt),
      data: m.deleted ? {} : m.data,
      updated_at: m.updatedAt,
      deleted: m.deleted,
    }));
    await q(
      `INSERT INTO meetings (workspace_id, id, founder_id, starts_at, data, updated_at, deleted)
       SELECT $1, x.id, x.founder_id,
              CASE WHEN x.starts_at IS NULL THEN NULL ELSE to_timestamp(x.starts_at / 1000.0) END,
              x.data, x.updated_at, x.deleted
       FROM jsonb_to_recordset($2::jsonb) AS x(id TEXT, founder_id TEXT, starts_at BIGINT, data JSONB, updated_at BIGINT, deleted BOOLEAN)
       ON CONFLICT (workspace_id, id) DO UPDATE SET
         founder_id = EXCLUDED.founder_id, starts_at = EXCLUDED.starts_at, data = EXCLUDED.data,
         updated_at = EXCLUDED.updated_at, deleted = EXCLUDED.deleted
       WHERE meetings.updated_at <= EXCLUDED.updated_at`,
      [wsId, JSON.stringify(rows)],
    );
  }
}
