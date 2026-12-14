# Manasika

Manasika is a student wellness web app: mood check-ins, reflection, guided calm practices, student-life tools, Creative Space (AI art, lyrics and stories), an AI Companion with safety boundaries, and a playful Cosmic Corner. It is a React + Vite frontend with a small Node.js API.

- **Live site:** <https://manasika-wellness.onrender.com>
- **Live API:** <https://manasika-media-api.onrender.com/healthz>

[![Scan to open Manasika](docs/Manasika-Website-QR.png)](https://manasika-wellness.onrender.com)

> Manasika offers educational wellness support. It is not medical care, diagnosis or crisis service.

---

## Contents

- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Run locally](#run-locally)
- [Configuration](#configuration)
- [Accounts (Firebase)](#accounts-firebase)
- [Deploy to Render (recommended)](#deploy-to-render-recommended)
- [Deploy with Docker](#deploy-with-docker)
- [Deploy the frontend to another static host](#deploy-the-frontend-to-another-static-host)
- [CI and release flow](#ci-and-release-flow)
- [Verify a deployment](#verify-a-deployment)
- [Troubleshooting](#troubleshooting)
- [AI safety and guardrails](#ai-safety-and-guardrails)
- [Languages](#languages)
- [Data, storage and privacy](#data-storage-and-privacy)
- [Optional extras](#optional-extras)

---

## Architecture

```
            Browser
               │
   ┌───────────┴─────────────┐
   │                         │  fetch(VITE_CREATIVE_MEDIA_API_URL + /api/...)
   ▼                         ▼
Static site              API service (Node 22, server.mjs)
(dist/ from Vite)        ├─ SQLite: sessions, media, uploads, dataset memory
manasika-wellness        ├─ Cloudflare Workers AI → images (My Art)
                         ├─ Groq → lyrics, stories, Companion replies
                         └─ /healthz
                         manasika-media-api
```

- **Frontend**: a static single-page app. Most features (profile, check-ins, reflections, growth, community drafts) store data in the visitor's browser only.
- **API**: one Node process with no npm runtime dependencies (it uses the built-in `node:sqlite`, `node:http` and `fetch`). It handles anonymous browser sessions, Creative Space generation and storage, and AI Companion retrieval. At startup it syncs the bundled datasets into SQLite.
- **Secrets** (Cloudflare and Groq keys) live only on the API. The browser never sees them.
- **The app works without the API.** Creative generation and server-side Companion memory switch off, and the Companion falls back to the dataset in the browser.

## Repository layout

```
.
├── src/
│   ├── App.tsx                 App root: top-level state and page switch
│   ├── pages/                  One component per section (creative/, cosmic/ sub-folders)
│   ├── components/             Shared UI (Button, Icon, AppShell, Settings, ...)
│   ├── data/                   Static content (navigation, moods, zodiac tables)
│   ├── lib/                    Hooks and date helpers
│   ├── services/               Dataset loaders and the API client
│   └── types.ts
├── shared/                     Code used by both browser and API: Companion safety rules,
│                               Creative dataset mapping
├── server.mjs                  API entry point
├── server/                     API modules: config, database, datasetSync, companion,
│                               guardrails, rateLimit, creative, housekeeping, http, routes
├── public/data/                Datasets served to the browser (and read by the API)
├── literature-data/            Public-domain literature for the Companion
├── training/                   Optional LoRA pipeline + Companion training dataset
├── scripts/                    Deployment check, data prebuild, dataset build scripts
├── tests/                      Safety, guardrail, API and UI (Playwright) tests
├── Dockerfile                  Image for the API (also serves the built UI)
├── render.yaml                 Render Blueprint: static site + API service
├── .env.example                Every supported environment variable
├── .github/workflows/          CI: lint, typecheck, build, tests, UI tests
├── docs/                       Hardware manual, Cosmic data notes, demo recording, prototypes
├── datasets/                   Supplied datasets not yet wired into the app
└── archive/                    Historical project snapshots (not used by the build)
```

All commands below run from the repository root.

## Run locally

**Requirements:** Node.js 22.14 or newer (pinned in `.node-version`; the API needs `node:sqlite`) and npm 10 or newer.

### Frontend only

```bash
npm ci
npm run dev -- --host 0.0.0.0 --port 4173
```

Open <http://localhost:4173>. Without an API the app still works; Creative Space generation shows as unavailable.

### Frontend + API

Terminal 1, the API on port 4174:

```bash
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
# Optional: fill in CLOUDFLARE_* and GROQ_API_KEY to turn on generation
npm run server
```

Terminal 2, the UI on port 4173 (Vite proxies `/api` and `/healthz` to the API):

```bash
npm run dev -- --host 0.0.0.0 --port 4173
```

The first API start takes a few seconds while it loads the datasets into `data/creative.sqlite`.

### Production-style run (one process)

```bash
npm run build
npm start                    # serves dist/ and the API on http://127.0.0.1:4174
```

### npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the built `dist/` |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Lint with oxlint |
| `npm test` | Safety, guardrail and API tests (starts the API against a temporary data folder and a fake LLM) |
| `npm run test:ui` | Browser click-through of every section (Playwright; run `npx playwright install chromium` once) |
| `npm run server` / `npm start` | Start the API (and serve `dist/` if present) |
| `npm run check:server` | Syntax-check `server.mjs` and every `server/*.mjs` |
| `npm run verify:deployment` | Check a live deployment (see [below](#verify-a-deployment)) |
| `npm run format` | Format with oxfmt |

**Changing dependencies:** update both lockfiles: `npm install <pkg>` and then `pnpm install --lockfile-only`. Render installs with pnpm when `pnpm-lock.yaml` exists, and CI fails if either lockfile is out of date.

## Configuration

All API settings are environment variables. Locally they are read from `.env` in the repository root; on Render, set them on the service. `.env.example` lists all of them.

### Frontend (build time)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_CREATIVE_MEDIA_API_URL` | *(empty: same origin)* | Public URL of the API. Baked in at **build** time, so rebuild after changing it. |
| `MANASIKA_API_PROXY` | `http://127.0.0.1:4174` | Dev server only: where `/api` is proxied. |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | *(empty: accounts off)* | Firebase web config. See [Accounts (Firebase)](#accounts-firebase). |
| `VITE_FIREBASE_STORAGE_BUCKET` | *(empty: temporary archive)* | Optional, Blaze plan: keeps signed-in people's creative library permanently in Firebase Storage. |

### API (runtime)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | For the shared community | — | Service-account JSON (one line). The API uses it to publish moderated community posts to Firestore. Without it, Community is a private journal in the browser. |
| `COMMUNITY_POSTS_PER_HOUR` / `COMMUNITY_REPORTS_TO_HIDE` | No | `5` / `3` | Posting limit per account, and how many reports hide a post. Also `COMMUNITY_POSTS_PER_IP_PER_HOUR` (20) and `COMMUNITY_REPORTS_PER_HOUR` (20). |
| `FIREBASE_PROJECT_ID` | For accounts | — | Lets the API verify Firebase sign-ins, so a signed-in person's creative archive and limits follow their account. No service-account key is needed. |
| `MEDIA_SESSION_SECRET` | **Yes in production** | random per start (dev only) | Signs anonymous session tokens. The server refuses to start when `NODE_ENV=production` and this is unset. Use a long random value. |
| `CREATIVE_MEDIA_ALLOWED_ORIGINS` | Yes when hosted | localhost ports 4173 and 8443 | Comma-separated frontend origins allowed through CORS, e.g. `https://manasika-wellness.onrender.com`. |
| `CLOUDFLARE_ACCOUNT_ID` | For My Art | — | Cloudflare account for Workers AI. |
| `CLOUDFLARE_API_TOKEN` | For My Art | — | Token with Workers AI permission. |
| `CLOUDFLARE_IMAGE_MODEL` | No | `@cf/black-forest-labs/flux-1-schnell` | Image model. |
| `GROQ_API_KEY` | For My Music / My Stories | — | Groq key for lyrics and stories (and the Companion if the key below is unset). |
| `GROQ_TEXT_MODEL` | No | `openai/gpt-oss-20b` | Text model for lyrics and stories. |
| `COMPANION_GROQ_API_KEY` | No | falls back to `GROQ_API_KEY` | Separate key for AI Companion. |
| `COMPANION_GROQ_MODEL` | No | `openai/gpt-oss-20b` | Companion model. |
| `COMPANION_MODEL_API_URL` | No | — | Optional self-hosted LoRA companion service (see `training/README.md`), used when no Companion Groq key is set. |
| `PORT` / `HOST` | No | `4174` / `0.0.0.0` in production, `127.0.0.1` otherwise | Listen address. |
| `MANASIKA_MEDIA_DATA_DIR` | No | `./data` | Where SQLite files, generated images and uploads are written. **Mount persistent storage here.** |
| `MANASIKA_MEDIA_DB_PATH` | No | `<data dir>/creative.sqlite` | Main database path. |
| `MANASIKA_TRAINING_DB_PATH` | No | `<data dir>/creative-training.sqlite` | Opt-in creative example store. |
| `MANASIKA_DIST_DIR` | No | `./dist` | Built frontend to serve and to read datasets from. |
| `MEDIA_RETENTION_DAYS` | No | `30` (1–90) | Generated media expiry. |
| `MEDIA_GENERATIONS_PER_HOUR` | No | `3` (1–10) | Per-session image generation limit. |
| `MEDIA_GLOBAL_GENERATIONS_PER_HOUR` | No | `20` (1–100) | Image generation limit across all users. |
| `MODERATION_MODEL` | No | `openai/gpt-oss-safeguard-20b` | Groq safety model (policy-following `gpt-oss-safeguard`, or a Llama Guard model) that moderates Companion and Creative inputs/outputs, or `off`. If unavailable, the rule-based guardrails still apply. |
| `TRUST_PROXY` | On Render | `false` | Use `X-Forwarded-For` for per-IP limits. Set `true` behind a reverse proxy (the Blueprint does). |
| `GROQ_API_BASE_URL` | No | `https://api.groq.com/openai/v1` | OpenAI-compatible endpoint (used by tests with a fake server). |
| `COMPANION_MODEL_API_TOKEN` | If the LoRA service is reachable remotely | — | Shared secret for the optional LoRA service. |
| Rate limits | No | see `.env.example` | `COMPANION_MESSAGES_PER_HOUR` (60), `TEXT_GENERATIONS_PER_HOUR` (10), `SESSIONS_PER_IP_PER_HOUR` (20), plus per-IP and global variants. Crisis replies are never rate-limited. |
| Storage quotas | No | 100 MB per session, 2 GB total | `STORAGE_QUOTA_MB_PER_SESSION`, `STORAGE_QUOTA_MB_TOTAL`, `TRAINING_ARTWORK_PER_SESSION` (20). |
| `SESSION_TTL_DAYS` | No | `90` | Anonymous session lifetime; each visit renews it. |
| `EMPTY_ACCOUNT_RETENTION_DAYS` | No | `7` | Anonymous accounts that never saved anything are removed after this. |

Provider references: [Cloudflare Workers AI REST API](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) (the free tier includes a daily allowance) and [Groq OpenAI-compatible API](https://console.groq.com/docs/openai).

## Accounts (Firebase)

Accounts are optional. Without a Firebase config the app runs in guest mode: everything stays in the browser, and the sign-in page says accounts aren't switched on yet. To switch them on:

1. **Create a project** at [console.firebase.google.com](https://console.firebase.google.com) (the free Spark plan is enough).
2. **Authentication → Sign-in method:** enable **Email/Password** and **Google**.
3. **Authentication → Settings → Authorized domains:** add your site's domain, e.g. `manasika-wellness.onrender.com`.
4. **Firestore Database → Create database** (production mode, a region near your users, e.g. `asia-south1`).
5. **Firestore rules:** paste the contents of [`firestore.rules`](firestore.rules) and publish, or run `npx firebase-tools deploy --only firestore:rules --project <project-id>`.
6. **Project settings → Your apps → Add app → Web.** Copy `apiKey`, `authDomain`, `projectId` and `appId`.
7. **On Render:**
   - static site (`manasika-wellness`): set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, then redeploy (they are baked in at build time);
   - API (`manasika-media-api`): set `FIREBASE_PROJECT_ID` to the same project ID.

**What accounts do:**
- Personal data (profile, check-ins, reflections, goals, tasks, reading progress, Cosmic settings, preferences) syncs live to Firestore under `users/{uid}/state/{key}`, across tabs and devices. Firestore's offline cache queues changes made without a connection. Conflicts resolve last-write-wins per item type.
- On the first sign-in on a device that already has guest data, Manasika asks whether to bring it into the account: check-ins merge by day, other records by id, and the profile prefers the account's values. Declining keeps a copy on the device. The merge rules live in `shared/syncMerge.js`.
- Signing out removes the account's data from the browser; it stays in the account.
- The creative archive (generated art, uploads) follows the account through the API.

**Shared community (optional).** Step 8: in Firebase **Project settings → Service accounts → Generate new private key**, then paste the JSON as one line into `FIREBASE_SERVICE_ACCOUNT` on the API, and deploy the indexes (`npx firebase-tools deploy --only firestore --project <project-id>` deploys both the rules and `firestore.indexes.json`). Without the key, Community stays a private journal in the browser.
- Anyone can read published posts. Posting needs an account and goes through the API: crisis wording gets support resources instead of being published; contact details, usernames and links are refused; the moderation model checks the rest; rate limits apply per account and per IP.
- Posts show only a display name. The author's uid lives in an admin-only collection, so the public post carries no account id.
- Reports are recorded once per person, and a post is hidden after three. Authors can delete their posts, and deleting an account deletes them too.
- Treat the service-account key like a password: keep it only in Render's secret environment.

**Permanent creative library (optional, Blaze plan).** Render's free plan wipes the API's disk on every deploy, so uploads and generated art are temporary there. To keep signed-in people's files permanently:
1. Upgrade the Firebase project to **Blaze** (pay-as-you-go, with a no-cost usage tier) and open **Storage → Get started**.
2. Publish [`storage.rules`](storage.rules) (or `npx firebase-tools deploy --only storage --project <project-id>`): each person can read and write only `users/{uid}/library/…`, up to 25 MB per file, with the same file types as the API.
3. Set `VITE_FIREBASE_STORAGE_BUCKET` (e.g. `<project-id>.firebasestorage.app`) on the static site and redeploy.

Signed-in people's library then lives in Firebase Storage, and new artwork gets a permanent copy there. Guests keep the temporary archive. Deleting an account deletes its files.

The web config is public by design. What protects data is `firestore.rules` (each person can read and write only `users/{uid}`) and the API's check of every Firebase ID token. The Content-Security-Policy in `render.yaml` and `server/routes.mjs` already allows the Firebase endpoints.

**Local development and tests** use the Firebase emulators (Java 11+): `npx firebase-tools@14 emulators:start --only auth,firestore,storage --project demo-manasika`. Playwright starts them automatically and points the app at them with `window.__MANASIKA_FIREBASE__` (see `tests/fixtures/firebase.mjs`).

## Deploy to Render (recommended)

`render.yaml` is a Render Blueprint that defines both services:

| Service | Type | Root | Build / run |
| --- | --- | --- | --- |
| `manasika-wellness` | Static site | repository root | `npm ci && npm run build` → publishes `dist/` |
| `manasika-media-api` | Docker web service (free plan) | repository root | `Dockerfile`, health check `/healthz` |

### First-time setup

1. **Create the Blueprint.** Click the button below, or in the Render dashboard choose **New → Blueprint** and select your fork of this repository.

   [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ShibangiRoy/Manasika)

   This creates the services in **your** Render workspace. It does not touch the shared public site.

2. **Enter the secrets when prompted.** Render generates `MEDIA_SESSION_SECRET` for you. It asks for these, all optional, and each one turns on a feature:
   - `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` for My Art
   - `GROQ_API_KEY` for My Music, My Stories and AI Companion
   - `COMPANION_GROQ_API_KEY` for a separate Companion key

3. **If your service names differ from the defaults**, your URLs will differ too. Update both of these and redeploy:
   - on `manasika-wellness`: `VITE_CREATIVE_MEDIA_API_URL` = your API URL (then trigger a rebuild, because it is a build-time variable)
   - on `manasika-media-api`: `CREATIVE_MEDIA_ALLOWED_ORIGINS` = your static-site URL

4. **Check it** with [`npm run verify:deployment`](#verify-a-deployment).

### Ongoing deploys

- Both services track `main`. A push or merge to `main` triggers a deploy automatically.
- Changes to `render.yaml` on `main` are applied by Blueprint sync.
- Secrets added or changed in the dashboard apply on the next deploy, or immediately with **Manual Deploy**.

### Render free plan: things to know

- **Sleep:** the free API sleeps after inactivity and takes about a minute to wake. The frontend pings `/healthz` on page load and retries while it wakes. This does not create sessions or use AI quota.
- **Ephemeral storage:** with no disk attached, the SQLite databases, generated images and uploads are erased on sleep, restart or redeploy. The bundled datasets are reloaded on every start, so the Companion and prompts keep working. User-created content does not survive.
- **To make storage durable,** move the API to a paid instance, attach a [persistent disk](https://render.com/docs/disks) mounted at `/app/data` (the value of `MANASIKA_MEDIA_DATA_DIR`), and add this to the service in `render.yaml`:

  ```yaml
  plan: starter
  disk:
    name: manasika-data
    mountPath: /app/data
    sizeGB: 1
  ```

## Deploy with Docker

The `Dockerfile` builds the frontend and runs the API, which also serves the built UI. One container is a complete deployment.

```bash
docker build -t manasika .
docker run -d --name manasika -p 4174:4174 \
  -e MEDIA_SESSION_SECRET="$(openssl rand -base64 48)" \
  -e CREATIVE_MEDIA_ALLOWED_ORIGINS="http://localhost:4174" \
  -e GROQ_API_KEY=... \
  -e CLOUDFLARE_ACCOUNT_ID=... -e CLOUDFLARE_API_TOKEN=... \
  -v manasika-data:/app/data \
  manasika
```

Open <http://localhost:4174>. Notes:

- The image sets `NODE_ENV=production`, so `MEDIA_SESSION_SECRET` is required and must stay **the same across restarts**, or existing browser sessions stop working.
- Keep the `-v ...:/app/data` volume to persist databases, images and uploads.
- Behind a reverse proxy or on a custom domain, set `CREATIVE_MEDIA_ALLOWED_ORIGINS` to the public origin, e.g. `https://manasika.example.org`.
- The image contains the built UI, `server.mjs`, `server/`, `shared/`, `literature-data/`, `training/datasets/` and a prebuilt SQLite database (made at build time by `scripts/prepare-data.mjs`), so containers start in under a second. The LoRA weights are not included.

This works on any container host (Fly.io, Railway, Google Cloud Run, a VPS). Cloud Run and similar hosts set `PORT` for you, and the server reads it.

## Deploy the frontend to another static host

The frontend is a plain static build and runs on Netlify, Vercel, Cloudflare Pages, GitHub Pages and similar hosts.

| Setting | Value |
| --- | --- |
| Base / root directory | repository root (leave empty) |
| Build command | `npm ci && npm run build` |
| Output directory | `dist` |
| Node version | `22.14.0` or newer |
| Env var | `VITE_CREATIVE_MEDIA_API_URL=https://<your-api-host>` |

Then add the static site's origin to `CREATIVE_MEDIA_ALLOWED_ORIGINS` on the API. The app has no client-side routes, so you don't need SPA rewrites. Leave `VITE_CREATIVE_MEDIA_API_URL` empty only if the API is served from the same origin (as in the Docker setup).

## CI and release flow

`.github/workflows/validate.yml` runs on every push and pull request to `main`:

1. `npm ci`
2. `npm run lint` and `npm run typecheck`
3. `npm run check:server`
4. `npm run build`
5. `npm test`: crisis and guardrail rules, API integration, and end-to-end guardrails against a fake LLM
6. `npm run test:ui`: Playwright click-through of all sections, failing on runtime errors

Suggested flow: work on a branch, open a PR, wait for CI to pass, then merge to `main`. Render deploys `main` automatically.

## Verify a deployment

```bash
npm run verify:deployment
# Another deployment:
MANASIKA_SITE_URL=https://your-site.onrender.com \
MANASIKA_API_URL=https://your-api.onrender.com \
npm run verify:deployment
```

It checks that the site loads, that the deployed bundle contains the creative controls, that the API `/healthz` and session endpoints answer, and whether the Cloudflare and Groq settings are present. It does **not** generate content, so it uses no provider quota. Allow up to 90 seconds when the free API is waking up.

Quick manual check:

```bash
curl https://manasika-media-api.onrender.com/healthz    # → ok
```

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| API fails to start with `MEDIA_SESSION_SECRET must be configured for production` | Set `MEDIA_SESSION_SECRET` (Render generates one through the Blueprint; with Docker, pass `-e`). |
| Browser shows *"This app origin is not allowed"* or CORS errors | Add the exact frontend origin (scheme + host, no trailing slash) to `CREATIVE_MEDIA_ALLOWED_ORIGINS`. |
| Creative Space says generation is unavailable | The provider keys are missing on the API, or the frontend was built with the wrong `VITE_CREATIVE_MEDIA_API_URL`. `npm run verify:deployment` reports which keys the API sees. |
| First action after a while is slow | Render free API cold start. Wait about a minute. |
| Saved creations disappeared | Ephemeral storage on the free plan. Attach a disk (see above). |
| `node:sqlite` not found | Node is older than 22. Upgrade to 22.14 or newer. |
| `ExperimentalWarning: SQLite is an experimental feature` in logs | Expected on Node 22. Harmless. |
| Users see "You’ve sent a lot of messages this hour" (HTTP 429) | A rate limit was reached. Raise the relevant `*_PER_HOUR` setting if real usage needs it. |
| Fonts, images or API calls blocked in the browser console (`Content-Security-Policy`) | A new external origin needs adding to the CSP in **both** `render.yaml` (static site) and `server/routes.mjs`. If you renamed the API service, update its URL in `render.yaml`. |
| Log says `Content moderation disabled: model ... unavailable` | Groq retired or renamed the safety model. Set `MODERATION_MODEL` to a current one (see Groq's [content moderation docs](https://console.groq.com/docs/content-moderation)), or `off`. Rule-based guardrails keep working. |

## AI safety and guardrails

Manasika is used by students who may be struggling, so every AI reply passes through layered checks. The rules live in `shared/companionSafety.js` (used by both the API and the browser fallback) and `server/guardrails.mjs`.

**AI Companion pipeline** (`server/routes.mjs` → `companionReply`):

1. **Crisis and medical checks first.** Messages about suicide, self-harm or harming others (in English, Hindi or Hinglish) get a fixed reply with verified crisis lines (Tele-MANAS 14416, 988, local emergency numbers, findahelpline.com). Requests for a diagnosis or medication advice get a fixed boundary reply. These replies never go to a model and are never rate-limited.
2. **Rate limits** per session, per IP and globally.
3. **Input moderation** (`openai/gpt-oss-safeguard-20b` on Groq with a Manasika-specific policy; optional). It catches self-harm wording the rules missed (and answers with the crisis reply) and refuses requests unrelated to wellbeing that are unsafe.
4. **Retrieval** from curated topics, filtered support examples and public-domain literature. Off-topic or unsafe dataset replies are skipped. Messages that look like prompt injection are answered without retrieved memory.
5. **Generation** with a grounded system prompt: no invented facts, quotes, numbers or links; no diagnoses or medication advice. Uses a low temperature.
6. **Output guardrails.**
   - **Rejected outright:** quotes not found in the retrieved source (hallucinations), diagnoses, medication advice, and leaked instructions.
   - **Removed from the reply:** links outside an allowlist and phone numbers that aren't verified crisis lines.
   - **Trimmed:** replies cut off by the token limit end on their last complete sentence.
   - **Moderated:** the cleaned reply goes through output moderation.

   A rejected reply falls back to the vetted dataset answer.
7. **Concerning messages** ("hopeless", "I'm a burden") always end with where to find support.

**Creative Space:**
- Prompts are checked against a local blocklist and moderation before they reach a provider. Generated lyrics and stories are moderated again and have links and numbers stripped.
- Opt-in community examples are treated as untrusted data: they're kept out of the system prompt and filtered for instruction-like text.

**What this doesn't do:** the rules and moderation reduce risk but can't guarantee safe output. Manasika is not a crisis service, and the UI says so. Add every new missed phrasing to `tests/companionSafety.test.mjs`.

## Languages

The interface is available in English and Hindi (Settings → Language, or the toggle on the landing page). The choice is stored with the other preferences and sets `<html lang>`.

- `src/lib/i18n.ts`: `useT()` / `translate()`. Strings are keyed by their English text, so anything untranslated falls back to English.
- `src/data/i18n/hi.ts`: Hindi strings. Placeholders such as `{name}` must appear in both versions.
- `tests/i18n.test.mjs` fails if a string wrapped in `t()` has no Hindi entry.

Translated today: navigation, landing page, onboarding, My Space, mood check-in, Settings, the AI Companion screen and Find Support. Articles and practices are English-only for now. To translate another page, wrap its strings in `t()` and add the Hindi entries.

## Data, storage and privacy

- **Browser only:** profile, mood check-ins, reflections, growth goals, activity and community drafts are kept in `localStorage`/IndexedDB on the visitor's device. They are not synced or shared. **Settings → Delete all local data** removes them.
- **Anonymous sessions:** the API issues a signed, browser-scoped token. There are no user accounts.
- **Server data:** generated images, uploads (25 MB max per file) and saved creative inputs are stored per anonymous session under the data directory. Generated media expires after `MEDIA_RETENTION_DAYS`.
- **Opt-in example sharing:** Creative Space can share saved prompts and outputs as inspiration for other users. It is off by default. Common emails, phone numbers and links are redacted, and turning it off deletes that session's contributions.
- **AI Companion:** see [AI safety and guardrails](#ai-safety-and-guardrails). Chat messages are not stored.
- **Cosmic Corner** is for entertainment and reflection only, not prediction or advice. The Vedic Jupiter reference material in `public/data/datasets/cosmic_corner/` is unreviewed source material and is not connected to the UI.
- **Date and time** come from the visitor's device clock and timezone. Location is not requested.

More detail on each dataset is in the READMEs inside `public/data/datasets/`, `literature-data/` and `training/`.

## Optional extras

- **LoRA companion model:** `training/` contains a pipeline to fine-tune SmolLM2-135M and serve it locally. A 19.6 MB pilot adapter is included. It is not production-ready. See [`training/README.md`](training/README.md) and connect it with `COMPANION_MODEL_API_URL`.
- **Private psychology textbook index:** a copyrighted textbook can be indexed for local, private use only. It is never shipped. See [`literature-data/README.md`](literature-data/README.md) and `scripts/import-private-psychology-pdf.py`.
- **Breath & Bloom hardware:** ESP32-C6 firmware, breadboard plan, BLE helper and manual for a grounding device are in [`docs/breath-bloom/`](docs/breath-bloom/Breath-and-Bloom-Manual.md). The web app does not include the BLE connection yet.
- **Figma Make:** `.figma/`, `AGENTS.md`, `CLAUDE.md` and `pnpm-lock.yaml` let the project be re-imported into Figma Make. Keep them, even though npm and `package-lock.json` are the canonical toolchain for builds and deploys.
