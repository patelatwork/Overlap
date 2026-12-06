/**
 * Runs the founder-email pipeline over the whole database:
 *   candidates → MX / SPF / DMARC lookups → confidence score.
 *   npx tsx scripts/check-emails.ts
 * Output: src/data/email-checks.json (committed, so the hosted app shows real results instantly).
 * No email is ever sent and no mailbox is probed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { findEmail } from "../src/lib/email-finder";
import { StartupSchema, type Startup } from "../src/lib/types";

const startups: Startup[] = JSON.parse(readFileSync("src/data/startups.json", "utf8")).map((s: unknown) =>
  StartupSchema.parse(s),
);

async function main() {
  const out: Record<string, Awaited<ReturnType<typeof findEmail>>> = {};
  const t0 = Date.now();
  let mxOk = 0;
  let n = 0;
  for (const s of startups) {
    for (const f of s.founders) {
      const r = await findEmail(f.name, s.domain, f.email?.pattern);
      out[f.id] = r;
      n++;
      if (r.domain.acceptsMail) mxOk++;
      console.log(
        `${r.domain.acceptsMail ? "✓" : "✗"} ${s.domain.padEnd(20)} ${r.domain.provider.padEnd(10)} ${(r.best?.email ?? "-").padEnd(36)} ${r.best?.confidence ?? 0}`,
      );
    }
  }
  writeFileSync(
    "src/data/email-checks.json",
    JSON.stringify({ generatedAt: new Date().toISOString(), founders: n, domainsAcceptingMail: mxOk, ms: Date.now() - t0, results: out }, null, 2),
  );
  console.log(`\n${mxOk}/${n} founder domains accept mail · ${Date.now() - t0}ms`);
}
main();
