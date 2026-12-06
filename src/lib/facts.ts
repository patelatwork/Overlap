import type { Founder, Match, Startup, UserProfile } from "./types";
import { factChecksFor } from "./data";

/** A citable fact. Ids: U* = about the user, F* = about the founder, C* = about the company. */
export interface Fact {
  id: string;
  side: "user" | "founder" | "company";
  text: string;
  /** founder facts only: was this found in the cited source text by scripts/verify-facts.ts */
  verified?: boolean;
}

export function userFacts(u: UserProfile): Fact[] {
  const out: string[] = [];
  if (u.headline) out.push(u.headline);
  u.education.forEach((e) =>
    out.push(`${[e.degree, e.field].filter(Boolean).join(" in ") || "Studied"} at ${e.school}${e.year ? ` (${e.year})` : ""}`),
  );
  u.experience.forEach((r) => out.push(`${r.title ? r.title + " at " : "Worked at "}${r.company}`));
  u.projects.forEach((p) => out.push(`Built ${p.name}: ${p.summary}`));
  u.achievements.forEach((a) => out.push(a));
  if (u.skills.length) out.push(`Skills: ${u.skills.slice(0, 10).join(", ")}`);
  if (u.interests.length) out.push(`Interested in ${u.interests.slice(0, 8).join(", ")}`);
  if (u.goal) out.push(`Looking for: ${u.goal}`);
  if (u.pitch) out.push(`In their words: ${u.pitch}`);
  if (u.city) out.push(`Based in ${u.city}`);
  return out.map((text, i) => ({ id: `U${i + 1}`, side: "user", text }));
}

export function founderFacts(f: Founder, s: Startup): Fact[] {
  const checks = factChecksFor(f.id);
  const ok = (x: string) => checks.find((c) => c.fact === x)?.verified ?? false;
  const fo: { text: string; verified?: boolean }[] = [{ text: `${f.name} is ${f.role} of ${s.name}`, verified: true }];
  f.education.forEach((e) => fo.push({ text: `${f.name.split(" ")[0]} studied at ${e.school}${e.degree ? ` (${e.degree})` : ""}`, verified: ok(e.school) }));
  f.experience.forEach((r) =>
    fo.push({ text: `${f.name.split(" ")[0]} previously ${r.title ? `was ${r.title} at` : "worked at"} ${r.company}`, verified: ok(r.company) }),
  );
  const co: string[] = [
    `${s.name}: ${s.oneLiner}`,
    s.description,
    `${s.name} was founded in ${s.founded}, based in ${s.city}`,
  ];
  if (s.lastRaise) co.push(`${s.name} last raise: ${s.lastRaise}`);
  if (s.hiringUrl) co.push(`${s.name} has an open careers page`);
  return [
    ...fo.map((x, i) => ({ id: `F${i + 1}`, side: "founder" as const, text: x.text, verified: x.verified })),
    ...co.map((text, i) => ({ id: `C${i + 1}`, side: "company" as const, text })),
  ];
}

export function allFacts(u: UserProfile, m: Match): Fact[] {
  return [...userFacts(u), ...founderFacts(m.founder, m.startup)];
}
