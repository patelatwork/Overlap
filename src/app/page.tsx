"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, Sparkles, Users, Send, LineChart, FileSearch, Lock } from "lucide-react";
import { Nav } from "@/components/nav";
import { Button, Eyebrow, ReasonPill } from "@/components/ui";
import { stats, factChecksMeta, emailChecksMeta } from "@/lib/data";
import { actions } from "@/lib/store";
import { SAMPLE_PROFILE } from "@/lib/sample";

const DEMO: { text: string; src?: { side: "you" | "founder"; fact: string } }[] = [
  { text: "Hi Lalit," },
  { text: "\n\n" },
  { text: "I'm a final-year CS student at IIT Bombay, and I noticed we share two paths: IIT Bombay, and time at Flipkart.", src: { side: "founder", fact: "Lalit studied at IIT Bombay · worked at Flipkart" } },
  { text: " " },
  { text: "Recently I built LedgerLite, a UPI expense tracker used by 2,000 students.", src: { side: "you", fact: "Built LedgerLite: UPI tracker, 2,000 users" } },
  { text: " " },
  { text: "Would you be open to a 15-minute chat next week?" },
  { text: "\n\nThanks,\nAarav" },
];

export default function Home() {
  const router = useRouter();
  function trySample() {
    actions.setProfile(SAMPLE_PROFILE);
    router.push("/people");
  }
  return (
    <>
      <Nav />
      <main className="flex-1">
        <section className="mx-auto max-w-[1180px] px-5 pt-16 pb-20 grid lg:grid-cols-[1.1fr_1fr] gap-14 items-center">
          <div>
            <div className="fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-[12px] text-ink-2">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" /> For students & early-career people who want to work at Indian startups
              </span>
            </div>
            <h1 style={{ animationDelay: "60ms" }} className="fade-up font-display text-[64px] sm:text-[78px] leading-[0.95] mt-6">
              Cold emails,
              <br />
              <em className="text-accent">warmed</em> by what
              <br />
              you share.
            </h1>
            <p style={{ animationDelay: "160ms" }} className="fade-up text-[17px] text-ink-2 mt-6 max-w-[520px] leading-relaxed">
              Overlap finds the founders you have the most in common with, then writes each one a short email where{" "}
              <b className="text-ink font-medium">every line is backed by a fact</b>. No flattery, no invented familiarity, nothing you&apos;d be embarrassed to be asked about.
            </p>
            <div style={{ animationDelay: "260ms" }} className="fade-up flex flex-wrap gap-3 mt-8">
              <Link href="/onboard">
                <Button size="lg">
                  Start with my CV <ArrowRight size={16} />
                </Button>
              </Link>
              <Button size="lg" variant="outline" onClick={trySample}>
                <Sparkles size={16} /> Try a sample profile
              </Button>
            </div>
            <div className="flex items-center gap-5 mt-8 text-[12.5px] text-ink-3">
              <span className="flex items-center gap-1.5">
                <Lock size={13} /> No signup. Your data stays in your browser
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={13} /> Sandbox sends only
              </span>
            </div>
          </div>

          <DemoLetter />
        </section>

        <section className="border-y border-line bg-card/50">
          <div className="mx-auto max-w-[1180px] px-5 py-8 grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { v: stats.startups, k: "Indian startups, hand-picked" },
              { v: stats.founders, k: "founders with sourced profiles" },
              { v: `${factChecksMeta.verified}/${factChecksMeta.total}`, k: "founder facts auto-verified" },
              { v: `${emailChecksMeta.ok}/${emailChecksMeta.founders}`, k: "founder domains passing MX check" },
            ].map((s) => (
              <div key={s.k}>
                <div className="font-display text-5xl tabular-nums">{s.v}</div>
                <div className="text-[13px] text-ink-3 mt-1">{s.k}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1180px] px-5 py-20">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="font-display text-5xl mt-2">Four steps, about five minutes.</h2>
          <div className="grid md:grid-cols-4 gap-4 mt-10">
            {[
              { i: <FileSearch size={18} />, t: "Add your background", d: "Drop a CV. We extract schools, roles, skills and projects as editable fact chips." },
              { i: <Users size={18} />, t: "Find the right people", d: "Founders ranked by real overlap: same college, same ex-company, your sectors, your stack." },
              { i: <Send size={18} />, t: "Review & send", d: "A short draft per founder, with receipts for every claim. Edit, switch tone, test-send to yourself." },
              { i: <LineChart size={18} />, t: "Track outreach", d: "A board of who you contacted, who replied, and who's due a polite nudge." },
            ].map((s, n) => (
              <div key={s.t} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="h-9 w-9 rounded-xl bg-paper-2 grid place-items-center text-ink-2">{s.i}</span>
                  <span className="font-mono text-[11px] text-ink-3">0{n + 1}</span>
                </div>
                <div className="font-medium mt-4">{s.t}</div>
                <p className="text-[13.5px] text-ink-2 mt-1.5 leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1180px] px-5 pb-24 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <Eyebrow>The receipts principle</Eyebrow>
            <h2 className="font-display text-5xl mt-2 leading-[1.02]">
              If we can&apos;t prove it,
              <br />
              we won&apos;t write it.
            </h2>
            <p className="text-ink-2 mt-5 leading-relaxed">
              AI-written cold emails fail in a predictable way: they invent warmth. &ldquo;I loved your talk at…&rdquo;, &ldquo;I&apos;ve followed your journey for years…&rdquo;. Overlap checks every sentence
              against two fact sets, yours and the founder&apos;s sourced profile, and flags anything it can&apos;t back up before you hit send.
            </p>
          </div>
          <div className="card p-6 space-y-3 text-[14.5px]">
            <div className="flex items-start gap-3">
              <span className="claim claim-supported">I studied at IIT Bombay too.</span>
              <span className="ml-auto text-[11px] text-green font-mono shrink-0">✓ backed</span>
            </div>
            <div className="flex items-start gap-3">
              <span className="claim claim-unsupported">I loved your talk at Stanford in 2019.</span>
              <span className="ml-auto text-[11px] text-red font-mono shrink-0">✗ no source</span>
            </div>
            <div className="flex items-start gap-3">
              <span className="claim claim-neutral">Would you be open to a quick chat?</span>
              <span className="ml-auto text-[11px] text-ink-3 font-mono shrink-0">· no claim</span>
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto max-w-[1180px] px-5 py-6 text-[12.5px] text-ink-3 flex flex-wrap gap-4 justify-between">
          <span>Overlap · built for the Proofr founding-engineer assignment · open-source models, zero paid APIs</span>
          <span>Never emails real founders in this build.</span>
        </div>
      </footer>
    </>
  );
}

function DemoLetter() {
  let delay = 0.5;
  return (
    <div className="relative fade-up" style={{ animationDelay: "200ms" }}>
      <div className="absolute -inset-6 rule-dots opacity-60 rounded-3xl -z-10" />
      <div className="card shadow-lift p-0 overflow-hidden rotate-[0.6deg]">
        <div className="px-5 py-3 border-b border-line text-[12.5px] flex items-center gap-2 bg-paper-2/50">
          <span className="text-ink-3">To</span> <span className="font-medium">Lalit Keshre</span> <span className="text-ink-3">· Groww</span>
          <span className="ml-auto flex gap-1">
            <ReasonPill kind="school">Both IIT Bombay</ReasonPill>
            <ReasonPill kind="company">Both ex-Flipkart</ReasonPill>
          </span>
        </div>
        <div className="p-6 text-[15px] leading-[1.75] whitespace-pre-wrap min-h-[260px]">
          {DEMO.map((p, i) => {
            const d = delay;
            delay += p.src ? 0.6 : 0.15;
            return p.src ? (
              <span key={i} className="fade-in" style={{ animationDelay: `${d}s` }}>
                <span className="underline-in" style={{ animationDelay: `${d + 0.5}s` }}>
                  {p.text}
                </span>
                <span
                  className="fade-in ml-1 inline-flex align-middle items-center gap-1 rounded-md bg-green-soft text-green px-1.5 py-0 text-[10.5px] font-mono"
                  style={{ animationDelay: `${d + 0.8}s` }}
                >
                  ✓ {p.src.side}: {p.src.fact}
                </span>
              </span>
            ) : (
              <span key={i} className="fade-in" style={{ animationDelay: `${d}s` }}>
                {p.text}
              </span>
            );
          })}
        </div>
        <div className="px-5 py-3 border-t border-line flex items-center gap-3 text-[12px] bg-paper-2/50">
          <ShieldCheck size={14} className="text-green" />
          <span className="text-ink-2">
            Truth check <b className="text-ink">100</b>/100
          </span>
          <span className="ml-auto text-ink-3 font-mono">sandbox → your inbox</span>
        </div>
      </div>
    </div>
  );
}
