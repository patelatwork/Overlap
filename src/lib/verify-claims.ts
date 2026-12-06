import type { Claim } from "./types";
import type { Fact } from "./facts";

/**
 * Receipts engine. Deterministic, no LLM.
 * 1. Split the email body into sentences.
 * 2. Pull out the "specific" tokens of each sentence: proper nouns, acronyms, numbers.
 *    These are the things that can be false ("IIT Delhi", "2019", "Flipkart").
 * 3. A sentence is SUPPORTED if every specific token appears in some fact, and it is linked to
 *    the facts that share the most tokens with it.
 *    It is UNSUPPORTED if it has a specific token found in no fact (a likely hallucination).
 *    It is NEUTRAL if it has no specific claims ("Would you be open to a quick chat?").
 */

const STOP = new Set(
  "i i'm i've i'd i'll hi hey hello dear thanks thank best regards cheers warm warmly would could we you your my me our it this that the a an and or but so if as at in on of for to with from by is are was were be been am do did have has had would love open next week quick chat call minutes minute happy glad sincerely looking forward ps p.s. also really recently currently today tomorrow monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december".split(
    " ",
  ),
);

export function splitSentences(body: string): string[] {
  return body
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Proper nouns / acronyms / numbers, merged into multi-word spans ("IIT Bombay", "Series B"). */
export function specificTokens(sentence: string): string[] {
  const words = sentence.replace(/[“”"(),:;!?]/g, " ").split(/\s+/).filter(Boolean);
  const spans: string[] = [];
  let cur: string[] = [];
  words.forEach((w, i) => {
    const bare = w.replace(/[.'’]+$/g, "").replace(/'s$|’s$/i, "");
    const isNum = /\d/.test(bare);
    const isCap = /^[A-Z]/.test(bare) && !(i === 0 && !/^[A-Z]{2,}/.test(bare)) && !STOP.has(bare.toLowerCase());
    const special = /[A-Z].*[A-Z]/.test(bare) || /\.[a-z]{2,}$/.test(bare); // IITB, CRED, cult.fit
    if (isNum || isCap || special) cur.push(bare);
    else if (cur.length) {
      spans.push(cur.join(" "));
      cur = [];
    }
  });
  if (cur.length) spans.push(cur.join(" "));
  // conversational asks ("15-minute chat", "10 mins") aren't factual claims
  return spans.filter((s) => s.length > 1 && !STOP.has(s.toLowerCase()) && !/^\d{1,2}[- ]?(minute|min|mins|minutes)$/i.test(s));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#.]/g, " ").replace(/\s+/g, " ").trim();

/** All facts containing the token, best one per side (user / founder / company). */
function tokenInFacts(tok: string, facts: Fact[], extra: string[]): Fact[] | "extra" | null {
  const t = norm(tok);
  if (!t) return "extra";
  const parts = t.split(" ");
  const bySide = new Map<string, Fact>();
  for (const f of facts) {
    const ft = ` ${norm(f.text)} `;
    if ((ft.includes(t) || parts.every((p) => ft.includes(p))) && !bySide.has(f.side)) bySide.set(f.side, f);
  }
  if (bySide.size) return [...bySide.values()];
  if (extra.some((e) => e && norm(e).includes(t))) return "extra";
  return null;
}

const CONTENT = (s: string) =>
  new Set(
    norm(s)
      .split(" ")
      .filter((w) => w.length > 3 && !STOP.has(w)),
  );

export function verifyClaims(body: string, facts: Fact[], extra: string[] = []): Claim[] {
  return splitSentences(body).map((text) => {
    // greetings & sign-offs ("Hi Lalit,", "Thanks,", "Aarav Mehta") are not claims
    if (/^(hi|hello|hey|dear)\b[^.!?]{0,40},?$/i.test(text) || /^(thanks|thank you|best|regards|cheers|warmly)\b[^.!?]{0,30},?$/i.test(text) || extra.some((e) => e && e.trim() === text.trim()))
      return { text, sources: [], status: "neutral" as const };
    const toks = specificTokens(text);
    const hits = new Map<string, Fact>();
    const missing: string[] = [];
    for (const tok of toks) {
      const f = tokenInFacts(tok, facts, extra);
      if (f === null) missing.push(tok);
      else if (f !== "extra") f.forEach((x) => hits.set(x.id, x));
    }
    // also link by content-word overlap (catches "both studied engineering" style lines)
    const cw = CONTENT(text);
    for (const f of facts) {
      const fw = CONTENT(f.text);
      let n = 0;
      cw.forEach((w) => fw.has(w) && n++);
      if (n >= 2 && hits.size < 4) hits.set(f.id, f);
    }
    // keep founder-side evidence visible: founder first, then you, then company
    const order = { founder: 0, user: 1, company: 2 } as const;
    const sources = [...hits.values()]
      .sort((a, b) => order[a.side] - order[b.side])
      .slice(0, 4)
      .map((f) => ({ side: f.side, fact: f.text, verified: f.side === "founder" ? f.verified !== false : true }));
    if (missing.length)
      return {
        text,
        sources: [{ side: "user" as const, fact: `Not found in any fact: ${missing.join(", ")}` }, ...sources],
        status: "unsupported" as const,
      };
    if (!sources.length) return { text, sources: [], status: "neutral" as const };
    return { text, sources, status: "supported" as const };
  });
}

export function truthScore(claims: Claim[]): number {
  const factual = claims.filter((c) => c.status !== "neutral");
  if (!factual.length) return 100;
  return Math.round((100 * factual.filter((c) => c.status === "supported").length) / factual.length);
}
