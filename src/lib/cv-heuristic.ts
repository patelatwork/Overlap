import type { UserProfile } from "./types";
import { canonCity, canonSchool, inferSectors, SECTORS } from "./taxonomy";

/** Keyless CV parser: dictionaries + section detection. Good enough to start; the user edits the chips. */

const SKILLS = [
  "Python", "JavaScript", "TypeScript", "Java", "Kotlin", "Swift", "Go", "Golang", "Rust", "C++", "C", "C#", "Ruby", "PHP", "Scala", "Haskell", "SQL", "R", "MATLAB",
  "React", "Next.js", "Node.js", "Express", "Vue", "Angular", "Svelte", "Django", "Flask", "FastAPI", "Spring", "Rails", "Tailwind", "GraphQL", "REST",
  "PostgreSQL", "Postgres", "MySQL", "MongoDB", "Redis", "Kafka", "Spark", "Airflow", "Snowflake", "BigQuery",
  "AWS", "GCP", "Azure", "Docker", "Kubernetes", "Terraform", "Linux", "Git", "CI/CD",
  "PyTorch", "TensorFlow", "scikit-learn", "Pandas", "NumPy", "LangChain", "LLM", "NLP", "Computer Vision", "Machine Learning", "Deep Learning",
  "Figma", "Android", "iOS", "Flutter", "React Native", "Embedded C", "Arduino", "CAD", "SolidWorks", "Excel", "Product Management", "Growth", "SEO",
];

const SCHOOL_HINT = /(IIT|IIM|NIT|IIIT|BITS|University|College|Institute|School|Vidyalaya|Academy|ISB|DTU|VIT|Manipal)/i;
const ROLE_HINT = /\b(intern|engineer|developer|analyst|associate|consultant|founder|co-founder|manager|lead|designer|researcher|scientist|sde|swe)\b/i;
const DEGREE = /\b(B\.?\s?Tech|B\.?\s?E\.?|M\.?\s?Tech|B\.?\s?Sc|M\.?\s?Sc|BCA|MCA|MBA|BBA|B\.?\s?Com|Ph\.?\s?D|Bachelor[^,\n]*|Master[^,\n]*|Dual Degree)\b/i;

function section(text: string, names: string[]): string {
  const lines = text.split("\n");
  const head = new RegExp(`^\\s*(${names.join("|")})\\b`, "i");
  const anyHead = /^\s*(education|experience|work experience|internships?|projects?|skills|technical skills|achievements|awards|certifications|positions? of responsibility|extra[- ]curricular|publications|interests|summary|profile|leadership|activities)\b\s*:?\s*$/i;
  const start = lines.findIndex((l) => head.test(l) && l.trim().length < 40);
  if (start < 0) return "";
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (anyHead.test(lines[i]) && lines[i].trim().length < 40) break;
    out.push(lines[i]);
  }
  return out.join("\n");
}

export function parseCvHeuristic(text: string): Partial<UserProfile> {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? "";
  const name = lines.find((l) => /^[A-Za-z][A-Za-z .'-]{2,40}$/.test(l) && l.split(" ").length <= 4) ?? "";

  // Education
  const eduText = section(text, ["education", "academic"]) || text;
  const education: UserProfile["education"] = [];
  const seen = new Set<string>();
  for (const l of eduText.split("\n")) {
    if (!SCHOOL_HINT.test(l)) continue;
    const school = canonSchool(l.replace(DEGREE, "").replace(/\b(19|20)\d{2}\b.*$/, "").replace(/[|•–-]\s*$/, ""));
    const key = school.toLowerCase();
    if (seen.has(key) || school.length > 70) continue;
    seen.add(key);
    const year = l.match(/\b(20\d{2}|19\d{2})\b(?!.*\b(20\d{2}|19\d{2})\b)/)?.[0];
    education.push({ school, degree: l.match(DEGREE)?.[0]?.replace(/\s+/g, ""), year: year ? Number(year) : undefined });
    if (education.length >= 3) break;
  }

  // Experience
  const expText = section(text, ["experience", "work experience", "internships?", "professional experience", "employment"]);
  const experience: UserProfile["experience"] = [];
  for (const l of expText.split("\n")) {
    if (!ROLE_HINT.test(l) || l.length > 120) continue;
    const m = l.match(/^(.*?)\s*(?:[|,–—@]| at | - )\s*(.*?)(?:\s*[|,–—(]\s*.*)?$/);
    if (!m) continue;
    let [, a, b] = m;
    let title = a, company = b;
    if (ROLE_HINT.test(b) && !ROLE_HINT.test(a)) [title, company] = [b, a];
    company = company.replace(/\b(19|20)\d{2}\b.*$/, "").replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*.*$/i, "").trim();
    if (!company || company.length > 50) continue;
    experience.push({ company, title: title.trim().slice(0, 60) });
    if (experience.length >= 5) break;
  }

  // Skills: dictionary over whole text
  const lower = ` ${text.toLowerCase().replace(/[(),|•/\s]+/g, " ")} `;
  const skills = Array.from(
    new Set(SKILLS.filter((s) => lower.includes(` ${s.toLowerCase()} `) || lower.includes(` ${s.toLowerCase()},`))),
  ).slice(0, 18);

  // Projects: first lines of project section
  const projText = section(text, ["projects?", "personal projects", "academic projects"]);
  const projects = projText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && l.length < 140 && !/^[•\-*]/.test(l))
    .slice(0, 3)
    .map((l) => {
      const [n, ...rest] = l.split(/\s[|–—:-]\s/);
      return { name: n.slice(0, 50), summary: rest.join(" ").slice(0, 140) || n };
    });

  const achText = section(text, ["achievements", "awards", "honors", "accomplishments"]);
  const achievements = achText.split("\n").map((l) => l.replace(/^[•\-*]\s*/, "").trim()).filter((l) => l.length > 10).slice(0, 4);

  const cityHit = ["Bengaluru", "Bangalore", "Mumbai", "Delhi", "Gurugram", "Gurgaon", "Noida", "Hyderabad", "Chennai", "Pune", "Kolkata"].find((c) =>
    text.includes(c),
  );

  const sectorKeys = inferSectors([text]);
  return {
    name,
    email,
    city: cityHit ? canonCity(cityHit) : "",
    education,
    experience,
    skills,
    projects,
    achievements,
    interests: sectorKeys.map((k) => SECTORS[k].label),
  };
}
