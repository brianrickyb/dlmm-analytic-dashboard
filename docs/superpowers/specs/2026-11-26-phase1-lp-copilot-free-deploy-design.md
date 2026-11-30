# Phase 1 — LP Copilot Refocus + Free Deployment

Date: 2026-11-26
Status: Approved by owner 2026-11-30 ("lanjut deploy"). Section 1 already shipped via the Binwise rebrand (PR #2/#3); this branch covers sections 2-7.

## Intent / why

Binwise's (formerly Meridian) end goal is a **portfolio piece for full-stack Web3 developer jobs**. Hiring reviewers open the
live link first and the code second, so Phase 1 makes two changes:

1. **Identity:** Binwise becomes an **LP copilot for Meteora DLMM** ("where should my range be, and is it
   still working?"). The DeFi LP workflow goes up front, and the macro/FX side-projects move to a Labs section.
2. **Live and free:** deploy every service on free tiers (Vercel, Supabase, Hugging Face) plus GitHub
   Actions for scheduled jobs, and close the open pre-launch security checklist.

Phases 2–4 (mainnet read-only positions + out-of-range alerts, the volatility/range model for bin width,
Solana Pay USDC Pro tier) each get their own design after this one ships.

## Goals

- A public URL where a visitor lands on the LP workflow (Pools → Pool Detail with the IL/net-yield calculator
  → My Positions) and understands within 5 seconds what the product is.
- Labs (News, Screener, Forex & Gold) is still reachable but clearly secondary.
- Backend, frontend and ML all run for **$0/month**.
- The daily TVL snapshot starts collecting data on day one of deployment.
- The README reads as a portfolio case study: live link, what it is, architecture, engineering highlights.

## Non-goals

- No new features beyond navigation and positioning (Phases 2–4 cover those).
- No mainnet transactions (adding liquidity stays devnet, as today).
- No custom domain (a `*.vercel.app` URL is fine; one can be added later).
- No deleting Labs code or its tests.

## Anti-goals (failure even if it "works")

- A live demo where a section looks broken to a casual visitor (blank panels, unexplained errors).
- Any secret committed to the repo, or the ML service open to the world without its API key.
- Breaking the existing local `npm run dev` workflow, or any existing tests.

## Constraints

- Free tiers only: Vercel Hobby, Supabase Free, Hugging Face Spaces (free CPU), GitHub Actions (public
  repo = free minutes).
- Free-tier behaviors to design around:
  - **Vercel functions are serverless.** In-memory caches and the in-memory rate limiter apply per
    instance, not globally. That's acceptable for a portfolio demo and documented as a known limitation.
  - **HF free Spaces sleep after ~48h without traffic**, then cold-start (FinBERT load ~1 min). The
    backend already degrades per section when ML is unavailable.
  - **Supabase Free pauses a project after ~1 week of inactivity.** The daily snapshot write keeps it active.
  - Exact tier limits change over time; confirm against each platform's current docs while implementing.
  - **Vercel Hobby is for non-commercial use.** That's fine for a portfolio demo. It means Phase 4's
    Solana Pay "Pro tier" should run on devnet USDC as a demo, not take real payments, unless hosting is
    upgraded.
- Existing stack stays: Fastify 5 / Node 22 backend, React 19 + Vite frontend, FastAPI ML service.

## Approaches considered

| Option | Trade-off | Outcome |
|---|---|---|
| A. Vercel (frontend) + Railway (backend + cron, ~$5/mo) + HF Space (ML) | Always-warm backend, but costs money | Rejected: user wants $0 |
| B. Same as A without deploying ML | Cheapest, but the demo shows "sentiment unavailable" | Rejected: looks broken |
| C. One VPS with Docker Compose | Shows ops skills, but costs money and needs ongoing server upkeep | Rejected |
| **D. Vercel (frontend + backend as a serverless function) + Supabase + HF Space (ML) + GitHub Actions (cron)** | $0. Serverless caveats above | **Chosen by user** ("I want it all free") |

## Design

### 1. Product refocus (frontend)

**Navigation** ([Layout.tsx](../../../frontend/src/components/Layout.tsx) `NAV_LINKS`) is regrouped into
labelled sections:

```
LP COPILOT          Pools · My Positions
LEARN               FAQ
LABS (experimental) News · Screener · Forex & Gold
```

- Routes and URLs stay unchanged (no broken links). Only grouping, order and labels change.
- The Labs group shows a small "Experimental" tag. Labs pages get a one-line banner saying they're
  experimental side-research and not part of the core LP tool.
- **Pool List page** gets a compact hero line above the table: product name, a one-sentence value prop
  ("Pick a DLMM range, see your IL vs fees, track whether it's still earning"), and a link to My Positions.
  Builder's call on exact copy and styling within the existing dark-terminal design system.
- Page `<title>` / meta description updated to the LP-copilot positioning.

### 2. Backend on Vercel

- Split [server.ts](../../../backend/src/server.ts): keep `buildServer()` in a module with no side effects
  (e.g. `src/app.ts`). The local entry (`src/server.ts`) imports it and calls `listen` as today, so
  `npm run dev` / `npm start` are unchanged.
- Add a Vercel function entry (e.g. `backend/api/index.ts`) that builds the Fastify app once per instance,
  awaits `app.ready()`, and forwards Node `req`/`res` to `app.server` (the documented Fastify-on-Vercel
  pattern). Add `backend/vercel.json` rewriting all paths to that function.
- **Static data file:** `marketHistory.ts` reads `src/data/xau-daily-history.csv` via a path relative to
  `__dirname`. The deployment must bundle that file (Vercel `includeFiles` or an equivalent), and the
  path must resolve correctly in the bundled function. Verify with a deployed request to
  `/api/markets/xau/signal` that returns history.
- **Function duration:** set `maxDuration` high enough for the slowest route (markets signal and
  DLMM SDK calls), within Hobby limits.
- **Separate Vercel projects** for `frontend/` and `backend/` (each with its own Root Directory).
  Builder's call: this is the standard monorepo setup and keeps the two independently deployable.
  Because the two run on different origins, `CORS_ALLOWED_ORIGINS` is set to the frontend URL.
- **CSP:** the helmet CSP currently allows `'unsafe-eval'` "for the Vite dev inject". The API serves JSON,
  so tighten what's safe on the API side. The frontend's real CSP is set as Vercel response headers in
  `frontend/vercel.json`, allowing exactly what the app loads (Supabase, the API origin, Solana RPC,
  TradingView, Google Fonts). Verify that no console CSP violations appear on any page.
- **SPA routing:** `frontend/vercel.json` rewrites unknown paths to `index.html` so deep links like
  `/pools/:id` work on refresh.

### 3. ML service on Hugging Face Spaces

- Docker Space built from `ml-service/` (Dockerfile added: Python 3.12 slim, `uv sync --frozen`, uvicorn on
  port 7860 as HF expects). FinBERT is downloaded at build or first start and cached in the image if size
  allows.
- `ML_SERVICE_API_KEY` is set as a Space secret and the same value as a Vercel backend env var. The Space
  itself is public (required for free), but the API rejects calls without the key. `/health` stays open.
- Deploying to the Space: builder's call between pushing the `ml-service/` subtree to the Space's git
  repo or using a GitHub Action that syncs it. Prefer the Action so it's automated and visible.

### 4. Scheduled jobs on GitHub Actions

New workflow(s) under `.github/workflows/`:

| Job | Schedule | Runs |
|---|---|---|
| TVL snapshot | daily (UTC) | `npm ci && npm run snapshot:tvl` in `backend/` with Supabase secrets |
| HF keep-warm | every ~12h | `curl` the Space `/health` |
| XAU history refresh | weekly | `uv run python -m training.refresh_backend_csv` with Kaggle secrets. If the CSV changed, commit it to `master`, which redeploys the backend on Vercel |

- Every job also has `workflow_dispatch` so it can be run by hand.
- The jobs fail loudly (non-zero exit) on errors, so GitHub sends a failure email.
- Secrets live only in GitHub Actions secrets, Vercel env vars and HF Space secrets.

### 5. Pre-launch security checklist (from memory, still open)

- Rotate `SUPABASE_SECRET_KEY` before it goes into any hosted env. **User action** in the Supabase
  dashboard. The builder gives exact steps. (Checked 2026-11-26: a scan of all git history found no Supabase
  key and no tracked `.env`. The repo is public, so rotating is hygiene, not incident response.)
- Re-enable Supabase "Confirm email". **User action**. Also set the Supabase Auth Site URL / redirect URLs
  to the Vercel frontend URL so confirmation links work.
- Set `ML_SERVICE_API_KEY` (section 3).
- Set `CORS_ALLOWED_ORIGINS` (section 2).
- Apply `db/schema.sql` if the tables aren't already in the Supabase project (verify first).

### 6. Solana RPC

- Adding liquidity and positions still use devnet (`SOLANA_RPC_URL` = public devnet endpoint, as today).
- Phase 2 needs a free mainnet RPC (e.g. a free-tier provider key). Not needed for Phase 1.

### 7. README as portfolio case study

Rewrite the top of `README.md`:

- Live demo link
- One-paragraph pitch (LP copilot)
- Screenshots or a GIF
- Architecture diagram (frontend / backend function / Supabase / HF Space / GitHub Actions / Meteora +
  Solana RPC)
- An "Engineering highlights" list with links to the code: client-side signing, slippage unit catch,
  section-level graceful degradation, honest ML baseline reporting, rate limiting/RLS
- Known free-tier limitations

The existing technical sections stay below, updated for the new deploy.

## Verification (definition of done)

- All existing checks pass: backend `tsc --noEmit` + vitest, frontend lint + build + vitest, ML compileall.
- New/updated tests: nav grouping renders the three sections with the right links; the backend Vercel
  entry builds the app without calling `listen`.
- Deployed checks, done against the live URLs and reported with actual responses:
  - Frontend loads, deep-link refresh works, no CSP violations in the console.
  - `/health` returns ok. `/api/pools` returns data. The markets signal returns history (proves the CSV is
    bundled) and sentiment (proves ML connectivity with the key).
  - ML Space rejects a request without `X-API-Key`.
  - CORS: a request from a non-allowlisted origin isn't granted access.
  - The TVL snapshot workflow run succeeds by manual dispatch, and rows appear in `pool_tvl_daily`.
  - Signup sends a confirmation email whose link points to the deployed frontend.
- Local `npm run dev` still starts all three services.

## Left to the builder

- Exact hero copy, Labs banner wording and styling (within the existing design system).
- Exact Vercel/HF config syntax per current platform docs.
- Whether FinBERT is baked into the image or downloaded on first start (pick based on Space build limits).
- Implementation work happens on a feature branch (`feat/phase1-lp-copilot-deploy`), merged to `master`
  after verification.

## Things only the user can do (builder prepares exact steps)

- Create or link accounts: Vercel (connect the GitHub repo), Hugging Face (create the Space + access token),
  Supabase (rotate the key, confirm email, set redirect URLs), Kaggle API token.
- Paste secrets into the Vercel / HF / GitHub settings UIs.
