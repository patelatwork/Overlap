/**
 * Founder email finding: pattern generation + DNS-level verification.
 * Server-only (uses node:dns). Pure helpers are exported for the UI too via email-patterns.ts.
 */
import { promises as dns } from "node:dns";
import { candidates, type Candidate } from "./email-patterns";

export interface DomainCheck {
  domain: string;
  mx: { exchange: string; priority: number }[];
  provider: "google" | "microsoft" | "zoho" | "other" | "none";
  spf: boolean;
  dmarc: boolean;
  acceptsMail: boolean;
}

export interface EmailCheck {
  domain: DomainCheck;
  candidates: (Candidate & { confidence: number })[];
  best: (Candidate & { confidence: number }) | null;
  steps: { label: string; ok: boolean; detail: string }[];
  checkedAt: number;
}

function providerOf(mx: string[]): DomainCheck["provider"] {
  const s = mx.join(" ").toLowerCase();
  if (!s) return "none";
  if (s.includes("google") || s.includes("googlemail")) return "google";
  if (s.includes("outlook") || s.includes("protection.outlook")) return "microsoft";
  if (s.includes("zoho")) return "zoho";
  return "other";
}

async function txt(name: string): Promise<string[]> {
  try {
    return (await dns.resolveTxt(name)).map((r) => r.join(""));
  } catch {
    return [];
  }
}

export async function checkDomain(domain: string): Promise<DomainCheck> {
  let mx: { exchange: string; priority: number }[] = [];
  try {
    mx = (await dns.resolveMx(domain)).sort((a, b) => a.priority - b.priority);
  } catch {
    mx = [];
  }
  const [root, dmarc] = await Promise.all([txt(domain), txt(`_dmarc.${domain}`)]);
  return {
    domain,
    mx,
    provider: providerOf(mx.map((m) => m.exchange)),
    spf: root.some((r) => r.startsWith("v=spf1")),
    dmarc: dmarc.some((r) => r.startsWith("v=DMARC1")),
    acceptsMail: mx.length > 0 && !(mx.length === 1 && mx[0].exchange === ""), // null MX = "."
  };
}

/**
 * Confidence model (0–100), explained in the methodology doc:
 *  - domain must accept mail (MX) or it's 0
 *  - prior for the pattern (how common it is at Indian startups: first@ dominates at founder level)
 *  - boosted if the pattern was learned from a published address at the same domain
 *  - Google Workspace / M365 domains don't allow reliable SMTP RCPT probing (often catch-all-ish),
 *    so we cap confidence without a published-pattern signal.
 */
export function scoreCandidates(
  list: Candidate[],
  d: DomainCheck,
  knownPattern?: string,
): (Candidate & { confidence: number })[] {
  return list
    .map((c) => {
      if (!d.acceptsMail) return { ...c, confidence: 0 };
      let conf = c.prior;
      if (knownPattern && c.pattern === knownPattern) conf = Math.max(conf, 88);
      if (d.spf) conf += 3;
      if (d.dmarc) conf += 2;
      if (!knownPattern) conf = Math.min(conf, 72);
      return { ...c, confidence: Math.min(97, Math.round(conf)) };
    })
    .sort((a, b) => b.confidence - a.confidence);
}

export async function findEmail(name: string, domain: string, knownPattern?: string): Promise<EmailCheck> {
  const steps: EmailCheck["steps"] = [];
  const list = candidates(name, domain);
  steps.push({ label: "Generate candidates", ok: list.length > 0, detail: `${list.length} common patterns for "${name}"` });

  const d = await checkDomain(domain);
  steps.push({
    label: "MX lookup",
    ok: d.acceptsMail,
    detail: d.acceptsMail ? `${d.mx.length} mail server(s) · ${d.provider === "other" ? d.mx[0]?.exchange : d.provider}` : "Domain does not accept email",
  });
  steps.push({ label: "SPF record", ok: d.spf, detail: d.spf ? "Sender policy published" : "No SPF found" });
  steps.push({ label: "DMARC record", ok: d.dmarc, detail: d.dmarc ? "DMARC policy published" : "No DMARC found" });
  steps.push({
    label: "Pattern signal",
    ok: Boolean(knownPattern),
    detail: knownPattern ? `Learned from a published address: ${knownPattern}` : "No published address; using priors",
  });

  const scored = scoreCandidates(list, d, knownPattern);
  steps.push({
    label: "SMTP mailbox probe",
    ok: false,
    detail: "Skipped: port 25 is blocked on serverless hosts. Done by a paid verifier at scale (see doc)",
  });
  return { domain: d, candidates: scored, best: scored[0] ?? null, steps, checkedAt: Date.now() };
}
