# Overlap: Methodology

**Overlap** is a cold-email tool for students and early-career people who want to work at Indian startups. It is built for the Proofr founding full-stack internship assignment, with Mapped (mpped.com) as the reference.

- Live app: https://overlap-five-umber.vercel.app (open with `?demo=1` to load a sample profile)
- Code: https://github.com/patelatwork/Overlap

---

## Approach

**The problem as I understood it.** Mapped takes a person's background, finds people they share something with, ranks them by that overlap, and writes a personal first email. The brief asks for the same flow, with two changes. The people are founders of Indian startups instead of investment bankers, and the pool must be my own sourced database.

Most cold emails fail for one of two reasons. They are generic ("I came across your profile"), or they are personal in a way that isn't true ("I've followed your journey for years"). A founder can spot both in a second. So I set one rule for the product: **every sentence it writes must be backed by a fact it can point to**, either from the user's CV or from the founder's public record. The name Overlap comes from that idea: the email is built from where the two backgrounds overlap, and nowhere else.

Using Mapped, the flow is simple: add your background, get a ranked list of people with the reason each one is relevant, then review and send a drafted email to each. What I liked most is that the ranking explains itself, so the list feels earned rather than random. What I wanted more of was the same transparency in the email: why each line was written, and proof it was true before sending. That became Overlap's Receipts. Mapped is also built for investment banking, so the people pool had to be rebuilt from scratch for Indian startups.

**What I built.** The full flow runs end to end on real data:

1. **You.** Upload a CV PDF or paste text. An open-weight LLM pulls out education, companies, skills, projects and interests as editable "fact chips". Without a key, a rule-based parser does it instead.
2. **People.** Founders are ranked by overlap. Each one shows its reasons ("Both IIT Bombay", "Fintech interest", "Hiring now"). A profile sheet shows their background, sources, a small overlap map, and the email finder.
3. **Review.** A draft per founder. **Receipts** tag each sentence with the facts behind it, and a second pass flags any claim nothing supports. The queue is keyboard-driven (J/K). Sending is locked to the user's own inbox.
4. **Track.** A board from Sent → Replied → Meeting → Closed, with follow-up nudges and CSV export.
5. **Calendar.** Booked calls, follow-ups due and send dates on a month view. One click adds an event to Google Calendar or downloads a `.ics` file.

User data is saved in the browser first and synced to Postgres. A returning user, or the same user on another device, gets everything back from a private restore link, with no signup.

**From a minimal brief to a product.** I listed what the brief scores (a working flow, judgment, data and emails, frugality, product thinking, UI) and made each screen of the reference a vertical slice. My order was: data model and database first, then deterministic matching, then the LLM pieces with keyless fallbacks, then the UI. That kept the whole flow working at every step. When a choice came up, I picked the option a reviewer could run in three commands without signing up for anything.

## Data sourcing

**What's in it.** 46 Indian startups and 86 founders (`src/data/startups.json`). They cover consumer, commerce, fintech, B2B SaaS, AI, dev-tools, data, edtech, health and spacetech, from bootstrapped to public, across Bengaluru, Mumbai, Delhi NCR, Chennai and Hyderabad. Each startup has a one-liner, sectors, stage, city, team size, last raise, hiring link and tech-stack hints. Each founder has a role, education, past companies, city and public links. **Every record carries its source URLs.**

**How I sourced it.** By hand, from public pages: company About/Team pages, Y Combinator company pages, Wikipedia, and press coverage (read, not scraped). No site was scraped against its terms. The only automated reading is a fact-check script that fetches each cited page once, politely, and reads Wikipedia only through its public API.

**How I chose the companies.** I asked one question: *would I actually want to work here as an intern?* The rubric:

- **A product I'd use or respect** (Razorpay, Postman, Zerodha-style infrastructure and consumer products).
- **Team quality and a public founder trail,** because without a public background there is nothing true to personalise from.
- **A hiring signal,** meaning a live careers page.
- **Sectors I care about:** AI, dev-tools, fintech, consumer.
- **Leverage for an intern.** This is the weakest part of the current set: it leans towards growth-stage companies, because their founders are better documented. The next 100 would be seed to Series A.

**Keeping the data honest.** `scripts/verify-facts.ts` checks every founder fact (school, past company) against the text of its cited sources. A fact counts as confirmed only when the page names the founder and mentions the fact nearby. Currently **all 151 of 151 facts are confirmed** by a cited page. Getting there was worth it. The first run confirmed only 42 of 97, and chasing the rest turned up about 20 facts that were actually wrong, not just unsourced. Some founders had the wrong college: Innovaccer's founders went to IIT Kharagpur, not IIT Kanpur, and Khatabook's CEO went to IIT Bombay. Others had the wrong employer: Chargebee's CEO came from Cognizant, not Zoho, and Gupshup's CEO came from Citibank and Merrill Lynch, not Goldman Sachs. I corrected each one from a source the script can read, such as university alumni pages, investor profiles and interviews. If a fact ever fails a later re-check, it is shown as unverified in the profile and in each email's receipts. It also reaches the model marked "(unverified)", with an instruction never to build the email on it.

## Email-finding method

**What runs today (free).** For each founder, `/api/email-check`:

1. Generates candidate addresses from the common founder patterns, each with a prior from how often startups use it: `first@` 62, `first.last@` 48, `flast@` 30, `firstlast@` 24, and so on.
2. Checks the company domain live with DNS: MX records (does it accept mail at all), the mail provider (Google Workspace, Microsoft 365, Zoho), SPF and DMARC.
3. Combines the prior and the domain signals into a confidence score from 0 to 100, and shows each step in the UI.

On the real sample, **all 46 company domains (covering all 86 founders) accept mail**: 37 on Google Workspace, 4 on Microsoft 365, 1 on Zoho and 4 on other providers. All 46 have SPF and 45 have DMARC. The results are saved in `src/data/email-checks.json` and can be re-run with `scripts/check-emails.ts`.

**The honest limit.** DNS proves a domain accepts mail. It does **not** prove a mailbox exists. Every top guess today is `first@domain` at 60–69% confidence. That is a ranked guess, not a verified address, and the UI says so.

**How I would verify it properly:**

1. **Seed the pattern.** One real address at a company (from a press release, a contact page, a GitHub commit email, or a talk slide) fixes the pattern for everyone there. This is free and the strongest signal.
2. **Verify the top 1–2 candidates per founder** with a verification API. It checks the mailbox over SMTP without sending, flags catch-all domains, and filters role and disposable addresses.
3. **Handle catch-all domains.** When a domain accepts every address, mark the result "unknown" rather than "valid", and fall back to the seeded pattern.
4. **Re-verify before each send,** and treat a bounce as a signal to try the next candidate.

I did not build SMTP probing myself. Port 25 is blocked on serverless platforms, and probing from a home or shared IP damages its reputation. Doing it at scale is exactly the job a verification vendor exists for.

**Cost per 1,000 founders** (approximate, from vendors' public pricing; prices change often):

| Approach | What you get | Cost per 1,000 founders |
|---|---|---|
| Patterns + DNS (built) | Ranked guesses, domain confirmed | **$0** |
| + verification API on top 2 candidates (~2,000 checks) | Mailbox-level valid / invalid / catch-all | **≈ $4–8** with MillionVerifier (~$1.8–3.9 per 1,000 checks); **≈ $16** with NeverBounce ($8 per 1,000) |
| Email-finder service instead (e.g. Hunter) | Found + verified address, where they have one | **≈ $15–25** (Growth: $149 for 10,000 credits, 1 credit per found email); $49 for 2,000 credits on Starter |

**My recommendation:** patterns + DNS + seeding, plus a cheap verifier on the top two candidates, at **roughly $5–10 per 1,000 founders**. Use a finder service only for founders where seeding fails.

## Matching and personalisation

**Matching is deterministic and explainable: no LLM decides the ranking.** Each overlap adds a fixed weight and emits a human-readable reason (`src/lib/match.ts`):

| Signal | Weight |
|---|---|
| Same school | 30 (+10 for the same "family", e.g. both IITs) |
| Same past company | 28 |
| Sector fit with the user's interests | 14 each, max 22 |
| Skills ↔ the company's stack | 4 each, max 12 |
| Shared interests | 5 each, max 10 |
| Same city | 8 |
| Preferred stage | 6 |
| Hiring now | 4 |

The score is normalised against a "perfect" overlap of 120. Shared school and company weigh most because they are the facts a founder responds to: they are specific, checkable, and create instant trust. Sector and skills say why the user fits the company. City, stage and hiring are tie-breakers. Because every point comes with a reason, the user can see *why* someone ranks high, and so can I when tuning.

**Keeping each email true and personal:**

1. **The model only sees numbered facts.** These are the user's facts, the founder's facts and the company facts, plus the ranked overlaps. It has to write a short email (70–110 words, no filler, no flattery) and cite fact IDs for every sentence.
2. **Receipts.** Each sentence is shown with its sources. Hovering shows "from your CV: B.Tech, IIT Bombay ↔ founder: IIT Bombay".
3. **A second, deterministic check** (`src/lib/verify-claims.ts`) matches each sentence against the facts and flags anything unsupported, with a truth score. For example, in testing the model added "where I built services using Go, Postgres and React" to an internship line. The CV supported the internship but not that detail, the checker flagged it, and the draft scored 67/100. One click removes the line.
4. **Unverified founder facts** reach the model marked "(unverified)", and it is told never to open with them. They also show as unverified in the receipts, so the user can see when a line rests on one.
5. **The user always edits and approves.** Nothing is sent automatically.

## Tools and AI used

- **Claude Code (Anthropic's agentic coding tool).** I used it to plan the architecture, scaffold and write much of the code, debug issues, and write the test scripts. I directed the product decisions, reviewed the code, and tested the flows.
- **In the product: `openai/gpt-oss-120b` on Groq's free tier,** an open-weight model (Apache 2.0). It handles CV extraction and drafting; `gpt-oss-20b` is the faster model. I started with Llama 3.3 70B, but Groq retired its Llama chat models during the build, so I switched. The LLM client works with any OpenAI-compatible endpoint, including a local Ollama with no key.
- **Free tools:** Neon (free Postgres) and its CLI, PGlite (embedded Postgres for tests and keyless local runs), unpdf (CV text extraction), Node's DNS resolver (email checks), Wikipedia's public API (fact checks), and Vercel's free tier for hosting.
- **No paid API keys are used.** All keys stay in environment variables, never in the repo.

## Tech stack and architecture

```
Browser (Next.js client)                     Server (Vercel functions)          Data
CV PDF → text ─────────────────────────────▶ /api/extract  LLM → JSON facts
Ranking (deterministic TypeScript)           /api/draft    LLM → email + claims
Local store (works offline) ◀────sync──────▶ /api/sync     Neon Postgres: workspaces, outreach, meetings
                                             /api/email-check  DNS MX/SPF/DMARC + patterns
                                             /api/send     SMTP, locked to the user's inbox
startups.json ◀──────────────────────────────────────────── curated, source-linked, versioned in git
```

- **Next.js 16 (App Router) + TypeScript on Vercel:** one repo, one deploy, and server functions next to the UI.
- **Tailwind CSS v4, Radix UI, Motion, dnd-kit:** fast to build an accessible, polished UI with.
- **The startup database is a versioned JSON file** validated by a zod schema. At 46 companies, a file that diffs in git and is easy to review beats a database table. It moves to Postgres when it grows or needs a pipeline.
- **User data is local-first with cloud sync.** Every edit lands in the browser at once, so the UI never waits on the network. It then syncs to Neon Postgres through `/api/sync`. There are **no accounts**: each browser holds a random workspace token, and the server stores only its SHA-256 hash. A private restore link opens the same workspace elsewhere. Conflicts resolve last-write-wins per row by timestamp, and deletes are tombstones, so they reach other devices. The tables keep typed columns (status, sent_at, starts_at) for querying, plus the full JSON. Without `DATABASE_URL`, the app still runs, saving in the browser only.
- **Calendar without OAuth.** "Add to Google Calendar" links and `.ics` files instead of calendar API access. Founders are never added as attendees.
- **Sandboxed sending.** SMTP (a Gmail App Password) delivers only to an allow-list of the owner's addresses, and every founder domain is blocked on the server. Without SMTP, "Send" opens a Gmail draft addressed to the user.
- **Tests:** the sync SQL runs against an embedded Postgres (`npm run test:sync`), and a two-device script tests restore and merge against the live API.

## Costs

**Running it today: $0 a month.** It uses Vercel Hobby, Neon's free tier, Groq's free tier for an open-weight model, free DNS lookups, and the user's own Gmail for test sends.

**At scale** (estimates; LLM prices from Groq's public listings, which change often):

- **LLM.** One user who parses a CV and drafts 20 emails uses about 40k input and 9k output tokens. At roughly $0.33 per million input and $0.71 per million output tokens for gpt-oss-120b, that is **about $0.02 per active user**, or **about $20 per 1,000 active users**. Caching drafts and using the 20B model for extraction would cut this further.
- **Database.** The free Neon tier is enough for thousands of users, since each workspace is a few KB. A paid plan becomes worthwhile at around 10k+ active users, and it is still small next to LLM costs.
- **Email verification.** About $5–10 per 1,000 founders (see above). This is a one-time cost per founder, re-verified before sends.
- **Hosting.** Vercel's free tier covers early traffic. The Pro plan becomes necessary with real users and commercial use.

**Rough total for 1,000 active users and a 1,000-founder database: about $30–50 a month,** mostly LLM and verification.

## Limitations and trade-offs

- **Email addresses are ranked guesses, not verified mailboxes.** DNS checks run, but SMTP verification does not (see above). That was a deliberate cut: it is costly or risky to do myself, and the plan for it is costed.
- **Fact coverage is narrow.** All 151 checked facts (schools and past companies) are confirmed by a cited page. But the check is a text match, so it can't catch a page that is itself wrong, and bios and interests aren't checked automatically. Seven founders have no checkable facts, and some sources are secondary profile sites rather than primary records. I kept founders only where at least one source could be read. I dropped three startups (Wingify, Appsmith, Yellow.ai) because I couldn't confirm their founders' backgrounds.
- **The database is small and leans growth-stage.** 46 startups and 86 founders, chosen for quality and public records rather than volume. The brief said a working approach on a real sample beats a big database, so I put the time into verification and flow over count.
- **No inbox integration.** Replies are marked by hand. Reading Gmail would need OAuth and Google's verification for restricted scopes, which was out of scope for a weekend.
- **No accounts.** The restore link is convenient and private, but anyone holding it can open the workspace, and there is no "forgot my link" recovery. Accounts (email magic link) are the next step for real users.
- **The LLM can still embellish.** The claim checker catches most of it, but the check is lexical, not semantic. A cleverly paraphrased false claim could pass.
- **Sending is sandboxed by design.** The brief forbids emailing founders, so real sending, deliverability and rate limits are designed for but not built.
- **The API routes have no per-user rate limiting yet.** A public deployment would need it before real traffic, to protect the free LLM quota.

## Beyond the product

**Going beyond Mapped:**

1. **Proof-backed outreach as the core.** Every sentence carries a receipt. Extended, the user could attach proof of work (a GitHub repo, a deployed project, a short Loom) that the email links to, chosen by relevance to that founder's product.
2. **Timing signals.** Rank by "why now", not just "who": a fresh funding round, a new job post on the careers page, a product launch, or a founder's recent talk. A message tied to this week's news gets replies.
3. **Warm paths before cold ones.** Detect mutual connections (same college batch, same ex-team, a shared community such as Proofr's) and suggest asking for an intro first.
4. **Learning from outcomes.** Log which overlaps and phrasings get replies. Re-weight the matching from real reply rates instead of my hand-set weights, while keeping the reasons readable.
5. **A two-sided marketplace.** Founders who are hiring could opt in, set "office hours" and the kind of people they want to hear from, and get a ranked inbox of proof-backed notes. That fits Proofr's model of helping startups hire from its community.

**Engineering it to scale:**

- **Data pipeline.** Move the startup database to Postgres with a source-tracked ingestion pipeline: public company pages, YC and accelerator directories, funding announcements, and job boards, all within each site's terms. Re-verify facts on a schedule, and add pgvector for semantic matching of projects to products.
- **Jobs and queues** for email verification, fact checks and draft generation, with caching per (user, founder) pair.
- **Real sending through the user's own Gmail or Outlook** via OAuth, with send windows, daily caps, warm-up, and bounce and reply handling, so deliverability stays good and nothing goes out without approval.
- **Accounts and privacy.** Magic-link auth, encryption at rest for CVs, data export and deletion, and compliance with India's DPDP Act 2023, including a suppression list for founders who opt out.
- **Abuse protection.** Rate limits per user and IP, and per-founder contact limits across all users, so no founder gets flooded.

**If I were the founder or product owner:** start narrow with students and new grads in India targeting startup internships, where Proofr's community already is. Measure one number: **reply rate per email sent**. Keep the tool free for job-seekers, because their trust and volume are the moat. Monetise the startup side instead: hiring founders pay to be discoverable, to get a pre-qualified inbox, and to post roles into it. The direction is from "cold email generator" to **the trusted channel between Indian startups and the people who want to build with them**, where every message is true by construction.

---

*Hours spent: about 20. Built with Claude Code as the primary coding tool.*
