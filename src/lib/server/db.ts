import "server-only";
import { mkdirSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { ensureSchema, type Query } from "./workspace-repo";

/**
 * DATABASE_URL picks the database:
 *  - postgres://… (Neon): Postgres over HTTP, works on Vercel functions with no connection pool to manage.
 *  - pglite:./.data/db : embedded Postgres saved to a local folder, for running sync locally with no account.
 *  - unset             : no cloud copy; the app stays local-only (browser storage) and still runs with zero keys.
 */
let q: Promise<Query | null> | undefined;
let ready: Promise<void> | null = null;

async function connect(): Promise<Query | null> {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = url.slice("pglite:".length);
    if (dir) mkdirSync(dir, { recursive: true });
    const pg = new PGlite(dir || undefined);
    return async (text, params) => (await pg.query(text, params ?? [])).rows as Record<string, unknown>[];
  }
  const sql = neon(url);
  return (text, params) => sql.query(text, params ?? []) as Promise<Record<string, unknown>[]>;
}

/** Creates tables on the first request after a cold start (idempotent: CREATE ... IF NOT EXISTS). */
export async function getDb(): Promise<Query | null> {
  q ??= connect();
  const query = await q;
  if (!query) return null;
  ready ??= ensureSchema(query).catch((e) => {
    ready = null;
    q = undefined; // reconnect on the next request
    throw e;
  });
  await ready;
  return query;
}
