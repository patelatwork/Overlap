export interface Candidate {
  email: string;
  pattern: string; // e.g. "{first}@{domain}"
  prior: number; // base likelihood (0–100) for founder-level addresses at Indian startups
}

/**
 * Priors: rough share of each format among founder addresses at small/mid startups,
 * compiled from publicly listed founder emails (company sites, press, GitHub commits).
 * Founders overwhelmingly own the short form at their own company.
 */
const PATTERNS: { pattern: string; prior: number; build: (f: string, l: string) => string | null }[] = [
  { pattern: "{first}@{domain}", prior: 62, build: (f) => f },
  { pattern: "{first}.{last}@{domain}", prior: 48, build: (f, l) => (l ? `${f}.${l}` : null) },
  { pattern: "{f}{last}@{domain}", prior: 30, build: (f, l) => (l ? `${f[0]}${l}` : null) },
  { pattern: "{first}{last}@{domain}", prior: 24, build: (f, l) => (l ? `${f}${l}` : null) },
  { pattern: "{first}{l}@{domain}", prior: 14, build: (f, l) => (l ? `${f}${l[0]}` : null) },
  { pattern: "{first}_{last}@{domain}", prior: 8, build: (f, l) => (l ? `${f}_${l}` : null) },
  { pattern: "{f}.{last}@{domain}", prior: 8, build: (f, l) => (l ? `${f[0]}.${l}` : null) },
  { pattern: "founder@{domain}", prior: 4, build: () => "founder" },
];

const slug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

export function splitName(name: string): { first: string; last: string } {
  // drop initials like "SPM" only if they're the sole last token? keep simple: first and last tokens
  const parts = name.trim().split(/\s+/).map(slug).filter(Boolean);
  return { first: parts[0] ?? "", last: parts.length > 1 ? parts[parts.length - 1] : "" };
}

export function candidates(name: string, domain: string): Candidate[] {
  const { first, last } = splitName(name);
  if (!first) return [];
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const p of PATTERNS) {
    const local = p.build(first, last);
    if (!local) continue;
    const email = `${local}@${domain}`;
    if (seen.has(email)) continue;
    seen.add(email);
    out.push({ email, pattern: p.pattern, prior: p.prior });
  }
  return out;
}

/** Infer the pattern from a known published address, e.g. ("Harshil Mathur","harshil@razorpay.com") → "{first}@{domain}" */
export function inferPattern(name: string, email: string): string | null {
  const [local, domain] = email.toLowerCase().split("@");
  if (!domain) return null;
  return candidates(name, domain).find((c) => c.email.split("@")[0] === local)?.pattern ?? null;
}
