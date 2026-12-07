import { extractText, getDocumentProxy } from "unpdf";
import { parseCvHeuristic } from "@/lib/cv-heuristic";
import { chatJSON, llmAvailable } from "@/lib/llm";
import { canonCompany, canonSchool, SECTORS } from "@/lib/taxonomy";
import type { UserProfile } from "@/lib/types";

const MAX_BYTES = 4 * 1024 * 1024;

const SYSTEM = `You extract facts from a CV for a cold-email tool. Output JSON only.
Never invent facts: if something is not in the CV, leave it empty. Keep strings short.
Internships, part-time roles and freelance work all count as "experience" (e.g. "Intern at Razorpay" → {"company": "Razorpay", "title": "Intern"}).
Schema:
{
 "name": string, "email": string, "headline": string (one line, e.g. "Final-year CS student at IIT Roorkee"),
 "city": string,
 "education": [{"school": string, "degree": string, "field": string, "year": number}],
 "experience": [{"company": string, "title": string, "from": number, "to": number}],
 "skills": string[] (max 15, technologies and tools),
 "interests": string[] (max 6, domains the person is into, e.g. "fintech", "developer tools", "climate"),
 "projects": [{"name": string, "summary": string (max 20 words, what it does + one concrete result)}] (max 3),
 "achievements": string[] (max 3, concrete, with numbers where the CV has them)
}`;

export async function POST(req: Request) {
  let text = "";
  const ct = req.headers.get("content-type") ?? "";
  try {
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (file instanceof File) {
        if (file.size > MAX_BYTES) return Response.json({ error: "PDF too large (max 4 MB)" }, { status: 413 });
        const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()), { maxImageSize: 1 });
        if (pdf.numPages > 6) return Response.json({ error: "CV is longer than 6 pages" }, { status: 413 });
        const r = await extractText(pdf, { mergePages: true });
        text = r.text;
      }
      text += "\n" + String(form.get("text") ?? "");
    } else {
      const j = await req.json();
      text = String(j.text ?? "");
    }
  } catch (e) {
    return Response.json({ error: "Could not read that file. Try pasting the text instead." }, { status: 400 });
  }
  text = text.slice(0, 20_000).trim();
  if (text.length < 40) return Response.json({ error: "Not enough text to read a profile from." }, { status: 400 });

  const heuristic = parseCvHeuristic(text);
  let profile: Partial<UserProfile> = heuristic;
  let engine: "llm" | "heuristic" = "heuristic";

  if (llmAvailable()) {
    try {
      const out = await chatJSON<Partial<UserProfile>>(SYSTEM, `CV:\n"""\n${text}\n"""`, { temperature: 0 });
      profile = {
        ...heuristic,
        ...Object.fromEntries(Object.entries(out).filter(([, v]) => (Array.isArray(v) ? v.length : Boolean(v)))),
      };
      engine = "llm";
    } catch (e) {
      console.warn("extract: LLM failed, using heuristic", e);
    }
  }

  // Canonicalise so matching works ("Indian Institute of Technology Bombay" → "IIT Bombay")
  profile.education = (profile.education ?? []).map((e) => ({ ...e, school: canonSchool(e.school), year: e.year ? Number(e.year) || undefined : undefined }));
  profile.experience = (profile.experience ?? []).map((r) => ({ ...r, company: canonCompany(r.company), from: undefined, to: undefined }));
  profile.sectors = Object.entries(SECTORS)
    .filter(([, v]) => (profile.interests ?? []).some((i) => v.keywords.some((k) => i.toLowerCase().includes(k)) || v.label.toLowerCase() === i.toLowerCase()))
    .map(([k]) => k);

  return Response.json({ profile, engine, chars: text.length });
}
