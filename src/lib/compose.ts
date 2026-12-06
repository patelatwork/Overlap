import type { Match, Reason, UserProfile } from "./types";
import { personalReasons } from "./match";

export interface ComposeOptions {
  tone: "warm" | "crisp";
}

const first = (n: string) => n.trim().split(/\s+/)[0] || "";

function hookLine(r: Reason, m: Match, u: UserProfile, rs: Reason[] = []): string {
  const fn = first(m.founder.name);
  const s = m.startup;
  const both = rs.find((x) => x.kind === "school" && x.label.startsWith("Both"));
  const co = rs.find((x) => x.kind === "company");
  if (both && co) {
    return `I'm ${selfIntro(u)}, and I noticed we share two paths: ${both.label.replace("Both ", "")}, and time at ${co.label.replace("Both ex-", "")}.`;
  }
  switch (r.kind) {
    case "school": {
      const school = r.label.replace(/^Both /, "").replace(/ network$/, "");
      return r.label.startsWith("Both")
        ? `I'm ${selfIntro(u)}, and I noticed you studied at ${school} too.`
        : `I'm ${selfIntro(u)}, and as a fellow ${school} student I've followed what ${s.name} is building.`;
    }
    case "company": {
      const co = r.label.replace(/^Both ex-/, "");
      const mine = u.experience.find((e) => e.company.toLowerCase().includes(co.toLowerCase()));
      return `I'm ${selfIntro(u)}, and like you I spent time at ${co}${mine?.title ? `, where I was ${mine.title}` : ""}.`;
    }
    case "sector":
      return `I'm ${selfIntro(u)}, and ${r.label} is the space I keep building in, which is why ${s.name} (${lowerFirst(s.oneLiner)}) stood out to me.`;
    case "interest":
      return `I'm ${selfIntro(u)}, and I care about ${r.label} the way you clearly do, ${fn}.`;
    case "skill":
      return `I'm ${selfIntro(u)}, and I work day to day with ${r.label}, which ${s.name} builds with.`;
    case "city":
      return `I'm ${selfIntro(u)}, based in ${r.label}, where ${s.name} is building.`;
    default:
      return `I'm ${selfIntro(u)}, and ${s.name} (${lowerFirst(s.oneLiner)}) is a company I'd genuinely like to work at.`;
  }
}

function lowerFirst(s: string) {
  return /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

function selfIntro(u: UserProfile): string {
  if (u.headline) {
    const h = lowerFirst(u.headline.replace(/\.$/, ""));
    return /^(a|an|the|currently|working|building|studying)/i.test(h) || /^[A-Z]/.test(h) ? h : withArticle(h);
  }
  const e = u.education[0];
  if (e) return `a ${e.degree ? e.degree + " " : ""}student at ${e.school}`;
  const r = u.experience[0];
  if (r) return `${r.title ? "a " + r.title : "working"} at ${r.company}`;
  return u.name || "an engineer";
}

function proofLine(u: UserProfile, m: Match): string | null {
  const p = u.projects[0];
  if (p) return `Recently I built ${p.name}: ${lowerFirst(p.summary.replace(/\.$/, ""))}.`;
  const r = u.experience.find((x) => x.title);
  if (r) return `Most recently I was ${r.title} at ${r.company}.`;
  if (u.achievements[0]) return `${u.achievements[0].replace(/\.$/, "")}.`;
  if (u.skills.length) return `I work mostly with ${u.skills.slice(0, 3).join(", ")}.`;
  return null;
}

function secondHook(rs: Reason[], m: Match): string | null {
  const r = rs[1];
  if (!r) return null;
  if (r.kind === "company" || r.kind === "school") return null; // avoid stacking credential lines
  if (r.kind === "sector") return `What ${m.startup.name} is doing in ${r.label} is exactly the kind of problem I want to work on.`;
  if (r.kind === "skill") return `My stack (${r.label}) overlaps with what your team uses.`;
  return null;
}

export function composeTemplate(u: UserProfile, m: Match, opts: ComposeOptions) {
  const rs = personalReasons(m);
  const fn = first(m.founder.name);
  const goal = u.goal || "an internship";
  const lines: string[] = [];
  lines.push(`Hi ${fn},`);
  lines.push("");
  const body: string[] = [];
  body.push(hookLine(rs[0] ?? m.reasons[0] ?? ({ kind: "hiring" } as Reason), m, u, rs));
  if (opts.tone === "warm") {
    const s2 = secondHook(rs, m);
    if (s2) body.push(s2);
  }
  const proof = proofLine(u, m);
  if (proof) body.push(proof);
  body.push(
    opts.tone === "warm"
      ? `I'm exploring ${withArticle(goal)} and would love to contribute at ${m.startup.name}. Would you be open to a 15-minute chat next week?`
      : `I'm looking for ${withArticle(goal)} at ${m.startup.name}. Open to a 15-minute chat?`,
  );
  lines.push(body.join(" "));
  lines.push("");
  lines.push(opts.tone === "warm" ? "Thanks for reading," : "Thanks,");
  lines.push(u.name || "");

  const topR = rs[0];
  const subject = topR
    ? topR.kind === "school"
      ? `${topR.label.startsWith("Both") ? "Fellow " + topR.label.replace("Both ", "") : topR.label.replace(" network", "")} student → ${m.startup.name}`
      : topR.kind === "company"
        ? `Ex-${topR.label.replace("Both ex-", "")} too, keen on ${m.startup.name}`
        : `${goal[0].toUpperCase() + goal.slice(1)} at ${m.startup.name}?`
    : `${goal[0].toUpperCase() + goal.slice(1)} at ${m.startup.name}?`;

  return { subject, body: lines.join("\n").trim() };
}

function withArticle(s: string) {
  const t = s.trim();
  if (/^(a|an|the)\s/i.test(t)) return t;
  return /^[aeiou]/i.test(t) ? `an ${t}` : `a ${t}`;
}
