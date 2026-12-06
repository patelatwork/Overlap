import { founderIndex } from "@/lib/data";
import { composeTemplate } from "@/lib/compose";
import { allFacts } from "@/lib/facts";
import { chatJSON, llmAvailable, llmModel } from "@/lib/llm";
import { personalReasons, scoreFounder } from "@/lib/match";
import { UserProfileSchema } from "@/lib/types";
import { truthScore, verifyClaims } from "@/lib/verify-claims";

const SYSTEM = `You write short cold emails from a student/early-career person to a startup founder in India.
Rules (follow all):
- Use ONLY the numbered facts provided. Every specific detail (names, schools, companies, numbers, products) must come from a fact.
- Never claim things not in the facts: no "I've followed you for years", no invented metrics, no fake familiarity.
- Facts marked (unverified) could not be confirmed by a source: never open with them or build the email on them.
- Open with the strongest genuine overlap between the sender and the founder (given as OVERLAPS).
- One sentence on what the sender has built or done (from U facts). One clear, low-friction ask (a 15-minute chat).
- 70–110 words in the body. Plain, warm, specific. No buzzwords, no "I hope this email finds you well", no em dashes.
- Greeting "Hi <founder first name>," and sign off with the sender's first name.
- Subject: under 8 words, specific, lowercase-friendly, no clickbait.
Return JSON: {"subject": string, "body": string, "cites": [{"sentence": string, "facts": string[]}]}`;

export async function POST(req: Request) {
  const j = await req.json();
  const user = UserProfileSchema.parse(j.user ?? {});
  const tone: "warm" | "crisp" = j.tone === "crisp" ? "crisp" : "warm";
  const hit = founderIndex.get(String(j.founderId));
  if (!hit) return Response.json({ error: "Unknown founder" }, { status: 404 });

  const match = scoreFounder(user, hit.founder, hit.startup);
  const facts = allFacts(user, match);
  const extra = [user.name, hit.founder.name, hit.startup.name, user.goal];
  const template = composeTemplate(user, match, { tone });

  if (!llmAvailable() || j.engine === "template") {
    const claims = verifyClaims(template.body, facts, extra);
    return Response.json({ ...template, claims, truth: truthScore(claims), engine: "template", reasons: match.reasons });
  }

  const overlaps = personalReasons(match)
    .map((r) => `- ${r.detail}`)
    .join("\n");
  const prompt = `FACTS:\n${facts.map((f) => `${f.id}: ${f.text}${f.verified === false ? " (unverified)" : ""}`).join("\n")}\n\nOVERLAPS (ranked):\n${overlaps || "- (no personal overlap; lead with genuine interest in the company's work)"}\n\nSENDER NAME: ${user.name || "(unknown)"}\nGOAL: ${user.goal || "an internship"}\nTONE: ${tone === "warm" ? "warm and personal" : "crisp and brief (under 80 words)"}${j.instruction ? `\nEXTRA INSTRUCTION FROM SENDER: ${String(j.instruction).slice(0, 200)}` : ""}`;

  try {
    let out = await chatJSON<{ subject: string; body: string }>(SYSTEM, prompt, { temperature: 0.5 });
    let claims = verifyClaims(out.body, facts, extra);
    // One repair pass: tell the model exactly which sentences it can't back up.
    const bad = claims.filter((c) => c.status === "unsupported");
    if (bad.length) {
      out = await chatJSON<{ subject: string; body: string }>(
        SYSTEM,
        `${prompt}\n\nYOUR PREVIOUS DRAFT:\n${out.body}\n\nThese sentences contain details not in the facts. Rewrite the email without them:\n${bad.map((b) => `- "${b.text}" (${b.sources[0]?.fact})`).join("\n")}`,
        { temperature: 0.2 },
      );
      claims = verifyClaims(out.body, facts, extra);
    }
    return Response.json({ subject: out.subject, body: out.body, claims, truth: truthScore(claims), engine: "llm", model: llmModel(), reasons: match.reasons });
  } catch (e) {
    console.warn("draft: LLM failed, using template", e);
    const claims = verifyClaims(template.body, facts, extra);
    return Response.json({ ...template, claims, truth: truthScore(claims), engine: "template", reasons: match.reasons });
  }
}
