import { z } from "zod";

/* ───────────────────────── Startup database ───────────────────────── */

export const SourceSchema = z.object({
  label: z.string(),
  url: z.string().url(),
});

export const EducationSchema = z.object({
  school: z.string(), // canonical name, e.g. "IIT Bombay"
  degree: z.string().optional(),
  field: z.string().optional(),
  year: z.number().int().optional(),
});

export const RoleSchema = z.object({
  company: z.string(), // canonical name, e.g. "Flipkart"
  title: z.string().optional(),
  from: z.number().int().optional(),
  to: z.number().int().optional(),
});

export const FounderSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(), // "Co-founder & CEO"
  education: z.array(EducationSchema),
  experience: z.array(RoleSchema), // before the current company
  city: z.string().optional(),
  interests: z.array(z.string()).default([]),
  bio: z.string(), // 1–2 lines, written from public sources
  links: z.object({
    linkedin: z.string().url().optional(),
    x: z.string().url().optional(),
    site: z.string().url().optional(),
  }),
  email: z
    .object({
      guess: z.string().email(),
      pattern: z.string(), // "{first}@{domain}"
      basis: z.enum(["published", "pattern-from-published", "common-pattern"]),
    })
    .optional(),
  sources: z.array(SourceSchema).min(1),
});

export const StartupSchema = z.object({
  id: z.string(),
  name: z.string(),
  domain: z.string(),
  oneLiner: z.string(),
  description: z.string(),
  sectors: z.array(z.string()).min(1), // taxonomy keys, see lib/taxonomy.ts
  stage: z.enum(["seed", "series-a", "series-b", "growth", "public", "bootstrapped"]),
  founded: z.number().int(),
  city: z.string(),
  teamSize: z.string().optional(), // "50–200"
  lastRaise: z.string().optional(), // "Series B, $50M (2024)"
  hiringUrl: z.string().url().optional(),
  stack: z.array(z.string()).default([]),
  whyWorkHere: z.string(), // my reason for picking this startup
  founders: z.array(FounderSchema).min(1),
  sources: z.array(SourceSchema).min(1),
});

export type Source = z.infer<typeof SourceSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type Role = z.infer<typeof RoleSchema>;
export type Founder = z.infer<typeof FounderSchema>;
export type Startup = z.infer<typeof StartupSchema>;

/* ───────────────────────── User profile ───────────────────────── */

export const UserProfileSchema = z.object({
  name: z.string().default(""),
  email: z.string().default(""),
  headline: z.string().default(""), // "Final-year CS student at IIT Roorkee"
  city: z.string().default(""),
  education: z.array(EducationSchema).default([]),
  experience: z.array(RoleSchema).default([]),
  skills: z.array(z.string()).default([]),
  interests: z.array(z.string()).default([]),
  projects: z
    .array(z.object({ name: z.string(), summary: z.string() }))
    .default([]),
  achievements: z.array(z.string()).default([]),
  // onboarding answers
  goal: z.string().default(""), // "Full-stack internship"
  sectors: z.array(z.string()).default([]), // taxonomy keys
  stages: z.array(z.string()).default([]),
  cities: z.array(z.string()).default([]),
  pitch: z.string().default(""), // "what you'd bring" in their own words
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

/* ───────────────────────── Matching ───────────────────────── */

export type ReasonKind =
  | "school"
  | "company"
  | "sector"
  | "city"
  | "skill"
  | "stage"
  | "interest"
  | "hiring";

export interface Reason {
  kind: ReasonKind;
  label: string; // short pill text: "Both IIT Bombay"
  detail: string; // sentence: "You studied at IIT Bombay; Lalit graduated from IIT Bombay."
  weight: number; // contribution to score
  userFact: string; // the exact fact from the user's profile
  founderFact: string; // the exact fact from the founder/company
}

export interface Match {
  founder: Founder;
  startup: Startup;
  score: number; // 0–100
  reasons: Reason[];
}

/* ───────────────────────── Drafts & outreach ───────────────────────── */

export interface Claim {
  text: string; // the sentence / span in the email
  sources: { side: "user" | "founder" | "company"; fact: string; verified?: boolean }[];
  status: "supported" | "unsupported" | "neutral";
}

export type OutreachStatus =
  | "drafted"
  | "sent"
  | "replied"
  | "meeting"
  | "closed";

export interface Draft {
  id: string; // founderId
  founderId: string;
  startupId: string;
  subject: string;
  body: string;
  claims: Claim[];
  engine: "llm" | "template";
  tone: "warm" | "crisp";
  status: OutreachStatus;
  sentTo?: string; // sandbox: always the user's own address
  sentAt?: number;
  followUpAt?: number;
  notes?: string;
  history: { at: number; event: string }[];
  updatedAt: number;
}

/* ───────────────────────── Calendar ───────────────────────── */

export interface Meeting {
  id: string;
  founderId: string;
  startsAt: number; // ms epoch
  durationMin: number;
  title: string;
  location?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}
