<p align="center">
  <img src="src/assets/manasika-logo.webp" alt="Manasika logo" width="112" height="112">
</p>

<h1 align="center">Manasika</h1>

<p align="center"><b>mind · kindness · hope</b><br>A calm, private wellbeing space for college students: check-ins, reflection, an AI companion with real guardrails, creative tools, and a kind, moderated community.</p>

<p align="center">
  <a href="https://manasika-wellness.onrender.com"><b>Open the live site</b></a> ·
  <a href="https://manasika-media-api.onrender.com/healthz">API status</a> ·
  <a href="TODO.md">Setup to-do</a> ·
  <a href="https://github.com/ShibangiRoy/Manasika/issues">Issues</a>
</p>

<p align="center">
  <a href="https://manasika-wellness.onrender.com"><img src="docs/Manasika-Website-QR.png" alt="QR code: scan to open Manasika" width="120"></a>
</p>

> **Manasika is educational wellbeing support, not medical care or a crisis service.** In India, call **Tele-MANAS 14416** (free, 24/7) or **112** in an emergency.

---

## Contents

1. [What's inside](#whats-inside)
2. [Screenshots](#screenshots)
3. [How to access it](#how-to-access-it)
4. [Architecture](#architecture)
5. [User journeys](#user-journeys)
6. [How the key flows work (sequence diagrams)](#how-the-key-flows-work)
7. [Data models](#data-models)
8. [HTTP API](#http-api)
9. [Run it locally](#run-it-locally)
10. [Testing](#testing)
11. [Configuration](#configuration)
12. [Deployment](#deployment)
13. [Accounts, sync, community and storage (Firebase)](#accounts-sync-community-and-storage-firebase)
14. [AI safety and guardrails](#ai-safety-and-guardrails)
15. [Privacy and data handling](#privacy-and-data-handling)
16. [Languages](#languages)
17. [Accessibility and motion](#accessibility-and-motion)
18. [Repository layout](#repository-layout)
19. [Troubleshooting](#troubleshooting)
20. [Contributing](#contributing)

---

## What's inside

| Section | URL | What it does |
| --- | --- | --- |
| **Landing** | `/` | Introduces Manasika, links to every area, and has a हिन्दी / English toggle. |
| **Onboarding** | `/welcome` | Four optional steps (name, what support would help, likes and dislikes) that shape suggestions. |
| **Sign in** | `/signin` | Log in, sign up, password reset, Google sign-in. Guests can always continue without an account. |
| **My Space** | `/space` | Daily mood check-in, gentle next steps based on mood and preferences, reading progress, and a weekly view (no streaks or scores). |
| **Discover** | `/discover` | 16 short, plain-language psychology articles with search and topic links (`?topic=`). |
| **Reflection** | `/reflection` | Private journal with prompts, editing and undo. |
| **Mood Journey** | `/mood` | Check-in history, emotion tags and notes, calendar view. |
| **Scenarios** | `/scenarios` | Practise real situations (deadlines, conflict, comparison), with feedback on each choice. |
| **Peace Corner** | `/peace` | Breathing, 5-4-3-2-1 grounding and guided practices with a real timer and soft chimes. |
| **Student Life** | `/student-life` | Study planner, focus/break timer with notifications, and resources by topic. |
| **Creative Space** | `/creative` | **My Art** (image generation), **My Music** (lyrics and voice memos), **My Stories** (story writing), plus a private library. |
| **Cosmic Corner** | `/cosmic` | Optional, playful self-reflection: zodiac atlas, tarot, planetary graph. Can be turned off in Settings. |
| **My Growth** | `/growth` | Goals and milestones based on real activity. |
| **AI Companion** | `/companion` | A supportive chat that remembers the conversation for the session, with crisis and medical safeguards. |
| **Find Support** | `/support` | Verified Indian helplines, campus counselling, and a "plan what to say" helper. |
| **Community** | `/community` | Moderated circles. Anyone can read; posting needs an account. Without Firebase it's a private journal. |
| **Contact** | `/contact` | Email the team (mailto, Gmail or copy). |
| **Settings** | profile card | Account, language, Cosmic toggle, daily reminder, export and delete data. |

Every section has its own URL, so Back, refresh and deep links work.

## Screenshots

| Landing | My Space |
| --- | --- |
| ![Landing page](docs/screenshots/landing-desktop.png) | ![My Space with a mood check-in](docs/screenshots/my-space-desktop.png) |

**[See all screenshots →](docs/screenshots/README.md)**: every section on desktop and mobile, Hindi, and the API status page. There's also a screen recording in [`docs/media/manasika-demo-recording.mp4`](docs/media/manasika-demo-recording.mp4).

## How to access it

| What | Where |
| --- | --- |
| **Live site** | <https://manasika-wellness.onrender.com> (or scan the QR code above) |
| **API status page** | <https://manasika-media-api.onrender.com/healthz>: a status page in a browser; `?format=json` for scripts |
| **Local development** | <http://localhost:4173> (UI) and <http://localhost:4174> (API); see [Run it locally](#run-it-locally) |
| **Local production-style** | <http://localhost:4174> serves the built UI and the API from one process |

- **No account needed.** Everything works as a guest, with data kept in your browser.
- **With an account** (once Firebase is switched on; see [`TODO.md`](TODO.md)), your space syncs across devices and you can post in the community.
- **First visit after a quiet spell?** The free API sleeps when idle and takes about a minute to wake. The app shows that it's waking up and retries on its own.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React 19 SPA)"]
    UI["Pages and components"]
    LS[("localStorage<br/>guest data and offline copy")]
    SDK["Firebase JS SDK<br/>(loaded only when configured)"]
  end

  subgraph Render["Render"]
    Static["Static site<br/>manasika-wellness<br/>(Vite build, CSP headers)"]
    API["API service<br/>manasika-media-api<br/>Node 22, zero runtime deps"]
    SQLite[("SQLite<br/>sessions, creative archive,<br/>Companion memory, datasets")]
  end

  subgraph Firebase["Firebase (optional)"]
    Auth["Authentication<br/>email and Google"]
    FS[("Firestore<br/>users/{uid}/state<br/>communityPosts")]
    Storage[("Storage (Blaze)<br/>users/{uid}/library")]
  end

  subgraph Providers["AI providers"]
    Groq["Groq<br/>Companion, lyrics, stories,<br/>moderation"]
    CF["Cloudflare Workers AI<br/>images"]
  end

  UI <--> LS
  Static -- "HTML, JS, CSS" --> UI
  UI -- "/api/* + session token<br/>(+ Firebase ID token)" --> API
  API --- SQLite
  API --> Groq
  API --> CF
  SDK <--> Auth
  SDK <--> FS
  SDK <--> Storage
  API -- "verifies ID tokens<br/>(Google public keys)" --> Auth
  API -- "publishes moderated posts<br/>(service account)" --> FS
```

**Key design choices**

- **Static frontend and a small API.** The SPA is a plain Vite build. The API is one Node process with **no npm runtime dependencies**: it uses `node:http`, `node:sqlite`, `node:crypto` and `fetch`. That covers Firebase ID-token verification and the Firestore admin client too.
- **Secrets stay on the API.** Groq, Cloudflare and the Firebase service-account key never reach the browser.
- **Guest-first.** Without the API, Creative generation turns off and the Companion falls back to curated notes in the browser. Without Firebase, the app runs in guest mode and says so honestly.
- **Real URLs** use the History API and a Render rewrite. **Page transitions** use the View Transitions API, with a CSS fallback.
- **Firebase is optional and lazy.** The SDK downloads only when a web config exists.

## User journeys

```mermaid
flowchart TD
  A([Visitor opens the site]) --> B{First time?}
  B -- yes --> C[Onboarding: name, support goals,<br/>likes and dislikes, all optional]
  B -- no --> D[My Space]
  C --> D
  D --> E[Check in with a mood]
  E --> F{Low mood?}
  F -- yes --> G[Gentler next steps:<br/>grounding, kind reflection prompt]
  F -- no --> H[Personalised suggestions:<br/>creative, reading, practice]
  D --> I[AI Companion]
  I --> J{Crisis or medical wording?}
  J -- yes --> K[Fixed safe reply with<br/>verified helplines → Find Support]
  J -- no --> L[Guarded AI reply]
  D --> M[Creative Space: art, music, stories]
  D --> N[Community]
  N --> O{Signed in?}
  O -- no --> P[Read posts · Log in to share]
  O -- yes --> Q[Share → moderated → published]
  D --> R[Sign in / create account]
  R --> S{Guest data on this device?}
  S -- yes --> T[Bring it into the account?<br/>merge by day / by id]
  S -- no --> U[Account data syncs live]
  T --> U
```

```mermaid
journey
  title A student's evening with Manasika
  section Arriving
    Opens Manasika after classes: 4: Student
    Checks in as "Low": 3: Student
  section Calming down
    Gets a 3-minute grounding pause: 4: Student, Manasika
    Talks to the Companion about exam stress: 4: Student, Companion
  section Making sense of it
    Writes a short reflection: 5: Student
    Reads about exam anxiety in Discover: 4: Student
  section Connecting
    Shares a small win in Quiet Study Circle: 5: Student, Community
    Signs in on their phone and everything is there: 5: Student
```

## How the key flows work

### AI Companion reply

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant UI as Companion page
  participant API as API /api/creative/companion-reply
  participant Rules as Safety rules (shared/companionSafety.js)
  participant Mod as Moderation model (Groq)
  participant Mem as SQLite memory (curated, support, literature)
  participant LLM as Companion model (Groq)
  participant Out as Output guardrails

  S->>UI: types a message
  UI->>API: message + last 8 turns (session token)
  API->>Rules: crisis? medical? (English, Hindi, Hinglish)
  alt crisis or medical
    Rules-->>API: fixed reply with verified helplines
    API-->>UI: safety reply (never rate-limited)
  else everyday message
    API->>API: rate limits (session, IP, global)
    API->>Mod: classify input
    Mod-->>API: safe / unsafe (S11 → crisis reply)
    API->>Mem: retrieve grounded context (skipped for prompt injection)
    API->>LLM: grounded system prompt + context + history
    LLM-->>API: draft reply
    API->>Out: hallucinated quotes, diagnoses, links, numbers, leaks
    Out-->>API: cleaned reply, or fallback to vetted dataset answer
    API-->>UI: reply (+ support footer for concerning messages)
  end
  UI-->>S: shows reply (Markdown, typing indicator)
```

### Sign in, sync and guest data

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant App as App (AccountSync + sync.ts)
  participant Auth as Firebase Auth
  participant FS as Firestore users/{uid}/state
  participant API as API

  S->>App: Sign in (email/password or Google)
  App->>Auth: signIn / signInWithPopup
  Auth-->>App: user + ID token
  App->>App: guest data on this device?
  opt yes
    App-->>S: "Bring this device's data into your account?"
    S->>App: Bring my data (default)
  end
  App->>FS: getDocs(state)
  App->>App: merge (check-ins by day, records by id, profile prefers account)
  App->>FS: setDoc for each changed key
  App->>FS: onSnapshot (live changes from other devices)
  App->>API: GET /api/creative/session + X-Firebase-Token
  API->>API: verify token (RS256, Google keys) → account fb_{uid}
  API-->>App: session token (guest archive moved into the account)
  Note over App,FS: Later, local changes are pushed and remote changes are applied live.
  S->>App: Sign out
  App->>App: remove the account's data from this browser
```

### Community post moderation

```mermaid
sequenceDiagram
  autonumber
  actor S as Signed-in student
  participant UI as Community page
  participant API as API /api/community/posts
  participant Safe as Safety checks
  participant FS as Firestore
  actor R as Any reader

  S->>UI: writes a post, picks a circle
  UI->>API: POST {circle, text, name} + X-Firebase-Token
  API->>API: verify ID token
  API->>Safe: crisis wording?
  alt crisis
    API-->>UI: status "support" (not posted)
    UI-->>S: helplines + Find Support
  else not a crisis
    API->>Safe: contact details or links? rate limit? moderation model?
    alt refused
      API-->>UI: 422 / 429 with a friendly reason
    else allowed
      API->>FS: communityAuthors/{id} = uid (admin only)
      API->>FS: communityPosts/{id} = {text, authorName, authorHash, …}
      API-->>UI: published
      FS-->>R: live update (readers see the post)
    end
  end
  R->>API: Report (signed in), once per person
  API->>FS: reportCount += 1 · hidden at 3
```

### Creative Space: artwork

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant UI as Creative Space
  participant API as API
  participant CF as Cloudflare Workers AI
  participant ST as Firebase Storage

  S->>UI: describes an artwork (or "Surprise me")
  UI->>API: POST /api/creative/generate (session token)
  API->>API: blocklist + moderation + limits (session, IP, global)
  API->>CF: text-to-image
  CF-->>API: image
  API->>API: store in the archive (expires after 30 days)
  API-->>UI: gallery item
  opt signed in and Storage on (Blaze)
    UI->>ST: permanent copy in users/{uid}/library/image
  end
```

## Data models

### Where data lives

| Data | Guest | Signed in | Notes |
| --- | --- | --- | --- |
| Profile, check-ins, reflections, goals, tasks, reading progress, Cosmic settings, preferences | `localStorage` | `localStorage` **and** Firestore `users/{uid}/state/{key}` | Live sync across tabs and devices; offline changes queue up. |
| Companion conversation | `sessionStorage` (this tab) | same | Never stored on the server. |
| Generated art, uploads, saved inputs | API SQLite + files | API under account `fb_{uid}`; Firebase Storage `users/{uid}/library` if Blaze is on | API files are temporary on Render's free plan. |
| Community posts | private journal in `localStorage` | Firestore `communityPosts` (public, moderated) | Uid kept separately in admin-only `communityAuthors`. |
| Companion knowledge (curated topics, support examples, literature) | API SQLite (synced from bundled datasets at startup) | same | Read-only. |

### Browser storage

```mermaid
classDiagram
  class UserProfile {
    +string name
    +string[] likes
    +string[] dislikes
    +string[] supportGoals
    +boolean insightsEnabled
  }
  class MoodCheckIn {
    +string id
    +string date
    +number mood
    +string[] tags
    +string note
  }
  class ReflectionEntry {
    +number id
    +string date
    +string localDay
    +string title
    +string text
    +number mood
  }
  class Goal {
    +string id
    +string text
    +boolean done
    +string completedAt
  }
  class Preferences {
    +boolean cosmicEnabled
    +boolean reminderEnabled
    +string reminderTime
    +string language
  }
  class ReadingProgress {
    +map articleId to openedAt and readAt
  }
```

`MoodCheckIn.id` is the local date (`YYYY-MM-DD`), and `mood` runs from 0 (Amazing) to 4 (Difficult). `Preferences.language` is `en` or `hi`.

| Key | Type | Synced to account |
| --- | --- | --- |
| `manasika.profile.v1` | `UserProfile` | ✓ |
| `manasika.checkins.v1` | `MoodCheckIn[]` | ✓ |
| `manasika.reflections.v1` | `ReflectionEntry[]` | ✓ |
| `manasika.growth.goals.v1` | `Goal[]` | ✓ |
| `manasika.student.tasks.v1`, `manasika.student.focusplan.v1` | tasks, focus rhythm | ✓ |
| `manasika.discover.progress.v1` | `ReadingProgress` | ✓ |
| `manasika.cosmic.birthdate.v1`, `.sign.v1`, `.affirmations.v1` | Cosmic settings | ✓ |
| `manasika.community.posts.v1`, `.groups.v1` | private posts, joined circles | ✓ |
| `manasika.activity.v1` | private activity log (optional) | ✓ |
| `manasika.peace.sound.v1` | practice sound on or off | ✓ |
| `manasika.preferences.v1` | `Preferences` | ✓ |
| `manasika.student.focusnotify.v1` | notification opt-in (per browser) | — |
| `manasika.sync.*` | sync bookkeeping, guest backup | — |

### Firestore

```mermaid
erDiagram
  USER ||--o{ STATE : "users/{uid}/state/{key}"
  STATE {
    string key "e.g. manasika.checkins.v1"
    string json "value as JSON, up to 900 KB"
    int updatedAt "ms since epoch"
  }
  COMMUNITY_POST ||--|| COMMUNITY_AUTHOR : "same id, admin only"
  COMMUNITY_POST ||--o{ COMMUNITY_REPORT : "one per reporter"
  COMMUNITY_POST {
    string id
    string circle "quiet-study, creative-corner, soft-starts, friendship"
    string text "up to 500 chars, moderated"
    string authorName "display name only"
    string authorHash "one-way tag, not the uid"
    int createdAt
    bool hidden
    int reportCount
  }
  COMMUNITY_AUTHOR {
    string uid
    int createdAt
  }
  COMMUNITY_REPORT {
    string postId
    string reporter "author tag"
    string reason
    int createdAt
  }
```

- **[`firestore.rules`](firestore.rules):**
  - people read and write only their own `users/{uid}/state/*`, with key, shape and size checks
  - anyone can read `communityPosts` where `hidden == false`; nobody can write posts from the browser
  - `communityAuthors` and `communityReports` are admin-only
- **[`storage.rules`](storage.rules):** only the owner can access `users/{uid}/library/{image|music|story}/*`, up to 25 MB per file, with content types checked per medium.

### API database (SQLite)

```mermaid
erDiagram
  CREATIVE_ACCOUNTS ||--o{ CREATIVE_MEDIA : owns
  CREATIVE_ACCOUNTS ||--o{ CREATIVE_UPLOADS : owns
  CREATIVE_ACCOUNTS ||--o{ CREATIVE_USER_INPUTS : owns
  CREATIVE_ACCOUNTS {
    text id PK "random UUID (guest) or fb_uid (account)"
    text created_at
  }
  CREATIVE_MEDIA {
    text id PK
    text account_id FK
    text prompt
    text model
    text mime_type
    text file_path
    text created_at
    text expires_at "default 30 days"
  }
  CREATIVE_UPLOADS {
    text id PK
    text account_id FK
    text medium "image, music, story"
    text display_name
    text original_name
    text mime_type
    int size_bytes
    text file_path
    text created_at
    text updated_at
  }
  CREATIVE_USER_INPUTS {
    text id PK
    text account_id FK
    text medium
    text prompt
    text content
    text created_at
  }
  AI_COMPANION_CURATED_MEMORY {
    text dataset_key PK
    text slug PK
    text topic
    text prompt
    text completion
    text safety_tier
    text sources
  }
  AI_COMPANION_LITERATURE {
    text dataset_key PK
    int record_id PK
    text title
    text author
    text content
    text rights
  }
```

Other tables:

- `ai_companion_memory`, `ai_companion_external_memory` and `ai_companion_style_memory`: filtered support and style examples.
- `creative_dataset_records`: prompt suggestions.
- `*_meta`: dataset checksums, so syncing only reruns when files change.
- A separate `creative-training.sqlite` holds **opt-in** example sharing (`creative_training_consent`, `creative_training_examples`).

Sessions are stateless HMAC-signed tokens (`v2.<account>.<issuedAt>.<sig>`), so there's no session table.

## HTTP API

| Method and path | Auth | Purpose |
| --- | --- | --- |
| `GET /healthz` | — | Status page in a browser, JSON for scripts (`?format=json`) and Render. Returns 503 if the database is down. |
| `GET /api/creative/session` | optional `X-Firebase-Token` | Issues or renews a session token. With a Firebase token, maps it to the account and moves the guest archive in. |
| `GET /api/creative/status` | session | Which providers are configured (no model names). |
| `POST /api/creative/companion-reply` | session | Guarded Companion reply. |
| `POST /api/creative/generate`, `POST /api/creative/generate-text` | session | Artwork; lyrics and stories. |
| `GET /api/creative/media`, `DELETE /api/creative/media/{id}`, `GET /api/creative/media/{id}/file` | session | Gallery. |
| `GET\|POST /api/creative/uploads`, `PATCH\|DELETE /api/creative/uploads/{id}`, `GET /api/creative/uploads/{id}/file` | session | Private library. |
| `POST /api/creative/inputs` | session | Save a brief or draft. |
| `GET\|POST /api/creative/training/consent`, `POST /api/creative/training/artwork` | session | Opt-in example sharing. |
| `DELETE /api/creative/account` | `X-Firebase-Token` | Deletes an account's archive and community posts. |
| `GET /api/community/status` | — | Whether the shared community is on. |
| `POST /api/community/posts`, `POST /api/community/posts/{id}/report`, `DELETE /api/community/posts/{id}` | `X-Firebase-Token` | Publish (moderated), report, or delete your own post. |

## Run it locally

**Requirements:** Node.js **22.14+** (the API uses `node:sqlite`) and npm 10+. For account features you also need Java 11+, for the Firebase emulators.

### 1. Install

```bash
git clone https://github.com/ShibangiRoy/Manasika.git
cd Manasika
npm ci
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
```

### 2a. UI only (quickest)

```bash
npm run dev -- --host 0.0.0.0 --port 4173
```

Open <http://localhost:4173>. Everything works as a guest. Creative generation shows as unavailable, and the Companion uses curated offline notes.

### 2b. UI + API (full experience)

```bash
# Terminal 1: API on :4174 (fill GROQ_API_KEY / CLOUDFLARE_* in .env to turn on AI)
npm run server

# Terminal 2: UI on :4173 (Vite proxies /api and /healthz to the API)
npm run dev -- --host 0.0.0.0 --port 4173
```

The first API start takes a few seconds while it loads the datasets into `data/creative.sqlite`. Check <http://localhost:4174/healthz>.

### 2c. With accounts, sync, community and storage (Firebase emulators)

No Firebase project is needed: the emulators run everything locally under the demo project `demo-manasika`.

1. Add these to `.env`:

   ```bash
   VITE_FIREBASE_API_KEY=demo-api-key
   VITE_FIREBASE_AUTH_DOMAIN=demo-manasika.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=demo-manasika
   VITE_FIREBASE_APP_ID=1:0:web:demo
   VITE_FIREBASE_STORAGE_BUCKET=demo-manasika.appspot.com
   VITE_FIREBASE_EMULATORS=true
   FIREBASE_PROJECT_ID=demo-manasika
   FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
   FIRESTORE_EMULATOR_HOST=127.0.0.1:8085
   CSP_CONNECT_EXTRA=http://127.0.0.1:9099 http://127.0.0.1:8085 http://127.0.0.1:9199
   ```

2. Run three terminals:

   ```bash
   npx firebase-tools@14 emulators:start --only auth,firestore,storage --project demo-manasika   # Auth :9099, Firestore :8085, Storage :9199
   npm run server                                                                                 # API :4174
   npm run dev -- --port 4173                                                                     # UI :4173
   ```

3. Open <http://localhost:4173/signin> and create an account. Emulator accounts are fake, and no emails are sent.

### 2d. Production-style (one process)

```bash
npm run build
npm start                      # serves dist/ and the API on http://127.0.0.1:4174
```

### npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Production build into `dist/` (prebuilds the zodiac atlas index) |
| `npm run preview` | Serve `dist/` |
| `npm run server` / `npm start` | Start the API (and serve `dist/` if present) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | oxlint (warnings fail) |
| `npm test` | Unit and API tests: safety rules, guardrails with a fake LLM, token verification, sync merge, i18n, community |
| `npm run test:ui` | Playwright on desktop and mobile, with fake AI providers and the Firebase emulators |
| `npm run check:server` | Syntax-check the API files |
| `npm run verify:deployment` | Check a live deployment without using AI quota |
| `npm run format` | oxfmt |

## Testing

```mermaid
flowchart LR
  subgraph Unit["npm test (node:test)"]
    A[Crisis, medical, injection rules<br/>English, Hindi, Hinglish]
    B[Output guardrails vs a fake LLM<br/>hallucinated quotes, links, numbers]
    C[API integration on a temp data dir]
    D[Firebase token verification<br/>valid, expired, forged, emulator]
    E[Sync merge rules, i18n coverage,<br/>community helpers]
  end
  subgraph UI["npm run test:ui (Playwright)"]
    F[Every section, desktop and mobile]
    G[axe accessibility on 20 pages]
    H[Accounts, sync, community, storage<br/>against the Firebase emulators]
    I[Fake Groq and Cloudflare providers]
  end
  Unit --> CI[GitHub Actions: lint, types, build,<br/>tests, Docker build, Playwright]
  UI --> CI
```

- Run `npx playwright install chromium` once. `PW_CHANNEL=chrome npm run test:ui` runs on an installed Chrome instead.
- The UI tests start their own servers: the Firebase emulators (through `npx firebase-tools@14`, which needs Java), the fake AI providers, and the API serving `dist/`. Run `npm run build` first.
- Add every missed crisis phrasing to [`tests/companionSafety.test.mjs`](tests/companionSafety.test.mjs).

## Configuration

All API settings are environment variables. Locally they're read from `.env`; on Render, set them on the service. [`.env.example`](.env.example) lists every one, and [`TODO.md`](TODO.md) walks through connecting each service.

### Frontend (build time)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_CREATIVE_MEDIA_API_URL` | *(same origin)* | Public URL of the API. Baked in at build time, so rebuild after changing it. |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | *(empty: guest mode)* | Firebase web config; switches on accounts and sync. |
| `VITE_FIREBASE_STORAGE_BUCKET` | *(empty)* | Optional, Blaze plan: permanent creative library. |
| `VITE_FIREBASE_EMULATORS` | *(empty)* | `true` connects to the local Firebase emulators (development only). |
| `MANASIKA_API_PROXY` | `http://127.0.0.1:4174` | Dev server only: where `/api` is proxied. |

### API (runtime)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MEDIA_SESSION_SECRET` | **Yes in production** | random per start (dev) | Signs session tokens. Keep it stable. |
| `CREATIVE_MEDIA_ALLOWED_ORIGINS` | When hosted | localhost 4173/8443 | Frontend origins allowed through CORS. |
| `GROQ_API_KEY` | For AI writing and the Companion | — | Groq key. |
| `COMPANION_GROQ_API_KEY` | No | `GROQ_API_KEY` | Separate Companion key. |
| `GROQ_TEXT_MODEL` / `COMPANION_GROQ_MODEL` | No | `openai/gpt-oss-20b` | Models. |
| `MODERATION_MODEL` | No | `openai/gpt-oss-safeguard-20b` | Safety model, or `off`. Rule-based guardrails always run. |
| `CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN` | For My Art | — | Workers AI. |
| `CLOUDFLARE_IMAGE_MODEL` | No | `@cf/black-forest-labs/flux-1-schnell` | Image model. |
| `FIREBASE_PROJECT_ID` | For accounts | — | Lets the API verify Firebase sign-ins. No key needed. |
| `FIREBASE_SERVICE_ACCOUNT` | For the shared community | — | Service-account JSON (role *Cloud Datastore User*). |
| `COMMUNITY_POSTS_PER_HOUR` / `COMMUNITY_REPORTS_TO_HIDE` | No | `5` / `3` | Also `COMMUNITY_POSTS_PER_IP_PER_HOUR` (20) and `COMMUNITY_REPORTS_PER_HOUR` (20). |
| `MANASIKA_MEDIA_DATA_DIR` | No | `./data` | SQLite, images and uploads. Mount persistent storage here. |
| `MEDIA_RETENTION_DAYS` | No | `30` | Generated media expiry. |
| `TRUST_PROXY` | On Render | `false` | Use `X-Forwarded-For` for per-IP limits. |
| Rate limits and quotas | No | see `.env.example` | `COMPANION_MESSAGES_PER_HOUR`, `TEXT_GENERATIONS_PER_HOUR`, `MEDIA_GENERATIONS_PER_HOUR`, `SESSIONS_PER_IP_PER_HOUR`, `STORAGE_QUOTA_MB_PER_SESSION`, and more. |
| Development and tests only | No | — | `FIREBASE_AUTH_EMULATOR_HOST`, `FIRESTORE_EMULATOR_HOST`, `CSP_CONNECT_EXTRA`, `GROQ_API_BASE_URL`, `CLOUDFLARE_API_BASE_URL`. |

## Deployment

```mermaid
flowchart LR
  Dev["Feature branch"] -- "PR + CI" --> D["dev"]
  D -- "release PR (owner approves)" --> M["main"]
  M -- "auto deploy" --> RS["Render static site<br/>npm ci && npm run build → dist/"]
  M -- "auto deploy" --> RA["Render API<br/>Dockerfile → node server.mjs"]
  RA -- "health check" --> H["/healthz"]
```

### Render (recommended)

[`render.yaml`](render.yaml) is a Blueprint for both services:

| Service | Type | Build / run |
| --- | --- | --- |
| `manasika-wellness` | Static site | `npm ci && npm run build` → `dist/`, with an SPA rewrite and security headers (CSP, COOP) |
| `manasika-media-api` | Docker web service | [`Dockerfile`](Dockerfile), health check `/healthz` |

1. In Render, choose **New → Blueprint** and pick this repository (or use [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ShibangiRoy/Manasika)).
2. Fill in the secrets it asks for. Each one is optional and switches on a feature; see [`TODO.md`](TODO.md).
3. If your service names differ, update `VITE_CREATIVE_MEDIA_API_URL` (static site), `CREATIVE_MEDIA_ALLOWED_ORIGINS` (API), and the API URL in the CSP in `render.yaml`.
4. Verify: open `/healthz`, then run `npm run verify:deployment`.

**Free-plan notes:** the API sleeps when idle (about a minute to wake), and its disk is wiped on restart or deploy. Datasets reload automatically, but guests' creative files don't survive. For durable files, use Firebase Storage for signed-in people ([`TODO.md`](TODO.md) §4), or move to a paid instance with a disk at `/app/data`:

```yaml
plan: starter
disk:
  name: manasika-data
  mountPath: /app/data
  sizeGB: 1
```

### Docker (any host)

```bash
docker build -t manasika .
docker run -d -p 4174:4174 \
  -e MEDIA_SESSION_SECRET="$(openssl rand -base64 48)" \
  -e CREATIVE_MEDIA_ALLOWED_ORIGINS="http://localhost:4174" \
  -e GROQ_API_KEY=... -e CLOUDFLARE_ACCOUNT_ID=... -e CLOUDFLARE_API_TOKEN=... \
  -v manasika-data:/app/data manasika
```

One container serves both the UI and the API. The image includes a prebuilt SQLite database, so it starts in under a second.

### Other static hosts

1. Build with `npm ci && npm run build` and publish `dist/`.
2. Set `VITE_CREATIVE_MEDIA_API_URL` and add an SPA rewrite (`/*` → `/index.html`).
3. Add the site's origin to `CREATIVE_MEDIA_ALLOWED_ORIGINS`, and copy the security headers from `render.yaml`.

## Accounts, sync, community and storage (Firebase)

Everything here is **optional** and ships ready to switch on. The step-by-step checklist, including permissions, is in **[`TODO.md`](TODO.md)**.

| Feature | Needs | What people get |
| --- | --- | --- |
| Accounts | Firebase project, `VITE_FIREBASE_*`, `FIREBASE_PROJECT_ID` | Email and Google sign-in, verification, password reset, account settings, account deletion. |
| Sync | same | Personal data synced live across devices and tabs, with offline queueing. Guest data can be brought in on first sign-in. |
| Shared community | + `FIREBASE_SERVICE_ACCOUNT` | Moderated circles: anyone reads, signed-in people post, and reports hide posts. |
| Permanent library | + Blaze plan, `VITE_FIREBASE_STORAGE_BUCKET` | Uploads, plus a copy of new artwork, kept permanently. |

**How it's secured**

- The web config is public by design. **Firestore and Storage rules** do the enforcing: personal data is owner-only, and public posts are read-only.
- The **API verifies every Firebase ID token** (RS256 against Google's keys, plus audience, issuer and expiry) with no SDK and no key.
- Community posts are written **only by the API**, after moderation. The public post never contains the author's uid.
- Sensitive account changes (email, password, deletion) **ask for the password again**, or Google re-authentication.
- **Deleting an account** removes the Firebase user, synced data, Storage files, the API archive and community posts.

## AI safety and guardrails

People using Manasika may be struggling, so every AI reply passes through layered checks. The rules live in [`shared/companionSafety.js`](shared/companionSafety.js), shared by the API and the browser fallback, and in [`server/guardrails.mjs`](server/guardrails.mjs).

1. **Crisis and medical checks first.** Suicide, self-harm or harm-to-others wording (in English, Hindi or Hinglish) gets a fixed reply with verified helplines. Requests for a diagnosis or medication advice get a fixed boundary reply. These never reach a model and are never rate-limited.
2. **Rate limits** per session or account, per IP, and globally.
3. **Input moderation** with `gpt-oss-safeguard-20b` and a Manasika policy. It's optional; if it's unavailable, the rule-based checks still run.
4. **Grounded retrieval** from curated topics, filtered support examples and public-domain literature. Off-topic dataset replies are skipped, and messages that look like prompt injection get no retrieved memory.
5. **Generation** with a grounded system prompt at low temperature: no invented facts, quotes, numbers or links.
6. **Output guardrails:**
   - hallucinated quotes, diagnoses, medication advice and leaked instructions are rejected
   - unverified links and phone numbers are removed
   - cut-off replies are trimmed to a full sentence
   - the result is moderated again
   - a rejected reply falls back to the vetted dataset answer
7. **Concerning messages** ("hopeless", "I'm a burden") always end with where to find support.
8. **Community and Creative Space** use the same crisis rules and moderation. Community also refuses contact details; Creative Space also checks prompts against a blocklist.

These checks reduce risk but can't guarantee safe output. Manasika is not a crisis service, and the UI says so.

## Privacy and data handling

- **Guests:** personal data stays in the browser. Settings → *Delete all local data* removes it, and *Export my data* downloads it as JSON.
- **Accounts:** personal data is stored under the person's own Firestore path, readable only by them. Signing out removes it from the browser.
- **Companion chats** stay in the tab (`sessionStorage`) and aren't stored on the server.
- **Community:** display names only, no contact details or links, and each person can report a post once.
- **Opt-in example sharing** in Creative Space is off by default, redacts contact details, and deletes contributions when turned off.
- **Cosmic Corner** is for fun and reflection, not prediction or advice.
- No location is requested; dates use the device's clock and timezone.

## Languages

The app is available in English and **हिन्दी** (Settings → Language, or the toggle on the landing page). The choice syncs with the account and sets `<html lang>`.

- [`src/lib/i18n.ts`](src/lib/i18n.ts) provides `useT()` and `translate()`. Strings are keyed by their English text, so anything untranslated falls back to English.
- [`src/data/i18n/hi.ts`](src/data/i18n/hi.ts) holds the Hindi strings. [`tests/i18n.test.mjs`](tests/i18n.test.mjs) fails if any `t()` string has no translation or loses a `{placeholder}`.
- Devanagari uses Noto Sans and Noto Serif Devanagari, which load only when needed. Letter-spacing is off in Hindi because it breaks conjuncts.
- **Translated:** navigation, landing, onboarding, sign-in and account, My Space, check-ins, Settings, Companion, Find Support and Community. Articles and practices are in English for now.

## Accessibility and motion

- WCAG 2.1 AA is checked with axe on 20 pages, desktop and mobile, in CI. Touch targets are at least 44 px, and no text renders below 11 px.
- A skip link, focus moved to each new page's heading, route announcements, accessible modals (focus trap, Escape, focus return), and labelled fields with inline errors.
- The sticky mobile header never hides the focused element (`scroll-padding`).
- Motion: View Transitions between pages, staggered entrances, scroll reveals on the landing page, and micro-interactions. All of it respects `prefers-reduced-motion`.
- Design tokens (colour roles, type scale, spacing, elevation, radii) are in [`src/styles/base.css`](src/styles/base.css); motion tokens are in [`src/styles/motion.css`](src/styles/motion.css).

## Repository layout

```
.
├── src/
│   ├── App.tsx                App root: state, routing switch, AccountSync
│   ├── pages/                 One component per section (creative/, cosmic/ sub-folders)
│   ├── components/            AppShell, Settings, AccountSettings, Feedback (toasts/confirm), ui.tsx
│   ├── lib/                   router, i18n, auth, firebase, sync, storage, preferences, hooks
│   ├── services/              API client, community, creative library, dataset loaders
│   ├── data/                  Content (articles, practices, scenarios, zodiac) and i18n/hi.ts
│   └── styles/                Base tokens, components, per-page CSS, motion, accessibility
├── shared/                    Browser + API code: safety rules, sync merge rules, dataset mapping
├── server.mjs, server/        API: routes, http, firebaseAuth, firestoreAdmin, community, health,
│                              companion, guardrails, creative, database, queries, rateLimit
├── firestore.rules, firestore.indexes.json, storage.rules, firebase.json
├── public/data/               Datasets served to the browser (and read by the API)
├── literature-data/           Public-domain literature for the Companion
├── training/                  Optional LoRA pipeline and Companion training data
├── scripts/                   Prebuild, data preparation, deployment check
├── tests/                     node:test suites; ui/ Playwright specs; fixtures/
├── docs/                      Screenshots, demo video, Breath & Bloom hardware, prototypes
├── Dockerfile, render.yaml, .env.example, TODO.md
└── archive/, datasets/        Historical snapshots and unwired datasets (not built)
```

**Optional extras:**

- A LoRA Companion pipeline ([`training/README.md`](training/README.md)).
- A private psychology-textbook index, for local use only ([`literature-data/README.md`](literature-data/README.md)).
- The **Breath & Bloom** ESP32 grounding device ([`docs/breath-bloom/`](docs/breath-bloom/Breath-and-Bloom-Manual.md)).

`.figma/`, `AGENTS.md`, `CLAUDE.md` and `pnpm-lock.yaml` keep the project importable into Figma Make. npm and `package-lock.json` remain the canonical toolchain.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| API exits with `MEDIA_SESSION_SECRET must be configured` | Set `MEDIA_SESSION_SECRET` (the Blueprint generates one). |
| "This app origin is not allowed" or CORS errors | Add the exact site origin to `CREATIVE_MEDIA_ALLOWED_ORIGINS`. |
| Creative Space says generation is unavailable | The provider keys are missing, or the UI was built with the wrong `VITE_CREATIVE_MEDIA_API_URL`. Check `/healthz`. |
| Sign-in page says accounts are coming soon | `VITE_FIREBASE_*` weren't set at build time. Set them and redeploy with a cleared build cache. |
| Google sign-in popup closes or errors, or `auth/unauthorized-domain` | Add the domain to Firebase **Authorized domains**, and keep COOP as `same-origin-allow-popups`. |
| Community stays a private journal | `FIREBASE_SERVICE_ACCOUNT` is missing on the API, or the Firestore indexes aren't deployed. Check `/healthz`. |
| First action after a while is slow | Render free-plan cold start. Wait about a minute. |
| Saved creations disappeared | Storage on the free plan is temporary. Use Firebase Storage or a disk. |
| CSP errors in the browser console | Add the origin to **both** `render.yaml` and `server/routes.mjs`. |
| `npm ci` fails with "lock file out of sync" | Regenerate the lockfile with npm 10 from a clean folder (macOS npm 11 drops Linux-only packages), then run `pnpm install --lockfile-only`. |
| `Content moderation disabled: model … unavailable` | Groq renamed the model. Set `MODERATION_MODEL` to a current one, or `off`. |

## Contributing

1. Branch from `dev`, keep changes focused, and open a PR **into `dev`**. CI must pass: lint, types, unit and API tests, build, Docker, and Playwright on desktop and mobile.
2. `dev` is merged into `main` (production) only with the owner's approval. Render deploys `main`.
3. New UI strings go through `t()` with a Hindi entry. New crisis phrasings go in the safety tests. New external origins go in both CSPs.
