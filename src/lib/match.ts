import type { Founder, Match, Reason, Startup, UserProfile } from "./types";
import { SECTORS, STAGES, canonCity, canonCompany, canonSchool, inferSectors, schoolFamily } from "./taxonomy";

/**
 * Deterministic, explainable ranking.
 * Every point of score comes from a Reason that cites one user fact and one founder/company fact,
 * so the UI can show "why" and the email writer can only use real overlaps.
 */
export const WEIGHTS = {
  sameSchool: 30,
  schoolFamily: 10,
  sameCompany: 28,
  sector: 14, // per matching sector, capped
  sectorCap: 22,
  city: 8,
  skill: 4, // per matching skill, capped
  skillCap: 12,
  stage: 6,
  interest: 5,
  interestCap: 10,
  hiring: 4,
} as const;

const MAX_RAW = 30 + 28 + 22 + 8 + 12 + 6 + 10 + 4; // = 120, a "perfect" overlap

const firstName = (n: string) => n.split(" ")[0];

export function userSectors(u: UserProfile): string[] {
  const explicit = u.sectors ?? [];
  const inferred = inferSectors([...u.interests, ...u.skills, u.pitch, u.goal, ...u.projects.map((p) => p.summary)]);
  return Array.from(new Set([...explicit, ...inferred]));
}

export function scoreFounder(u: UserProfile, f: Founder, s: Startup): Match {
  const reasons: Reason[] = [];
  const fn = firstName(f.name);

  // 1. Education
  const uSchools = u.education.map((e) => canonSchool(e.school));
  const fSchools = f.education.map((e) => canonSchool(e.school));
  const shared = uSchools.find((x) => fSchools.includes(x));
  if (shared) {
    const fe = f.education.find((e) => canonSchool(e.school) === shared)!;
    reasons.push({
      kind: "school",
      label: `Both ${shared}`,
      detail: `You studied at ${shared}; ${fn} ${fe.degree ? `did a ${fe.degree} ` : "studied "}there${fe.year ? ` (${fe.year})` : ""}.`,
      weight: WEIGHTS.sameSchool,
      userFact: `Studied at ${shared}`,
      founderFact: `${fe.degree ? fe.degree + ", " : ""}${shared}${fe.year ? ` ${fe.year}` : ""}`,
    });
  } else {
    for (const us of uSchools) {
      const fam = schoolFamily(us);
      const match = fam && fSchools.find((x) => schoolFamily(x) === fam);
      if (match) {
        reasons.push({
          kind: "school",
          label: `${fam} network`,
          detail: `You're from ${us}; ${fn} is from ${match}: same ${fam} network.`,
          weight: WEIGHTS.schoolFamily,
          userFact: `Studied at ${us}`,
          founderFact: `Studied at ${match}`,
        });
        break;
      }
    }
  }

  // 2. Past companies
  const uCos = u.experience.map((r) => canonCompany(r.company));
  const fCos = f.experience.map((r) => canonCompany(r.company));
  const sharedCo = uCos.find((c) => fCos.includes(c));
  if (sharedCo) {
    const fr = f.experience.find((r) => canonCompany(r.company) === sharedCo)!;
    reasons.push({
      kind: "company",
      label: `Both ex-${sharedCo}`,
      detail: `You worked at ${sharedCo}; so did ${fn}${fr.title ? ` (${fr.title})` : ""}.`,
      weight: WEIGHTS.sameCompany,
      userFact: `Worked at ${sharedCo}`,
      founderFact: `${fr.title ? fr.title + " at " : "Worked at "}${sharedCo}`,
    });
  }

  // 3. Sector fit
  const uSec = userSectors(u);
  const secHits = s.sectors.filter((x) => uSec.includes(x));
  if (secHits.length) {
    const w = Math.min(WEIGHTS.sectorCap, secHits.length * WEIGHTS.sector);
    const labels = secHits.map((k) => SECTORS[k]?.label ?? k);
    reasons.push({
      kind: "sector",
      label: labels.slice(0, 2).join(" + "),
      detail: `You're into ${labels.join(", ")}; ${s.name} builds in ${labels.join(", ")}.`,
      weight: w,
      userFact: `Interested in ${labels.join(", ")}`,
      founderFact: `${s.name}: ${s.oneLiner}`,
    });
  }

  // 4. City
  const uCities = [u.city, ...u.cities].filter(Boolean).map(canonCity);
  const sCity = canonCity(s.city);
  if (uCities.includes(sCity)) {
    reasons.push({
      kind: "city",
      label: sCity,
      detail: `You're in or want to be in ${sCity}; ${s.name} is based there.`,
      weight: WEIGHTS.city,
      userFact: `Based in / open to ${sCity}`,
      founderFact: `${s.name} HQ: ${s.city}`,
    });
  }

  // 5. Skills ↔ stack
  const uSkills = new Set(u.skills.map((x) => x.toLowerCase()));
  const stackHits = s.stack.filter((t) => uSkills.has(t.toLowerCase()));
  if (stackHits.length) {
    reasons.push({
      kind: "skill",
      label: stackHits.slice(0, 2).join(", "),
      detail: `Your skills (${stackHits.join(", ")}) match what ${s.name} builds with.`,
      weight: Math.min(WEIGHTS.skillCap, stackHits.length * WEIGHTS.skill),
      userFact: `Skills: ${stackHits.join(", ")}`,
      founderFact: `${s.name} stack: ${stackHits.join(", ")}`,
    });
  }

  // 6. Stage preference
  if (u.stages.includes(s.stage)) {
    reasons.push({
      kind: "stage",
      label: STAGES[s.stage],
      detail: `You prefer ${STAGES[s.stage]} companies; ${s.name} is ${STAGES[s.stage]}.`,
      weight: WEIGHTS.stage,
      userFact: `Prefers ${STAGES[s.stage]} stage`,
      founderFact: `${s.name}: ${s.lastRaise ?? STAGES[s.stage]}`,
    });
  }

  // 7. Interests ↔ founder interests
  const uInt = u.interests.map((x) => x.toLowerCase());
  const secLabels = new Set(secHits.flatMap((k) => [k, (SECTORS[k]?.label ?? k).toLowerCase()]));
  const intHits = f.interests.filter(
    (x) => !secLabels.has(x.toLowerCase()) && uInt.some((ui) => ui.includes(x.toLowerCase()) || x.toLowerCase().includes(ui)),
  );
  if (intHits.length) {
    reasons.push({
      kind: "interest",
      label: intHits[0],
      detail: `You and ${fn} both care about ${intHits.join(", ")}.`,
      weight: Math.min(WEIGHTS.interestCap, intHits.length * WEIGHTS.interest),
      userFact: `Interests: ${intHits.join(", ")}`,
      founderFact: `${fn} talks about ${intHits.join(", ")}`,
    });
  }

  // 8. Hiring signal
  if (s.hiringUrl) {
    reasons.push({
      kind: "hiring",
      label: "Hiring",
      detail: `${s.name} has an open careers page.`,
      weight: WEIGHTS.hiring,
      userFact: u.goal ? `Looking for: ${u.goal}` : "Looking for a role",
      founderFact: `${s.name} careers page is live`,
    });
  }

  reasons.sort((a, b) => b.weight - a.weight);
  const raw = reasons.reduce((a, r) => a + r.weight, 0);
  // Soft curve: a single strong overlap already lands mid-range; perfection approaches 99.
  const score = Math.round(99 * (1 - Math.exp(-raw / (MAX_RAW * 0.45))));
  return { founder: f, startup: s, score, reasons };
}

export function rank(u: UserProfile, startups: Startup[]): Match[] {
  const all: Match[] = [];
  for (const s of startups) for (const f of s.founders) all.push(scoreFounder(u, f, s));
  return all.sort((a, b) => b.score - a.score || a.founder.name.localeCompare(b.founder.name));
}

/** Personal overlaps only (no generic hiring/stage), used by the email writer. */
export function personalReasons(m: Match): Reason[] {
  return m.reasons.filter((r) => r.kind !== "hiring" && r.kind !== "stage");
}
