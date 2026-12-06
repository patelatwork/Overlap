import { getDb } from "@/lib/server/db";
import { pull, push, PushSchema, TOKEN_RE, workspaceId } from "@/lib/server/workspace-repo";

/**
 * Cloud sync for a workspace. The client sends its secret token in `x-workspace-token`; we key rows by
 * sha256(token). Without DATABASE_URL this answers 501 and the client stays local-only.
 */
const MAX_BODY = 1_000_000;

function auth(req: Request) {
  const token = req.headers.get("x-workspace-token") ?? "";
  return TOKEN_RE.test(token) ? workspaceId(token) : null;
}

export async function GET(req: Request) {
  const db = await getDb().catch((e) => (console.error("sync: database error", e), undefined));
  if (db === null) return Response.json({ enabled: false }, { status: 501 });
  if (!db) return Response.json({ error: "Database unreachable" }, { status: 503 });
  const ws = auth(req);
  if (!ws) return Response.json({ error: "Missing or malformed workspace token" }, { status: 401 });
  return Response.json({ enabled: true, ...(await pull(db, ws)) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const db = await getDb().catch((e) => (console.error("sync: database error", e), undefined));
  if (db === null) return Response.json({ enabled: false }, { status: 501 });
  if (!db) return Response.json({ error: "Database unreachable" }, { status: 503 });
  const ws = auth(req);
  if (!ws) return Response.json({ error: "Missing or malformed workspace token" }, { status: 401 });

  const text = await req.text();
  if (text.length > MAX_BODY) return Response.json({ error: "Payload too large" }, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = PushSchema.safeParse(json);
  if (!parsed.success) return Response.json({ error: "Invalid payload" }, { status: 400 });

  await push(db, ws, parsed.data);
  return Response.json({ ok: true });
}
