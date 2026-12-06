/**
 * Verifies every founder fact (school, past company) against the text of its cited sources.
 * Wikipedia via its public API (allowed by its terms); other sources via a single polite GET.
 *   npx tsx scripts/verify-facts.ts
 * Output: src/data/fact-checks.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { StartupSchema, type Startup } from "../src/lib/types";

const UA = "OverlapFactCheck/0.1 (educational project; contact via GitHub)";
const raw = JSON.parse(readFileSync("src/data/startups.json", "utf8"));
const startups: Startup[] = raw.map((s: unknown) => StartupSchema.parse(s));

const cache = new Map<string, string>();
const CACHE_DIR = "scripts/.cache";
if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sourceText(url: string): Promise<string> {
  if (cache.has(url)) return cache.get(url)!;
  const file = `${CACHE_DIR}/${createHash("sha1").update(url).digest("hex")}.txt`;
  if (existsSync(file)) {
    const t = readFileSync(file, "utf8");
    cache.set(url, t);
    return t;
  }
  let text = "";
  for (let attempt = 0; attempt < 4 && !text; attempt++) {
  if (attempt) await sleep(4000 * attempt);
  try {
    const u = new URL(url);
    if (u.hostname.endsWith("wikipedia.org")) {
      const title = decodeURIComponent(u.pathname.replace("/wiki/", ""));
      const api = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(title)}`;
      const res = await fetch(api, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(String(res.status));
      const j = await res.json();
      const pages = j?.query?.pages ?? {};
      text = Object.values(pages).map((p: any) => p.extract ?? "").join("\n");
    } else {
      const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
      const html = await r.text();
      text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
    }
  } catch {
    text = "";
  }
  await sleep(1500); // be polite: one request at a time, well under rate limits
  }
  text = text.replace(/\s+/g, " ");
  cache.set(url, text);
  if (text.length > 200) writeFileSync(file, text);
  else console.warn(`  ! could not read ${url}`);
  return text;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Alternate spellings a source may use for a fact. */
function variants(x: string): string[] {
  const v = [x];
  const m = x.match(/^IIT (.+)$/);
  if (m) v.push(`Indian Institute of Technology ${m[1]}`, `Indian Institute of Technology, ${m[1]}`, `IIT-${m[1]}`);
  if (x === "BITS Pilani") v.push("Birla Institute of Technology");
  if (x === "IIM Ahmedabad") v.push("Indian Institute of Management Ahmedabad", "Indian Institute of Management, Ahmedabad");
  if (x === "Boston Consulting Group") v.push("BCG");
  if (x === "UIDAI (Aadhaar)") v.push("UIDAI", "Aadhaar");
  if (x === "Wilson College, Mumbai") v.push("Wilson College");
  if (x === "The Wharton School") v.push("Wharton");
  if (x === "Carnegie Mellon University") v.push("Carnegie Mellon");
  if (x === "Stanford University") v.push("Stanford");
  if (x === "MNNIT Allahabad") v.push("MNNIT", "Motilal Nehru");
  if (x === "AIIMS Delhi") v.push("AIIMS", "All India Institute of Medical Sciences");
  if (x === "NMIMS Mumbai") v.push("NMIMS");
  if (x === "College of Engineering, Guindy") v.push("Guindy");
  if (x === "Harcourt Butler Technical University") v.push("Harcourt Butler");
  if (x === "Kotak Mahindra Capital") v.push("Kotak");
  if (x === "Bain & Company") v.push("Bain");
  if (x === "Sequoia Capital") v.push("Sequoia");
  if (x === "UC Berkeley") v.push("Berkeley");
  if (x === "IIT BHU") v.push("IIT (BHU)", "IIT-BHU");
  return v;
}

/** Distinctive words of a fact: "IIT Kanpur" → ["kanpur"], "Boston Consulting Group" → ["boston","consulting"] */
function keyTokens(fact: string): string[] {
  const generic = new Set(["iit", "iim", "nit", "iiit", "the", "of", "university", "college", "institute", "school", "group", "inc", "ltd", "research", "business", "technology"]);
  const words = norm(fact).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !generic.has(w));
  return words.length ? words.slice(0, 2) : [norm(fact)];
}

type FactCheck = { fact: string; kind: "school" | "company"; verified: boolean; source?: string };

async function main() {
  const out: Record<string, { checked: number; verified: number; facts: FactCheck[] }> = {};
  let total = 0;
  let ok = 0;
  for (const s of startups) {
    for (const f of s.founders) {
      const texts: { src: { url: string }; text: string }[] = [];
      for (const src of f.sources) texts.push({ src, text: norm(await sourceText(src.url)) });
      const names = [norm(f.name.split(" ").slice(-1)[0]), norm(f.name.split(" ")[0])];
      const facts: FactCheck[] = [];
      const check = (fact: string, kind: FactCheck["kind"]) => {
        const keys = keyTokens(fact);
        const hit = texts.find(({ text }) => {
          // exact phrase anywhere on a page that names the founder
          if (text.includes(names[0]) && variants(fact).some((v) => text.includes(norm(v)))) return true;
          // proximity: a distinctive word of the fact within 400 chars of the founder's name
          for (const n of names) {
            let i = text.indexOf(n);
            while (i >= 0) {
              const win = text.slice(Math.max(0, i - 400), i + 400);
              if (keys.length && keys.every((k) => win.includes(k))) return true;
              i = text.indexOf(n, i + n.length);
            }
          }
          return false;
        });
        facts.push({ fact, kind, verified: Boolean(hit), source: hit?.src.url });
      };
      f.education.forEach((e) => check(e.school, "school"));
      f.experience.forEach((r) => check(r.company, "company"));
      const v = facts.filter((x) => x.verified).length;
      total += facts.length;
      ok += v;
      out[f.id] = { checked: facts.length, verified: v, facts };
      const flag = facts.length === 0 ? "·" : v === facts.length ? "✓" : "✗";
      console.log(`${flag} ${s.name.padEnd(18)} ${f.name.padEnd(24)} ${v}/${facts.length}  ${facts.filter((x) => !x.verified).map((x) => x.fact).join(", ")}`);
    }
  }
  writeFileSync("src/data/fact-checks.json", JSON.stringify({ generatedAt: new Date().toISOString(), total, verified: ok, founders: out }, null, 2));
  console.log(`\n${ok}/${total} facts verified against cited sources.`);
}
main();
