"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Eye, Loader2, PenLine, RefreshCw, Send, ShieldCheck, SkipForward, Trash2, TriangleAlert, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Nav } from "@/components/nav";
import { Avatar, Button, Eyebrow, ReasonPill } from "@/components/ui";
import { emailCheckFor, founderIndex } from "@/lib/data";
import { allFacts } from "@/lib/facts";
import { scoreFounder } from "@/lib/match";
import { actions, useAppState, useHydrated } from "@/lib/store";
import type { Claim, Draft } from "@/lib/types";
import { truthScore, verifyClaims } from "@/lib/verify-claims";
import { cn } from "@/lib/cn";
import { flushSync } from "@/lib/sync";

export default function ReviewPage() {
  return (
    <Suspense>
      <Review />
    </Suspense>
  );
}

const DAY = 86_400_000;

function Review() {
  const hydrated = useHydrated();
  const profile = useAppState((s) => s.profile);
  const shortlist = useAppState((s) => s.shortlist);
  const drafts = useAppState((s) => s.drafts);
  const params = useSearchParams();
  const router = useRouter();

  // Queue = shortlisted + drafted-but-unsent, in shortlist order
  const queue = useMemo(() => {
    const ids = [...shortlist, ...Object.values(drafts).filter((d) => d.status === "drafted").map((d) => d.founderId)];
    return Array.from(new Set(ids)).filter((id) => founderIndex.has(id) && (!drafts[id] || drafts[id].status === "drafted"));
  }, [shortlist, drafts]);

  const [cur, setCur] = useState<string | null>(null);
  useEffect(() => {
    const f = params.get("f");
    if (f && queue.includes(f)) setCur(f);
    else if (!cur || !queue.includes(cur)) setCur(queue[0] ?? null);
  }, [params, queue, cur]);

  const [loading, setLoading] = useState<string | null>(null);
  const [mode, setMode] = useState<"receipts" | "edit">("receipts");
  const [activeClaim, setActiveClaim] = useState<number | null>(null);
  const [smtp, setSmtp] = useState(false);
  useEffect(() => {
    fetch("/api/send").then((r) => r.json()).then((j) => setSmtp(Boolean(j.smtp))).catch(() => {});
  }, []);

  const hit = cur ? founderIndex.get(cur) : undefined;
  const draft = cur ? drafts[cur] : undefined;
  const match = useMemo(() => (profile && hit ? scoreFounder(profile, hit.founder, hit.startup) : null), [profile, hit]);
  const facts = useMemo(() => (profile && match ? allFacts(profile, match) : []), [profile, match]);

  const generate = useCallback(
    async (id: string, tone: "warm" | "crisp" = "warm", instruction?: string) => {
      if (!profile) return;
      setLoading(id);
      try {
        const res = await fetch("/api/draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user: profile, founderId: id, tone, instruction }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        const h = founderIndex.get(id)!;
        const prev = drafts[id];
        const d: Draft = {
          id,
          founderId: id,
          startupId: h.startup.id,
          subject: j.subject,
          body: j.body,
          claims: j.claims,
          engine: j.engine,
          tone,
          status: "drafted",
          history: [...(prev?.history ?? []), { at: Date.now(), event: prev ? `Regenerated (${tone})` : `Drafted by ${j.engine === "llm" ? "gpt-oss-120b" : "template engine"}` }],
          updatedAt: Date.now(),
        };
        actions.upsertDraft(d);
      } catch (e) {
        toast.error(`Couldn't draft: ${(e as Error).message}`);
      } finally {
        setLoading(null);
      }
    },
    [profile, drafts],
  );

  // auto-draft current if missing
  useEffect(() => {
    if (cur && profile && !drafts[cur] && loading !== cur) generate(cur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, profile]);

  // live receipts on edit
  const claims: Claim[] = useMemo(() => {
    if (!draft || !match || !profile) return [];
    return verifyClaims(draft.body, facts, [profile.name, match.founder.name, match.startup.name, profile.goal]);
  }, [draft, facts, match, profile]);
  const truth = truthScore(claims);
  const unsupported = claims.filter((c) => c.status === "unsupported");
  const unverifiedFounderFacts = Array.from(
    new Set(claims.flatMap((c) => c.sources.filter((x) => x.side === "founder" && x.verified === false).map((x) => x.fact))),
  );

  const idx = cur ? queue.indexOf(cur) : -1;
  const go = (d: number) => {
    if (!queue.length) return;
    const n = queue[(idx + d + queue.length) % queue.length];
    setCur(n);
    router.replace(`/review?f=${n}`, { scroll: false });
  };

  async function send() {
    if (!draft || !match || !profile) return;
    const to = profile.email.trim();
    const founderEmail = emailCheckFor(match.founder.id)?.best?.email;
    if (unsupported.length && !confirmUnsupported.current) {
      confirmUnsupported.current = true;
      toast.warning(`${unsupported.length} sentence(s) can't be backed by a fact. Press send again to send anyway.`);
      return;
    }
    confirmUnsupported.current = false;
    let via = "gmail";
    if (smtp && to) {
      const r = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, subject: draft.subject, body: draft.body, founderName: match.founder.name, company: match.startup.name }),
      });
      if (r.ok) via = "smtp";
    }
    if (via === "gmail") {
      const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(`[TEST → ${match.founder.name}] ${draft.subject}`)}&body=${encodeURIComponent(draft.body)}`;
      window.open(url, "_blank", "noopener");
    }
    actions.patchDraft(
      draft.founderId,
      { status: "sent", sentAt: Date.now(), sentTo: to || "(your inbox)", followUpAt: Date.now() + 4 * DAY },
      `Sent (sandbox → ${to || "you"}${via === "smtp" ? ", via SMTP" : ", via Gmail"}) · would go to ${founderEmail ?? "founder"}`,
    );
    actions.toggleShortlist(draft.founderId);
    flushSync(); // record the send in the database right away
    toast.success(via === "smtp" ? `Test email delivered to ${to}` : "Opened in Gmail, addressed to you. Moved to Track.", {
      action: { label: "Track", onClick: () => router.push("/track") },
    });
  }
  const confirmUnsupported = useRef(false);

  function removeSentence(text: string) {
    if (!draft) return;
    const body = draft.body.replace(text, "").replace(/ {2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    actions.patchDraft(draft.founderId, { body }, "Removed an unsupported sentence");
  }

  // keyboard: j/k move, e edit, s send, r regenerate, t tone
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") {
        if (e.key === "Escape") (t as HTMLInputElement).blur(), setMode("receipts");
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "j") go(1);
      else if (e.key === "k") go(-1);
      else if (e.key === "e") (e.preventDefault(), setMode("edit"));
      else if (e.key === "s") send();
      else if (e.key === "r" && cur) generate(cur, draft?.tone ?? "warm");
      else if (e.key === "t" && cur) generate(cur, draft?.tone === "warm" ? "crisp" : "warm");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (hydrated && !profile)
    return (
      <>
        <Nav />
        <Empty title="Add your background first." href="/onboard" cta="Start" />
      </>
    );

  if (hydrated && !queue.length)
    return (
      <>
        <Nav />
        <Empty title="Your review queue is empty." body="Add founders from the People list with the + button, then come back to review and send." href="/people" cta="Find people" />
      </>
    );

  const founderEmail = cur ? emailCheckFor(cur)?.best : undefined;

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-[1280px] px-5 py-6 grid lg:grid-cols-[250px_1fr_320px] gap-6">
        {/* queue */}
        <aside className="lg:sticky lg:top-20 self-start">
          <div className="flex items-center justify-between">
            <Eyebrow>Queue · {queue.length}</Eyebrow>
            <span className="text-[11px] text-ink-3">
              <kbd>j</kbd> <kbd>k</kbd>
            </span>
          </div>
          <div className="mt-3 space-y-1">
            {queue.map((id) => {
              const h = founderIndex.get(id)!;
              const d = drafts[id];
              return (
                <button
                  key={id}
                  onClick={() => {
                    setCur(id);
                    router.replace(`/review?f=${id}`, { scroll: false });
                  }}
                  className={cn("w-full flex items-center gap-2.5 rounded-xl p-2 text-left transition-colors", id === cur ? "bg-card border border-line shadow-card" : "hover:bg-paper-2 border border-transparent")}
                >
                  <Avatar name={h.founder.name} size={30} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium truncate">{h.founder.name}</div>
                    <div className="text-[11.5px] text-ink-3 truncate">{h.startup.name}</div>
                  </div>
                  {loading === id ? <Loader2 size={13} className="animate-spin text-ink-3" /> : d ? <span className="h-1.5 w-1.5 rounded-full bg-green" title="Drafted" /> : <span className="h-1.5 w-1.5 rounded-full bg-line-2" />}
                </button>
              );
            })}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full mt-4"
            disabled={Boolean(loading)}
            onClick={async () => {
              for (const id of queue) if (!drafts[id]) await generate(id);
            }}
          >
            <Wand2 size={13} /> Draft all
          </Button>
        </aside>

        {/* letter */}
        <section>
          {hit && match && (
            <AnimatePresence mode="wait">
              <motion.div key={cur} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                <div className="flex items-center gap-3 mb-4">
                  <Avatar name={hit.founder.name} size={42} />
                  <div className="flex-1">
                    <div className="font-display text-[28px] leading-none">{hit.founder.name}</div>
                    <div className="text-[13px] text-ink-3 mt-1">
                      {hit.founder.role} · {hit.startup.name}
                    </div>
                  </div>
                  <Link href={`/people?p=${hit.founder.id}`} className="text-[12.5px] text-ink-3 hover:text-ink underline underline-offset-2">
                    View profile
                  </Link>
                </div>
                <div className="flex flex-wrap gap-1 mb-4">
                  {match.reasons.slice(0, 5).map((r) => (
                    <ReasonPill key={r.kind + r.label} kind={r.kind}>
                      {r.label}
                    </ReasonPill>
                  ))}
                </div>

                <div className="card overflow-hidden">
                  <div className="px-5 py-3 border-b border-line text-[13px] space-y-1.5 bg-paper-2/40">
                    <div className="flex gap-3">
                      <span className="text-ink-3 w-14">To</span>
                      <span className="flex-1">
                        <span className="font-mono text-[12.5px] bg-green-soft text-green rounded px-1.5 py-0.5">{profile?.email || "your inbox"}</span>
                        <span className="text-ink-3 ml-2 text-[12px]">
                          sandbox · in production → <span className="font-mono line-through decoration-ink-3/60">{founderEmail?.email}</span>
                        </span>
                      </span>
                    </div>
                    <div className="flex gap-3 items-center">
                      <span className="text-ink-3 w-14">Subject</span>
                      {draft ? (
                        <input
                          value={draft.subject}
                          onChange={(e) => actions.patchDraft(draft.founderId, { subject: e.target.value })}
                          className="flex-1 bg-transparent outline-none font-medium"
                        />
                      ) : (
                        <div className="skeleton h-4 w-64" />
                      )}
                    </div>
                  </div>

                  <div className="relative px-6 py-6 min-h-[300px]">
                    {!draft || loading === cur ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-[13px] text-ink-3 mb-5">
                          <Loader2 size={14} className="animate-spin" /> Writing from {match.reasons.filter((r) => r.kind !== "hiring").length} shared facts…
                        </div>
                        {[90, 100, 95, 70, 40].map((w, i) => (
                          <div key={i} className="skeleton h-4" style={{ width: `${w}%` }} />
                        ))}
                      </div>
                    ) : mode === "edit" ? (
                      <textarea
                        autoFocus
                        value={draft.body}
                        onChange={(e) => actions.patchDraft(draft.founderId, { body: e.target.value })}
                        className="w-full min-h-[300px] bg-transparent outline-none text-[15.5px] leading-[1.75] resize-none font-[450]"
                      />
                    ) : (
                      <div className="text-[15.5px] leading-[1.75] whitespace-pre-wrap" onDoubleClick={() => setMode("edit")}>
                        <ReceiptsBody body={draft.body} claims={claims} active={activeClaim} onHover={setActiveClaim} />
                      </div>
                    )}
                  </div>

                  <div className="px-4 py-3 border-t border-line flex flex-wrap items-center gap-2 bg-paper-2/40">
                    <div className="flex rounded-full border border-line bg-card p-0.5">
                      {(["receipts", "edit"] as const).map((m) => (
                        <button key={m} onClick={() => setMode(m)} className={cn("h-7 px-3 rounded-full text-[12.5px] flex items-center gap-1.5", mode === m ? "bg-ink text-paper" : "text-ink-2")}>
                          {m === "receipts" ? <Eye size={12} /> : <PenLine size={12} />} {m === "receipts" ? "Receipts" : "Edit"}
                        </button>
                      ))}
                    </div>
                    <div className="flex rounded-full border border-line bg-card p-0.5">
                      {(["warm", "crisp"] as const).map((t) => (
                        <button key={t} disabled={Boolean(loading)} onClick={() => cur && generate(cur, t)} className={cn("h-7 px-3 rounded-full text-[12.5px] capitalize", draft?.tone === t ? "bg-paper-2 font-medium" : "text-ink-3")}>
                          {t}
                        </button>
                      ))}
                    </div>
                    <Button variant="ghost" size="sm" disabled={Boolean(loading)} onClick={() => cur && generate(cur, draft?.tone ?? "warm")}>
                      <RefreshCw size={13} /> Regenerate
                    </Button>
                    <span className="text-[11px] text-ink-3 font-mono ml-1">{draft?.engine === "llm" ? "gpt-oss-120b" : draft ? "template engine" : ""}</span>
                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          if (!cur) return;
                          actions.removeDraft(cur);
                          actions.toggleShortlist(cur);
                        }}
                        title="Remove from queue"
                      >
                        <Trash2 size={13} />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => go(1)}>
                        <SkipForward size={13} /> Skip
                      </Button>
                      <Button variant="accent" size="sm" onClick={send} disabled={!draft || Boolean(loading)}>
                        <Send size={13} /> Send test <kbd className="!bg-white/20 !border-white/30 !text-white">s</kbd>
                      </Button>
                    </div>
                  </div>
                </div>
                <div className="mt-3 text-[11.5px] text-ink-3 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    <kbd>e</kbd> edit
                  </span>
                  <span>
                    <kbd>r</kbd> regenerate
                  </span>
                  <span>
                    <kbd>t</kbd> switch tone
                  </span>
                  <span>
                    <kbd>s</kbd> send test
                  </span>
                  <span>
                    <kbd>esc</kbd> done editing
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </section>

        {/* receipts panel */}
        <aside className="lg:sticky lg:top-20 self-start space-y-4">
          <div className="card p-4">
            <div className="flex items-center justify-between">
              <Eyebrow>Truth check</Eyebrow>
              <ShieldCheck size={15} className={truth === 100 ? "text-green" : "text-amber"} />
            </div>
            <div className="flex items-end gap-2 mt-2">
              <span className="font-display text-5xl leading-none tabular-nums">{draft ? truth : "–"}</span>
              <span className="text-ink-3 text-sm mb-1">/ 100 backed by facts</span>
            </div>
            <div className="h-1.5 rounded-full bg-line mt-3 overflow-hidden">
              <motion.div className={cn("h-full", truth === 100 ? "bg-green" : truth >= 70 ? "bg-amber" : "bg-red")} animate={{ width: `${draft ? truth : 0}%` }} />
            </div>
            <p className="text-[12px] text-ink-3 mt-3 leading-relaxed">
              Every name, school, company and number in the email must appear in your facts or the founder&apos;s sourced profile. Hover a sentence to see its receipts.
            </p>
          </div>

          {unverifiedFounderFacts.length > 0 && (
            <div className="card p-4 border-amber/40 bg-amber-soft/40">
              <div className="text-amber text-sm font-medium flex items-center gap-2">
                <TriangleAlert size={14} /> Double-check before a real send
              </div>
              <p className="text-[12.5px] text-ink-2 mt-1.5">
                This email leans on founder facts we cited but could not find automatically in the source text:
              </p>
              <ul className="mt-1.5 space-y-0.5 text-[12.5px] text-ink-2 list-disc pl-4">
                {unverifiedFounderFacts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {unsupported.length > 0 && (
            <div className="card p-4 border-red/40">
              <div className="flex items-center gap-2 text-red text-sm font-medium">
                <TriangleAlert size={14} /> {unsupported.length} claim{unsupported.length > 1 ? "s" : ""} we can&apos;t back up
              </div>
              <div className="mt-2 space-y-2">
                {unsupported.map((c) => (
                  <div key={c.text} className="text-[12.5px]">
                    <div className="text-ink-2">&ldquo;{c.text}&rdquo;</div>
                    <div className="text-red/80 mt-0.5">{c.sources[0]?.fact}</div>
                    <button onClick={() => removeSentence(c.text)} className="mt-1 text-[12px] underline text-ink-3 hover:text-ink">
                      Remove sentence
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card p-4">
            <Eyebrow>Receipts</Eyebrow>
            <div className="mt-3 space-y-2.5">
              {claims
                .map((c, i) => ({ c, i }))
                .filter(({ c }) => c.status === "supported")
                .map(({ c, i }) => (
                  <div
                    key={i}
                    onMouseEnter={() => setActiveClaim(i)}
                    onMouseLeave={() => setActiveClaim(null)}
                    className={cn("rounded-lg p-2 -mx-2 transition-colors text-[12.5px]", activeClaim === i && "bg-green-soft")}
                  >
                    <div className="text-ink-2 line-clamp-1">&ldquo;{c.text}&rdquo;</div>
                    {c.sources.map((s) => (
                      <div key={s.fact} className="flex items-start gap-1.5 mt-1">
                        <span className={cn("mt-1 h-1.5 w-1.5 rounded-full shrink-0", s.side === "user" ? "bg-blue" : s.side === "founder" ? (s.verified === false ? "bg-amber" : "bg-accent") : "bg-ink-3")} />
                        <span className="text-ink-3">
                          <span className="font-mono text-[10px] uppercase mr-1">{s.side === "user" ? "you" : s.side}</span>
                          {s.fact}
                          {s.side === "founder" && (s.verified === false ? <span className="text-amber ml-1">· unverified</span> : <span className="text-green ml-1">· verified</span>)}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              {!claims.some((c) => c.status === "supported") && <div className="text-[12.5px] text-ink-3">Receipts appear once the draft is ready.</div>}
            </div>
          </div>

          {draft && draft.history.length > 0 && (
            <div className="text-[11.5px] text-ink-3 space-y-0.5 px-1">
              {draft.history.slice(-3).map((h) => (
                <div key={h.at}>
                  {new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {h.event}
                </div>
              ))}
            </div>
          )}
        </aside>
      </main>
    </>
  );
}

function ReceiptsBody({ body, claims, active, onHover }: { body: string; claims: Claim[]; active: number | null; onHover: (i: number | null) => void }) {
  // Re-walk the body, wrapping each claim's text where it occurs, preserving whitespace/newlines.
  const parts: React.ReactNode[] = [];
  let rest = body;
  let key = 0;
  claims.forEach((c, i) => {
    const at = rest.indexOf(c.text);
    if (at < 0) return;
    if (at > 0) parts.push(<span key={key++}>{rest.slice(0, at)}</span>);
    parts.push(
      <span
        key={key++}
        data-active={active === i}
        onMouseEnter={() => onHover(i)}
        onMouseLeave={() => onHover(null)}
        className={cn("claim", `claim-${c.status}`)}
        title={c.sources.map((s) => `${s.side === "user" ? "you" : s.side}: ${s.fact}`).join("\n")}
      >
        {c.text}
      </span>,
    );
    rest = rest.slice(at + c.text.length);
  });
  if (rest) parts.push(<span key={key++}>{rest}</span>);
  return <>{parts}</>;
}

function Empty({ title, body, href, cta }: { title: string; body?: string; href: string; cta: string }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="font-display text-4xl">{title}</h1>
      {body && <p className="text-ink-2 mt-3">{body}</p>}
      <Link href={href}>
        <Button className="mt-6" size="lg">
          {cta} <ArrowRight size={16} />
        </Button>
      </Link>
    </main>
  );
}
