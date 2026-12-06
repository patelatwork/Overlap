"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, FileText, Loader2, Plus, Sparkles, Upload, Wand2, Check } from "lucide-react";
import { toast } from "sonner";
import { Nav } from "@/components/nav";
import { Button, Chip, Eyebrow } from "@/components/ui";
import { actions, getState, useHydrated } from "@/lib/store";
import { SAMPLE_PROFILE } from "@/lib/sample";
import { CITIES, SECTORS, STAGES } from "@/lib/taxonomy";
import { UserProfileSchema, type UserProfile } from "@/lib/types";
import { cn } from "@/lib/cn";

const GOALS = ["backend engineering internship", "full-stack internship", "ML / AI internship", "product internship", "founder's office role", "design internship"];

type Phase = "input" | "reading" | "review";

export default function Onboard() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [phase, setPhase] = useState<Phase>("input");
  const [mode, setMode] = useState<"pdf" | "text">("pdf");
  const [text, setText] = useState("");
  const [p, setP] = useState<UserProfile>(UserProfileSchema.parse({}));
  const [engine, setEngine] = useState<string>("");
  const [step, setStep] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    const existing = getState().profile;
    if (existing) {
      setP(existing);
      setPhase("review");
    }
  }, []);

  async function run(body: FormData | { text: string }) {
    setPhase("reading");
    setStep(0);
    const t1 = setTimeout(() => setStep(1), 700);
    const t2 = setTimeout(() => setStep(2), 1800);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        ...(body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Could not read that");
      setStep(3);
      await new Promise((r) => setTimeout(r, 450));
      const merged = UserProfileSchema.parse({ ...p, ...j.profile });
      setP(merged);
      setEngine(j.engine);
      setPhase("review");
    } catch (e) {
      toast.error((e as Error).message);
      setPhase("input");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
    }
  }

  function onFile(f?: File | null) {
    if (!f) return;
    if (f.type !== "application/pdf") return toast.error("Please upload a PDF");
    const fd = new FormData();
    fd.append("file", f);
    run(fd);
  }

  function useSample() {
    setP(SAMPLE_PROFILE);
    setEngine("sample");
    setPhase("review");
  }

  function save() {
    if (!p.education.length && !p.experience.length && !p.skills.length)
      return toast.error("Add at least one school, company or skill so we can find overlaps");
    if (!p.name.trim()) return toast.error("Add your name; it goes at the bottom of your emails");
    actions.setProfile(p);
    router.push("/people");
  }

  const set = <K extends keyof UserProfile>(k: K, v: UserProfile[K]) => setP((x) => ({ ...x, [k]: v }));

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1120px] px-5 py-10">
        <Eyebrow>Step 01 · Your background</Eyebrow>
        <h1 className="font-display text-5xl mt-2 leading-[1.05]">
          Start with <em className="text-accent">you</em>.
        </h1>
        <p className="text-ink-2 mt-3 max-w-xl">
          We read your CV once, pull out the facts worth mentioning, and keep them in this browser. Nothing is stored on a server.
        </p>

        <>
          {phase === "input" && hydrated && (
            <div key="in" className="fade-up mt-10 grid md:grid-cols-[1.4fr_1fr] gap-6">
              <div className="card p-2">
                <div className="flex gap-1 p-1">
                  {(["pdf", "text"] as const).map((m) => (
                    <button key={m} onClick={() => setMode(m)} className={cn("flex-1 h-9 rounded-lg text-sm", mode === m ? "bg-paper-2 font-medium" : "text-ink-3 hover:text-ink")}>
                      {m === "pdf" ? "Upload CV (PDF)" : "Paste text / LinkedIn"}
                    </button>
                  ))}
                </div>
                {mode === "pdf" ? (
                  <label
                    onDragOver={(e) => (e.preventDefault(), setDrag(true))}
                    onDragLeave={() => setDrag(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDrag(false);
                      onFile(e.dataTransfer.files[0]);
                    }}
                    className={cn(
                      "m-2 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed h-72 cursor-pointer transition-colors",
                      drag ? "border-accent bg-accent-soft" : "border-line-2 hover:border-ink-3 hover:bg-paper-2/60",
                    )}
                  >
                    <div className="h-14 w-14 rounded-2xl bg-paper-2 grid place-items-center">
                      <Upload size={22} className="text-ink-2" />
                    </div>
                    <div className="text-center">
                      <div className="font-medium">Drop your CV here</div>
                      <div className="text-sm text-ink-3 mt-1">PDF, up to 4 MB · read in memory, never stored</div>
                    </div>
                    <input ref={fileRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
                  </label>
                ) : (
                  <div className="m-2">
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Paste your CV, LinkedIn About + Experience, or a few lines about yourself…"
                      className="w-full h-64 rounded-xl border border-line bg-paper/50 p-4 text-sm outline-none focus:border-ink-3 resize-none"
                    />
                    <Button className="w-full mt-2" onClick={() => run({ text })} disabled={text.trim().length < 40}>
                      <Wand2 size={16} /> Extract my facts
                    </Button>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-4">
                <div className="card p-5">
                  <Eyebrow>Just looking?</Eyebrow>
                  <p className="mt-2 text-[15px]">Try the whole flow as <b>Aarav</b>, a fictional IIT Bombay CS student who interned at Flipkart and Razorpay.</p>
                  <Button variant="accent" className="mt-4 w-full" onClick={useSample}>
                    <Sparkles size={16} /> Use sample profile
                  </Button>
                </div>
                <div className="card p-5 text-sm text-ink-2 space-y-2">
                  <Eyebrow>What we extract</Eyebrow>
                  {["Schools & degrees", "Companies & roles", "Skills & stack", "Projects with results", "What you're into"].map((x) => (
                    <div key={x} className="flex items-center gap-2">
                      <Check size={14} className="text-green" /> {x}
                    </div>
                  ))}
                  <p className="pt-2 text-ink-3 text-[12.5px]">Then you edit everything. Emails only ever use facts you&apos;ve approved.</p>
                </div>
              </div>
            </div>
          )}

          {phase === "reading" && (
            <div key="read" className="fade-up mt-10 card p-10 max-w-xl">
              {["Reading your document", "Extracting education, roles, skills", "Matching names to our directory", "Done"].map((label, i) => (
                <div key={label} className={cn("flex items-center gap-3 py-2 transition-opacity", i > step && "opacity-30")}>
                  {i < step ? <Check size={16} className="text-green" /> : i === step ? <Loader2 size={16} className="animate-spin text-accent" /> : <span className="w-4" />}
                  <span className={cn(i === step && "font-medium")}>{label}</span>
                </div>
              ))}
            </div>
          )}

          {phase === "review" && (
            <div key="rev" className="fade-up mt-10 grid lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
              <section className="card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Eyebrow>Your facts</Eyebrow>
                    <h2 className="font-display text-3xl mt-1">What we&apos;ll draw from</h2>
                  </div>
                  {engine && (
                    <span className="font-mono text-[11px] text-ink-3 border border-line rounded-full px-2 py-1">
                      {engine === "llm" ? "extracted by gpt-oss-120b" : engine === "sample" ? "sample profile" : "extracted by rules"}
                    </span>
                  )}
                </div>
                <div className="grid sm:grid-cols-2 gap-3 mt-5">
                  <Field label="Name" value={p.name} onChange={(v) => set("name", v)} />
                  <Field label="Your email (for test sends)" value={p.email} onChange={(v) => set("email", v)} placeholder="you@gmail.com" />
                  <Field className="sm:col-span-2" label="One-line headline" value={p.headline} onChange={(v) => set("headline", v)} placeholder="Final-year CS student at IIT Roorkee" />
                </div>

                <ChipGroup
                  label="Education"
                  items={p.education.map((e) => `${e.school}${e.degree ? ` · ${e.degree}` : ""}${e.year ? ` · ${e.year}` : ""}`)}
                  onRemove={(i) => set("education", p.education.filter((_, j) => j !== i))}
                  onAdd={(v) => set("education", [...p.education, { school: v }])}
                  placeholder="e.g. IIT Delhi"
                  tone="blue"
                />
                <ChipGroup
                  label="Experience"
                  items={p.experience.map((r) => `${r.title ? r.title + " @ " : ""}${r.company}`)}
                  onRemove={(i) => set("experience", p.experience.filter((_, j) => j !== i))}
                  onAdd={(v) => {
                    const [title, company] = v.includes("@") ? v.split("@").map((s) => s.trim()) : ["", v];
                    set("experience", [...p.experience, { company, title: title || undefined }]);
                  }}
                  placeholder="Intern @ Swiggy"
                  tone="accent"
                />
                <ChipGroup label="Skills" items={p.skills} onRemove={(i) => set("skills", p.skills.filter((_, j) => j !== i))} onAdd={(v) => set("skills", [...p.skills, v])} placeholder="Go" />
                <ChipGroup label="Interests" items={p.interests} onRemove={(i) => set("interests", p.interests.filter((_, j) => j !== i))} onAdd={(v) => set("interests", [...p.interests, v])} placeholder="climate" />

                <div className="mt-6">
                  <Eyebrow>Projects</Eyebrow>
                  <div className="mt-2 space-y-2">
                    {p.projects.map((pr, i) => (
                      <div key={i} className="flex gap-2 items-start rounded-lg border border-line p-2.5 bg-paper/40">
                        <FileText size={15} className="text-ink-3 mt-0.5" />
                        <div className="flex-1 text-sm">
                          <input className="font-medium bg-transparent outline-none w-full" value={pr.name} onChange={(e) => set("projects", p.projects.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                          <input className="text-ink-2 bg-transparent outline-none w-full" value={pr.summary} onChange={(e) => set("projects", p.projects.map((x, j) => (j === i ? { ...x, summary: e.target.value } : x)))} />
                        </div>
                        <button className="text-ink-3 hover:text-red" onClick={() => set("projects", p.projects.filter((_, j) => j !== i))}>
                          ×
                        </button>
                      </div>
                    ))}
                    <button className="text-sm text-ink-3 hover:text-ink flex items-center gap-1" onClick={() => set("projects", [...p.projects, { name: "Project name", summary: "what it does + one concrete result" }])}>
                      <Plus size={14} /> Add project
                    </button>
                  </div>
                </div>
              </section>

              <section className="card p-6 lg:sticky lg:top-20">
                <Eyebrow>Four quick questions</Eyebrow>
                <Q n={1} title="What are you looking for?">
                  <div className="flex flex-wrap gap-1.5">
                    {GOALS.map((g) => (
                      <Toggle key={g} on={p.goal === g} onClick={() => set("goal", g)}>
                        {g}
                      </Toggle>
                    ))}
                  </div>
                  <input value={p.goal} onChange={(e) => set("goal", e.target.value)} className="mt-2 w-full h-9 rounded-lg border border-line bg-paper/40 px-3 text-sm outline-none focus:border-ink-3" placeholder="or type your own" />
                </Q>
                <Q n={2} title="Which spaces excite you?">
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(SECTORS).map(([k, v]) => (
                      <Toggle key={k} on={p.sectors.includes(k)} onClick={() => set("sectors", p.sectors.includes(k) ? p.sectors.filter((x) => x !== k) : [...p.sectors, k])}>
                        {v.label}
                      </Toggle>
                    ))}
                  </div>
                </Q>
                <Q n={3} title="Stage & city">
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(STAGES)
                      .filter(([k]) => k !== "public")
                      .map(([k, v]) => (
                        <Toggle key={k} on={p.stages.includes(k)} onClick={() => set("stages", p.stages.includes(k) ? p.stages.filter((x) => x !== k) : [...p.stages, k])}>
                          {v}
                        </Toggle>
                      ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {CITIES.map((c) => (
                      <Toggle key={c} on={p.cities.includes(c)} onClick={() => set("cities", p.cities.includes(c) ? p.cities.filter((x) => x !== c) : [...p.cities, c])}>
                        {c}
                      </Toggle>
                    ))}
                  </div>
                </Q>
                <Q n={4} title="In one line, what would you bring?">
                  <textarea value={p.pitch} onChange={(e) => set("pitch", e.target.value)} rows={2} className="w-full rounded-lg border border-line bg-paper/40 p-2.5 text-sm outline-none focus:border-ink-3 resize-none" placeholder="I like owning backend systems end to end." />
                </Q>
                <Button size="lg" variant="primary" className="w-full mt-6" onClick={save}>
                  Find my people <ArrowRight size={16} />
                </Button>
                <button onClick={() => setPhase("input")} className="w-full text-center text-[12.5px] text-ink-3 hover:text-ink mt-3">
                  Start over with a different CV
                </button>
              </section>
            </div>
          )}
        </>
      </main>
    </>
  );
}

function Field({ label, value, onChange, placeholder, className }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="text-[12px] text-ink-3">{label}</span>
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full h-10 rounded-lg border border-line bg-paper/40 px-3 text-sm outline-none focus:border-ink-3" />
    </label>
  );
}

function ChipGroup({
  label,
  items,
  onRemove,
  onAdd,
  placeholder,
  tone,
}: {
  label: string;
  items: string[];
  onRemove: (i: number) => void;
  onAdd: (v: string) => void;
  placeholder: string;
  tone?: "accent" | "blue";
}) {
  const [v, setV] = useState("");
  return (
    <div className="mt-6">
      <Eyebrow>{label}</Eyebrow>
      <div className="mt-2 flex flex-wrap gap-1.5 items-center">
        <AnimatePresence>
          {items.map((it, i) => (
            <motion.span key={it + i} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ delay: i * 0.03 }}>
              <Chip tone={tone} onRemove={() => onRemove(i)}>
                {it}
              </Chip>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && v.trim()) {
              onAdd(v.trim());
              setV("");
            }
          }}
          placeholder={`+ ${placeholder}`}
          className="h-8 min-w-[140px] flex-1 rounded-lg border border-dashed border-line-2 bg-transparent px-2.5 text-[13px] outline-none focus:border-ink-3"
        />
      </div>
    </div>
  );
}

function Q({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <div className="flex items-baseline gap-2 mb-2">
        <span className="font-mono text-[11px] text-accent">0{n}</span>
        <span className="font-medium text-[15px]">{title}</span>
      </div>
      {children}
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn("h-7 rounded-full px-3 text-[12.5px] border transition-colors", on ? "bg-ink text-paper border-ink" : "border-line text-ink-2 hover:border-ink-3")}
    >
      {children}
    </button>
  );
}
