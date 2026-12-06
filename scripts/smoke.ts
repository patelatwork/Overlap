import { readFileSync } from "node:fs";
import { rank } from "../src/lib/match";
import { composeTemplate } from "../src/lib/compose";
import { allFacts } from "../src/lib/facts";
import { verifyClaims, truthScore } from "../src/lib/verify-claims";
import { parseCvHeuristic } from "../src/lib/cv-heuristic";
import { UserProfileSchema, type Startup } from "../src/lib/types";

const startups: Startup[] = JSON.parse(readFileSync("src/data/startups.json", "utf8"));

const cv = `Aarav Mehta
aarav.mehta@example.com | Bengaluru
EDUCATION
Indian Institute of Technology Bombay — B.Tech, Computer Science 2026
EXPERIENCE
Software Engineering Intern | Flipkart | May 2025 – Jul 2025
Backend Intern, Razorpay, 2024
PROJECTS
LedgerLite — UPI expense tracker used by 2,000 students
SKILLS
Python, TypeScript, React, Node.js, PostgreSQL, Go, Docker, Machine Learning
ACHIEVEMENTS
Winner, Smart India Hackathon 2024 among 500 teams
`;
const parsed = parseCvHeuristic(cv);
console.log("PARSED:", JSON.stringify(parsed, null, 1).slice(0, 1200));

const user = UserProfileSchema.parse({
  ...parsed,
  headline: "final-year CS student at IIT Bombay",
  goal: "backend engineering internship",
  sectors: ["fintech", "devtools"],
  stages: ["growth"],
  cities: ["Bengaluru"],
});
const ranked = rank(user, startups);
for (const m of ranked.slice(0, 8))
  console.log(`${String(m.score).padStart(3)} ${m.founder.name.padEnd(22)} ${m.startup.name.padEnd(14)} ${m.reasons.map((r) => r.label).join(" · ")}`);

for (const m of ranked.slice(0, 3)) {
  const d = composeTemplate(user, m, { tone: "warm" });
  const claims = verifyClaims(d.body, allFacts(user, m), [user.name, m.founder.name, m.startup.name, user.goal]);
  console.log(`\n── ${d.subject}\n${d.body}\nTRUTH ${truthScore(claims)}`);
  claims.forEach((c) => console.log(`  [${c.status}] ${c.text.slice(0, 70)}  ← ${c.sources.map((s) => s.fact.slice(0, 40)).join(" | ")}`));
}
// hallucination test
const m = ranked[0];
const fake = `Hi ${m.founder.name.split(" ")[0]}, I loved your talk at Stanford in 2019. I studied at IIT Bombay too.`;
console.log("\nFAKE:", verifyClaims(fake, allFacts(user, m), []).map((c) => `[${c.status}] ${c.text}`).join("\n"));
