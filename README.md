# Overlap

**Cold emails to Indian startup founders, written only from what you actually share with them.**

Overlap reads your CV, ranks founders from a hand-built database of Indian startups by what you have in common, and drafts a short email for each one. Every sentence is checked against facts from your CV or the founder's public profile. You review it, test-send it to yourself, and track the conversation through to a booked call.

Built for the Proofr founding full-stack internship assignment, with [mpped.com](https://mpped.com) as the reference.

- **Live app:** https://overlap-five-umber.vercel.app (add `?demo=1` to load a sample profile)
- **Methodology doc:** METHODOLOGY_DOC_URL_HERE

## The flow

| Step | Screen | What happens |
|---|---|---|
| 1 | **You** `/onboard` | Upload a CV PDF or paste text. An open-weight LLM extracts education, companies, skills, projects and interests as editable fact chips. Without a key, a rule-based parser does it. |
| 2 | **People** `/people` | Founders ranked by overlap, each with the reasons ("Both IIT Bombay", "Fintech interest"). The profile sheet shows their background, an overlap map, sources, and the email finder. |
| 3 | **Review** `/review` | A draft per founder. **Receipts** tag each sentence with the facts behind it and flag any claim nothing supports. Keyboard-driven (J/K). Sending is sandboxed to your own inbox. |
| 4 | **Track** `/track` | Board: Sent → Replied → Meeting → Closed. Follow-up nudges are due 4 days after sending, then every 5 days. CSV export. |
| 5 | **Calendar** `/calendar` | Booked calls, follow-ups due and send dates on a month view. One click adds an event to Google Calendar or downloads a `.ics` file. Founders are never invited. |

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: every key is optional
npm run dev                  # http://localhost:3000
```

**It runs with zero keys.** Without `GROQ_API_KEY`, CV parsing and drafting fall back to rule-based code. Without `DATABASE_URL`, everything is saved in the browser.

| Variable | What it enables |
|---|---|
| `GROQ_API_KEY` | LLM extraction and drafting with `openai/gpt-oss-120b` (open-weight, Apache 2.0) on Groq's free tier. Any OpenAI-compatible endpoint works via `LLM_BASE_URL`, including a local Ollama with no key. |
| `DATABASE_URL` | Cloud backup of each user's profile, sent emails, pipeline and meetings. Use a Neon Postgres URL, or `pglite:./.data/db` for an embedded local Postgres with no account. |
| `SMTP_USER`, `SMTP_PASS`, `SEND_ALLOWLIST` | Real test sends through a Gmail App Password. The app only ever delivers to addresses in `SEND_ALLOWLIST`, and it blocks every founder domain. |

## How it works

```
Browser (Next.js client)                        Server (route handlers)              Data
CV PDF → text ───────────────────────────────▶  /api/extract  LLM → JSON facts
Ranking: deterministic TS, explainable          /api/draft    LLM → email + claims
Store: localStorage (works offline)  ◀──sync──▶ /api/sync     Postgres (Neon)     workspaces, outreach, meetings
                                                /api/email-check  DNS MX/SPF/DMARC + patterns
                                                /api/send     SMTP, locked to your inbox
src/data/startups.json ◀───────────────────────────────────────────────────── curated DB, every fact has a source URL
```

- **Matching** has no LLM in the loop. Each overlap adds a fixed weight: same school 30, same ex-company 28, sector fit up to 22, skills ↔ company stack up to 12, interests up to 10, city 8, stage 6, hiring 4. Each one emits a human-readable reason, so a score can always be explained. See `src/lib/match.ts`.
- **Keeping emails true.** The model only gets numbered facts from both sides and must cite them per sentence. A second, deterministic pass (`src/lib/verify-claims.ts`) checks each sentence against those facts and flags anything unsupported before you send.
- **Founder emails.** Candidate addresses come from common patterns (`first@`, `first.last@`, …). The domain is checked live for MX, SPF and DMARC records, and each candidate gets a confidence score. SMTP mailbox probing is deliberately not run. The results for all 86 founders are in `src/data/email-checks.json`.
- **No accounts.** Each browser gets a random workspace token. The server stores only `sha256(token)`, and a private restore link opens the same workspace on another device. Rows merge last-write-wins on `updatedAt`, and deletes are tombstones.

## The database

46 Indian startups and 86 founders I would want to work at (`src/data/startups.json`). They cover consumer, commerce, fintech, SaaS, AI, dev-tools, data, edtech, health and spacetech, from bootstrapped to public, across Bengaluru, Mumbai, Delhi NCR, Chennai and Hyderabad. They were sourced by hand from company About/Team pages, Y Combinator company pages, Wikipedia and press. No site was scraped against its terms. Every founder fact carries its source URL. `scripts/verify-facts.ts` re-checks every school and past-company fact against those sources: **151/151 are confirmed** (`src/data/fact-checks.json`). Any fact that fails a later run is marked unverified in the UI.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `npm run build` | Develop / production build |
| `npm run test:sync` | Runs the sync SQL against an embedded Postgres (no account needed) |
| `npx tsx scripts/test-sync-client.ts <file> <A1\|B1\|A2>` | Two-device sync test against a running server |
| `npx tsx scripts/check-emails.ts` | Re-runs DNS checks for every founder domain |
| `npx tsx scripts/verify-facts.ts` | Re-verifies founder facts against their cited sources |

## Rules this project keeps

- **No paid APIs.** Open-weight models on a free tier, free Postgres, free hosting.
- **No keys in the repo.** `.env*` is git-ignored except the empty `.env.example`.
- **Never emails a real founder.** Sends go only to your own allow-listed inbox, and founder domains are blocked on the server.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Radix UI · Motion · dnd-kit · zod · unpdf · Neon Postgres (`@neondatabase/serverless`) · PGlite for local/tests · Groq (gpt-oss-120b) · nodemailer · Vercel
