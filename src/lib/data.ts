import raw from "@/data/startups.json";
import emailChecks from "@/data/email-checks.json";
import factChecks from "@/data/fact-checks.json";
import type { Founder, Startup } from "./types";
import type { EmailCheck } from "./email-finder";

export const startups = raw as unknown as Startup[];

export const founderIndex: Map<string, { founder: Founder; startup: Startup }> = new Map(
  startups.flatMap((s) => s.founders.map((f) => [f.id, { founder: f, startup: s }] as const)),
);

export type EmailCheckResult = EmailCheck;
export const emailCheckFor = (id: string): EmailCheckResult | undefined =>
  (emailChecks.results as unknown as Record<string, EmailCheckResult>)[id];
export const emailChecksMeta = { generatedAt: emailChecks.generatedAt, founders: emailChecks.founders, ok: emailChecks.domainsAcceptingMail };

type FactCheck = { fact: string; kind: string; verified: boolean; source?: string };
export const factChecksFor = (id: string): FactCheck[] =>
  ((factChecks as { founders: Record<string, { facts: FactCheck[] }> }).founders[id]?.facts ?? []);
export const factChecksMeta = { total: (factChecks as { total: number }).total, verified: (factChecks as { verified: number }).verified };

export const stats = {
  startups: startups.length,
  founders: startups.reduce((a, s) => a + s.founders.length, 0),
  cities: new Set(startups.map((s) => s.city)).size,
};
