# Setup to-do: switch on every service

The code for every feature is merged. Some features stay off until the services below are set up and connected. Work through this list top to bottom. Each step says **what it switches on** and **how to check it worked**.

The easiest check after any step is the API's status page: open <https://manasika-media-api.onrender.com/healthz> in a browser. Every feature listed there should show a green dot.

> Never paste keys or the service-account JSON into chat, issues, commits or screenshots. They go only into Render's environment settings (or your local `.env`, which git ignores).

---

## 0. Before you start

- [ ] Access to the **Render** workspace that runs `manasika-wellness` (static site) and `manasika-media-api` (API).
- [ ] A **Google account** that will own the Firebase project. Use a shared or team account, not a personal one, so ownership doesn't depend on one person.
- [ ] The production site URL: `https://manasika-wellness.onrender.com` (or your custom domain).

---

## 1. AI providers (Companion, My Art, My Music, My Stories)

These may already be set. `/healthz` shows them as **AI Companion**, **My Art** and **My Music & My Stories**.

- [ ] **Groq** (Companion replies, lyrics, stories, moderation)
  1. Create a key at <https://console.groq.com/keys>.
  2. Render → `manasika-media-api` → Environment: set `GROQ_API_KEY`. Optionally set `COMPANION_GROQ_API_KEY` to a separate key, so Companion usage has its own quota.
  3. Leave `MODERATION_MODEL=openai/gpt-oss-safeguard-20b` (already in `render.yaml`).
- [ ] **Cloudflare Workers AI** (My Art image generation)
  1. Cloudflare dashboard → **My Profile → API Tokens → Create Token**. Use the **Workers AI** template, or a custom token with **Account → Workers AI → Read** and **Edit**.
  2. Note your **Account ID** (dashboard sidebar).
  3. Render → `manasika-media-api`: set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.
- **Check:** `npm run verify:deployment`, then make one artwork and one Companion message on the live site.

---

## 2. Firebase project (accounts, sign-in, sync)

Switches on: **Sign up / log in** (email and Google), **sync across devices**, **account settings**, and **guest data moving into accounts**. The free **Spark** plan is enough.

- [ ] **Create the project** at <https://console.firebase.google.com> → *Add project*. Name it, e.g. `manasika`. Google Analytics isn't needed.
- [ ] **Authentication → Get started → Sign-in method**
  - [ ] Enable **Email/Password** (leave *Email link* off).
  - [ ] Enable **Google**. Set the *public-facing name* (`Manasika`) and a *support email*.
- [ ] **Authentication → Settings → Authorized domains:** add `manasika-wellness.onrender.com` and any custom domain. (`localhost` is there by default.)
- [ ] **Authentication → Templates** (recommended): set the sender name to `Manasika` for the verification, password-reset and email-change emails, and check the wording.
- [ ] **Google sign-in consent screen** (Google Cloud console → *APIs & Services → OAuth consent screen*, same project): app name `Manasika`, support email, and the site as the app domain, with links to privacy and terms if you have them. Without this, Google shows a generic project ID on its sign-in screen.
- [ ] **Firestore Database → Create database**
  - *Production mode*, location near your users (e.g. `asia-south1`, Mumbai). **The location can't be changed later.**
- [ ] **Firestore rules and indexes:** publish [`firestore.rules`](firestore.rules) and [`firestore.indexes.json`](firestore.indexes.json). Either:
  - with the CLI (recommended): `npx firebase-tools@14 login`, then `npx firebase-tools@14 deploy --only firestore --project <project-id>`; or
  - in the console: paste `firestore.rules` into *Firestore → Rules* and publish. Create the two indexes in *Firestore → Indexes*, or let the first community load show a link that creates them.
- [ ] **Web app config:** *Project settings → General → Your apps → Add app → Web* (`</>`), named `manasika-web`. No Firebase Hosting needed. Copy `apiKey`, `authDomain`, `projectId` and `appId`.
- [ ] **Render → `manasika-wellness` (static site) → Environment:**
  - [ ] `VITE_FIREBASE_API_KEY`
  - [ ] `VITE_FIREBASE_AUTH_DOMAIN` (e.g. `manasika.firebaseapp.com`)
  - [ ] `VITE_FIREBASE_PROJECT_ID`
  - [ ] `VITE_FIREBASE_APP_ID`
  - Then **Manual Deploy → Clear build cache & deploy**. These values are baked in at build time.
- [ ] **Render → `manasika-media-api` → Environment:** `FIREBASE_PROJECT_ID` = the same project ID. Lets the API trust signed-in users (creative archive and limits per account, account deletion). No key needed.
- **Check:**
  - [ ] `/healthz` shows **Accounts** in green.
  - [ ] On the live site: *Sign in → Create account* works, and the verification email arrives (check spam).
  - [ ] *Continue with Google* works in a normal window and in a private window.
  - [ ] Check in on one device, log in on another, and the check-in appears.
  - [ ] Settings → Account: change the name, then delete a test account.

> The web config (`VITE_FIREBASE_*`) is public by design; anyone can see it in the browser. Data is protected by `firestore.rules` (each person reads and writes only `users/{uid}`) and by the API verifying every ID token.

---

## 3. Shared community (optional)

Switches on: **moderated community posts** that everyone can read and signed-in people can share. Without it, Community stays a private journal in the browser.

- [ ] **Create a dedicated service account** with only the access it needs. Avoid the all-powerful default admin key.
  1. Google Cloud console (same project) → *IAM & Admin → Service accounts → Create service account*, named `manasika-community`.
  2. Grant the single role **Cloud Datastore User** (`roles/datastore.user`). That's read/write to Firestore and nothing else.
  3. Open it → *Keys → Add key → Create new key → JSON*. A file downloads. **Treat it like a password.**
- [ ] **Render → `manasika-media-api` → Environment:** add `FIREBASE_SERVICE_ACCOUNT` and paste the **entire JSON file contents** as the value (one line is fine). Mark it secret. Then delete the downloaded file from your computer.
- [ ] Make sure the Firestore indexes from step 2 are deployed (*Firestore → Indexes* shows two `communityPosts` indexes as *Enabled*).
- [ ] Optional tuning on the API: `COMMUNITY_POSTS_PER_HOUR` (default 5), `COMMUNITY_REPORTS_TO_HIDE` (default 3).
- **Check:**
  - [ ] `/healthz` shows **Shared community** in green.
  - [ ] Signed in, post to a circle, and it appears in a private window too.
  - [ ] A post containing a phone number is refused.
  - [ ] Delete your test post.
- **Rotating the key:** create a new key, update `FIREBASE_SERVICE_ACCOUNT`, redeploy, then delete the old key in the console.

---

## 4. Permanent creative library (optional, Blaze plan)

Switches on: signed-in people's **uploads, saved lyrics/stories and a copy of new artwork kept permanently** in Firebase Storage. Without it, these live on the API, which Render's free plan wipes on every deploy or restart.

- [ ] **Upgrade to Blaze:** Firebase console → ⚙ → *Usage and billing → Modify plan → Blaze*. It's pay-as-you-go with a no-cost tier (5 GB stored, 1 GB/day downloaded at the time of writing).
- [ ] **Set a budget alert first:** Google Cloud console → *Billing → Budgets & alerts*, e.g. ₹500/month with emails at 50%, 90% and 100%.
- [ ] **Storage → Get started:** production mode, same region as Firestore if offered.
- [ ] **Storage rules:** publish [`storage.rules`](storage.rules) (`npx firebase-tools@14 deploy --only storage --project <project-id>`, or paste into *Storage → Rules*).
- [ ] **Render → `manasika-wellness`:** set `VITE_FIREBASE_STORAGE_BUCKET` to the bucket shown in *Storage* (e.g. `manasika.firebasestorage.app`), then redeploy with a cleared build cache.
- **Check:** signed in, open *Creative Space → My Stories*. The library should say "Kept permanently in your account". Upload a file, then log in on another device and see it there.

---

## 5. Render settings to double-check

- [ ] `manasika-media-api` → `CREATIVE_MEDIA_ALLOWED_ORIGINS` = the exact site origin(s), comma-separated, no trailing slash, e.g. `https://manasika-wellness.onrender.com`. Add any custom domain.
- [ ] `manasika-wellness` → `VITE_CREATIVE_MEDIA_API_URL` = the API URL (already in `render.yaml`).
- [ ] `MEDIA_SESSION_SECRET` exists on the API (the Blueprint generates it). **Never change it casually:** it signs every session, so changing it signs everyone out of their guest archives.
- [ ] `TRUST_PROXY=true` on the API (already in `render.yaml`) so per-IP limits see real visitors.
- [ ] Custom domain (optional): add it on the static site in Render, then add it to **Firebase authorized domains**, **`CREATIVE_MEDIA_ALLOWED_ORIGINS`** and the Google OAuth consent screen's domains.
- [ ] Persistent API storage (optional, paid): to keep guests' creative files too, move the API to a paid instance with a disk at `/app/data` (see README → Deployment).

---

## 6. Release

- [ ] Review `dev` and approve merging it into `main`. Render deploys `main`.
- [ ] After the deploy: open `/healthz` (all green), then run `npm run verify:deployment`.
- [ ] Smoke test on a phone: landing page, sign up, check in, Companion message, artwork, community post, switch to हिन्दी.

---

## 7. Nice to have later

- [ ] **Firebase App Check** (reCAPTCHA Enterprise) to stop scripted abuse of the Firebase APIs. Needs a small code change to initialise App Check.
- [ ] **Error monitoring** (e.g. Sentry) for the frontend and API.
- [ ] **Uptime monitoring** on `/healthz?format=json` (it returns 503 if the database is down).
- [ ] **GitHub branch protection** on `main`: require the *Validate Manasika deployment* check before merging.
- [ ] **Privacy policy and terms** pages, linked from the footer and the Google consent screen.
