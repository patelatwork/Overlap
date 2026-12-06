import { founderIndex } from "@/lib/data";
import { findEmail } from "@/lib/email-finder";

/** Live re-run of the email pipeline for one founder (MX/SPF/DMARC via DNS). */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("founder") ?? "";
  const hit = founderIndex.get(id);
  if (!hit) return Response.json({ error: "Unknown founder" }, { status: 404 });
  const result = await findEmail(hit.founder.name, hit.startup.domain, hit.founder.email?.pattern);
  return Response.json(result);
}
