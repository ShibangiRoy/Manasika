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
- [Deploy to Render (recommended)](#deploy-to-render-recommended)
- [Deploy with Docker](#deploy-with-docker)
- [Deploy the frontend to another static host](#deploy-the-frontend-to-another-static-host)
- [CI and release flow](#ci-and-release-flow)
- [Verify a deployment](#verify-a-deployment)
- [Troubleshooting](#troubleshooting)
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
├── render.yaml                 Render Blueprint: static site + API service
├── .github/workflows/          CI: typecheck, server syntax check, production build
├── shivUIdes/manasika-ui/      ← the application (all commands run from here)
│   ├── src/
│   │   ├── App.tsx             App root: top-level state and page switch
│   │   ├── pages/              One component per section (creative/, cosmic/ sub-folders)
│   │   ├── components/         Shared UI (Button, Icon, AppShell, Settings, ...)
│   │   ├── data/               Static content (navigation, moods, zodiac tables)
│   │   ├── lib/                Hooks and date helpers
│   │   ├── services/           Dataset loaders and the API client
│   │   └── types.ts
│   ├── server.mjs              API entry point
│   ├── server/                 API modules: config, database, datasetSync, companion,
│   │                           creative, http, queries, routes
│   ├── public/data/            Datasets served to the browser (and read by the API)
│   ├── literature-data/        Public-domain literature for the Companion
│   ├── training/               Optional LoRA pipeline + Companion training dataset
│   ├── scripts/                Deployment check, server check, dataset build scripts
│   ├── Dockerfile              Image for the API (also serves the built UI)
│   └── .env.example            Every supported environment variable
├── docs/                       Breath & Bloom hardware manual, demo recording, prototypes
├── datasets/                   Supplied datasets not yet wired into the app
└── archive/                    Historical project snapshots (not used by the build)
```

## Run locally

**Requirements:** Node.js 22.14 or newer (pinned in `.node-version`; the API needs `node:sqlite`) and npm 10 or newer.

### Frontend only

```bash
cd shivUIdes/manasika-ui
npm ci
npm run dev -- --host 0.0.0.0 --port 4173
```

Open <http://localhost:4173>. Without an API the app still works; Creative Space generation shows as unavailable.

### Frontend + API

Terminal 1, the API on port 4174:

```bash
cd shivUIdes/manasika-ui
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
# Optional: fill in CLOUDFLARE_* and GROQ_API_KEY to turn on generation
npm run server
```

Terminal 2, the UI on port 4173 (Vite proxies `/api` and `/healthz` to the API):

```bash
cd shivUIdes/manasika-ui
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
| `npm run server` / `npm start` | Start the API (and serve `dist/` if present) |
| `npm run check:server` | Syntax-check `server.mjs` and every `server/*.mjs` |
| `npm run verify:deployment` | Check a live deployment (see [below](#verify-a-deployment)) |
| `npm run format` | Format with oxfmt |

## Configuration

All API settings are environment variables. Locally they are read from `shivUIdes/manasika-ui/.env`; on Render, set them on the service. `.env.example` lists all of them.

### Frontend (build time)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_CREATIVE_MEDIA_API_URL` | *(empty: same origin)* | Public URL of the API. Baked in at **build** time, so rebuild after changing it. |
| `MANASIKA_API_PROXY` | `http://127.0.0.1:4174` | Dev server only: where `/api` is proxied. |

### API (runtime)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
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

Provider references: [Cloudflare Workers AI REST API](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) (the free tier includes a daily allowance) and [Groq OpenAI-compatible API](https://console.groq.com/docs/openai).

## Deploy to Render (recommended)

`render.yaml` is a Render Blueprint that defines both services:

| Service | Type | Root | Build / run |
| --- | --- | --- | --- |
| `manasika-wellness` | Static site | `shivUIdes/manasika-ui` | `npm ci && npm run build` → publishes `dist/` |
| `manasika-media-api` | Docker web service (free plan) | `shivUIdes/manasika-ui` | `Dockerfile`, health check `/healthz` |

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
cd shivUIdes/manasika-ui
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
- The image contains the built UI, `server.mjs`, `server/`, `literature-data/` and `training/datasets/`. The LoRA weights are not included.

This works on any container host (Fly.io, Railway, Google Cloud Run, a VPS). Cloud Run and similar hosts set `PORT` for you, and the server reads it.

## Deploy the frontend to another static host

The frontend is a plain static build and runs on Netlify, Vercel, Cloudflare Pages, GitHub Pages and similar hosts.

| Setting | Value |
| --- | --- |
| Base / root directory | `shivUIdes/manasika-ui` |
| Build command | `npm ci && npm run build` |
| Output directory | `dist` |
| Node version | `22.14.0` or newer |
| Env var | `VITE_CREATIVE_MEDIA_API_URL=https://<your-api-host>` |

Then add the static site's origin to `CREATIVE_MEDIA_ALLOWED_ORIGINS` on the API. The app has no client-side routes, so you don't need SPA rewrites. Leave `VITE_CREATIVE_MEDIA_API_URL` empty only if the API is served from the same origin (as in the Docker setup).

## CI and release flow

`.github/workflows/validate.yml` runs on every push and pull request to `main`:

1. `npm ci`
2. `npm run typecheck`
3. `npm run check:server`
4. `npm run build`

Suggested flow: work on a branch, open a PR, wait for CI to pass, then merge to `main`. Render deploys `main` automatically.

## Verify a deployment

From `shivUIdes/manasika-ui`:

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

## Data, storage and privacy

- **Browser only:** profile, mood check-ins, reflections, growth goals, activity and community drafts are kept in `localStorage`/IndexedDB on the visitor's device. They are not synced or shared. **Settings → Delete all local data** removes them.
- **Anonymous sessions:** the API issues a signed, browser-scoped token. There are no user accounts.
- **Server data:** generated images, uploads (25 MB max per file) and saved creative inputs are stored per anonymous session under the data directory. Generated media expires after `MEDIA_RETENTION_DAYS`.
- **Opt-in example sharing:** Creative Space can share saved prompts and outputs as inspiration for other users. It is off by default. Common emails, phone numbers and links are redacted, and turning it off deletes that session's contributions.
- **AI Companion:** urgent-risk messages and requests for diagnosis or medication advice get fixed safety responses **before** any retrieval or model call. Otherwise it retrieves from curated wellbeing topics, filtered support examples and public-domain literature, and optionally phrases the reply with Groq. This is retrieval, not fine-tuning. Chat messages are not stored.
- **Cosmic Corner** is for entertainment and reflection only, not prediction or advice. The Vedic Jupiter reference material in `public/data/datasets/cosmic_corner/` is unreviewed source material and is not connected to the UI.
- **Date and time** come from the visitor's device clock and timezone. Location is not requested.

More detail on each dataset is in the READMEs inside `shivUIdes/manasika-ui/public/data/datasets/`, `literature-data/` and `training/`.

## Optional extras

- **LoRA companion model:** `shivUIdes/manasika-ui/training/` contains a pipeline to fine-tune SmolLM2-135M and serve it locally. A 19.6 MB pilot adapter is included. It is not production-ready. See [`training/README.md`](shivUIdes/manasika-ui/training/README.md) and connect it with `COMPANION_MODEL_API_URL`.
- **Private psychology textbook index:** a copyrighted textbook can be indexed for local, private use only. It is never shipped. See [`literature-data/README.md`](shivUIdes/manasika-ui/literature-data/README.md) and `scripts/import-private-psychology-pdf.py`.
- **Breath & Bloom hardware:** ESP32-C6 firmware, breadboard plan, BLE helper and manual for a grounding device are in [`docs/breath-bloom/`](docs/breath-bloom/Breath-and-Bloom-Manual.md). The web app does not include the BLE connection yet.
- **Figma Make:** `.figma/`, `AGENTS.md`, `CLAUDE.md` and `pnpm-lock.yaml` in the app folder let the project be re-imported into Figma Make. Keep them, even though npm and `package-lock.json` are the canonical toolchain for builds and deploys.
