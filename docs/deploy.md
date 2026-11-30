# Deploying Binwise for free

Binwise runs on free tiers:

| Part | Host | Config in the repo |
|---|---|---|
| Web app | Vercel project `binwise` (root `frontend/`) | `frontend/vercel.json`: SPA routing, CSP, security headers |
| API | Vercel project `binwise-api` (root `backend/`) | `backend/vercel.json` and `backend/api/index.js` (Fastify in one serverless function) |
| ML service | **Not hosted for now.** Hugging Face Docker Space `binwise-ml` is ready but paused | `ml-service/Dockerfile`, synced by `.github/workflows/deploy-ml-space.yml` |
| Database and auth | Supabase Free | `db/schema.sql` (already applied) |
| Scheduled jobs | GitHub Actions | `snapshot-tvl.yml`, `keep-warm.yml`, `refresh-xau-history.yml` |

**Live:** web app at <https://binwise-six.vercel.app> and API at <https://binwise-api.vercel.app> (deployed 2026-11-30).
`binwise.vercel.app` belongs to someone else, so the web app got `binwise-six`. The web app's CSP (`connect-src` in
`frontend/vercel.json`) allows the API origin, and the API's `CORS_ALLOWED_ORIGINS` is the web app origin. If either
domain changes, update both. Never add a domain you don't own to `CORS_ALLOWED_ORIGINS`.

Do the steps in order. Paste secrets only into each host's settings UI, never into the repo or a chat.

## 1. Supabase

1. **Rotate the secret key.** Open Project Settings → API Keys, create a new secret key, and put it in
   your local `backend/.env` as `SUPABASE_SECRET_KEY`. Delete the old key only after
   the hosted environments use the new one (steps 3 and 5).
2. **Turn email confirmation on.** Open Authentication → Sign In / Providers → Email and enable
   **Confirm email**.
3. **Set the app's URLs.** Open Authentication → URL Configuration and set:
   - Site URL to `https://binwise-six.vercel.app`
   - a Redirect URL of `https://binwise-six.vercel.app/**`

> **Status (2026-11-30):** the Space `brianrickyb/binwise-ml` exists and the code is synced, but Hugging Face gives this
> account a CPU Basic quota of 0, so the Space stays *Paused*. Binwise is deployed **without ML** for now: the API
> leaves `ML_SERVICE_URL` unset, and only the Labs sections that need ML (the XAU direction model and the FinBERT
> sentiment tags) show "unavailable". The core LP features don't use ML. To turn ML on later, get CPU quota (for
> example with HF PRO), restart the Space, add `ML_SERVICE_API_KEY` to the Space and the API, and set `ML_SERVICE_URL`
> both on the API and as a GitHub variable. Steps 2 and 3 below can be skipped until then.

## 2. Generate the ML API key

Generate a random shared secret once, for example with
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
You will use the same value as `ML_SERVICE_API_KEY` in both the Space and the API.
Without the key, the Space refuses every `/predict/*` call.

## 3. Hugging Face Space

1. Go to huggingface.co → New Space and fill in:
   - name `binwise-ml`
   - SDK **Docker**, Blank template
   - hardware **CPU basic (free)**
   - visibility **Public** (required for the free tier; the API key protects the endpoints)
2. In Space → Settings → Variables and secrets, add a **secret** named `ML_SERVICE_API_KEY` with the key from step 2.
3. Under Settings → Access Tokens, create a **fine-grained** token with write access to that Space only.
4. In GitHub, open the repo → Settings → Secrets and variables → Actions and add:
   - the secret `HF_TOKEN`, set to that token
   - the variable `HF_SPACE`, set to `<your-hf-username>/binwise-ml`
   - the variable `ML_SERVICE_URL`, set to `https://<your-hf-username>-binwise-ml.hf.space`
5. Under Actions → **Deploy ML Space**, click Run workflow. The first build takes about 10 minutes.
   When it is done, `<ML_SERVICE_URL>/health` returns `{"status":"ok"}`.

## 4. Vercel: API

Go to New Project and import this GitHub repo, then:

1. Set the project name to `binwise-api` and the **Root Directory** to `backend`.
2. Leave the framework preset as Other; `vercel.json` sets the rest.
3. Add these Environment Variables (Production):

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | your project URL |
   | `SUPABASE_SECRET_KEY` | the new key from step 1 |
   | `SOLANA_RPC_URL` | `https://api.devnet.solana.com` |
   | `ML_SERVICE_URL`, `ML_SERVICE_API_KEY` | **leave unset while ML is not hosted**; later `https://<your-hf-username>-binwise-ml.hf.space` and the key from step 2 |
   | `CORS_ALLOWED_ORIGINS` | `https://binwise-six.vercel.app` |
   | `CRYPTOPANIC_API_KEY`, `FRED_API_KEY`, `ALPHA_VANTAGE_API_KEY` | same values as your local `.env` (optional; the matching sections say "not configured" without them) |

4. Deploy. `https://binwise-api.vercel.app/health` should return `{"status":"ok"}`.

## 5. Vercel: web app

Go to New Project and import the same repo again, then:

1. Set the project name to `binwise` and the **Root Directory** to `frontend`.
2. Add these Environment Variables:

   | Name | Value |
   |---|---|
   | `VITE_API_BASE_URL` | `https://binwise-api.vercel.app` |
   | `VITE_SUPABASE_URL` | your project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | the publishable (anon) key |
   | `VITE_SOLANA_RPC_URL` | `https://api.devnet.solana.com` |

3. Deploy.

## 6. Scheduled jobs (GitHub Actions)

1. Add these repo secrets:
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
2. Add the repo variable `SNAPSHOT_ENABLED` and set it to `true`.
3. Optional: add the secrets `KAGGLE_USERNAME` and `KAGGLE_KEY` to turn on the weekly XAU history refresh.
4. Under Actions → **TVL snapshot**, click Run workflow once. New rows appear in `pool_tvl_daily`.

The keep-warm job starts on its own once `ML_SERVICE_URL` is set.

## 7. Check it

- `/pools/<address>` loads on a hard refresh, and the console shows no CSP errors.
- `GET <api>/api/markets/xau/signal` returns `history`, which proves the CSV is bundled, and `sentiment`, which proves the ML key works.
- `curl -X POST <ML_SERVICE_URL>/predict/sentiment` without `X-API-Key` returns **401**.
- A request to the API with `Origin: https://example.com` gets no `access-control-allow-origin` header.
- Signing up sends a confirmation email whose link opens `https://binwise-six.vercel.app`.

## Free-tier limits

- **Serverless API:** in-memory caches and rate limits apply per function instance, not globally.
- **Sleeping Space:** a free Space sleeps after about 48h without traffic. The keep-warm job pings it every
  12h, and the API degrades section by section while the Space cold-starts.
- **Supabase pausing:** a free Supabase project pauses after about a week without activity. The daily snapshot keeps it active.
- **Bybit:** Bybit blocks US IP addresses, where Vercel functions run by default, so the Screener's
  long/short panel may show "unavailable" once deployed.
- **Devnet only:** transactions (add liquidity, claim, withdraw, rebalance) run on Solana devnet only.
