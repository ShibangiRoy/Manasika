# Changelog

All notable changes to Manasika are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Everything merged into `dev` since 1.0.0. It will ship together as 2.0.0.

### Added

- **Accounts (optional, Firebase):** sign up and log in with email/password or Google, email verification, password reset, and "continue as guest". The sidebar shows the account, and there's a sign-out button. ([#67](https://github.com/ShibangiRoy/Manasika/pull/67))
- **Sync across devices:** personal data syncs live to Firestore across tabs and devices, with offline queueing. On the first sign-in on a device, guest data can be brought into the account. ([#68](https://github.com/ShibangiRoy/Manasika/pull/68))
- **Account settings:** change display name, email and password; delete the account, which removes all of its data everywhere. ([#69](https://github.com/ShibangiRoy/Manasika/pull/69))
- **Shared, moderated community:** anyone can read; signed-in people post to circles. Posts pass crisis checks, contact-detail filtering and moderation before publishing, and reports hide posts. ([#70](https://github.com/ShibangiRoy/Manasika/pull/70))
- **Permanent creative library** in Firebase Storage for signed-in people (optional, Blaze plan). ([#71](https://github.com/ShibangiRoy/Manasika/pull/71))
- **Hindi** interface for the main flows, a language switch, Devanagari fonts, and Hindi/Hinglish crisis detection. ([#66](https://github.com/ShibangiRoy/Manasika/pull/66))
- **Real URLs** for every section: Back, refresh and deep links work. Also focus management, a skip link and route announcements. ([#51](https://github.com/ShibangiRoy/Manasika/pull/51))
- **Motion:** page transitions (View Transitions API), staggered entrances and micro-interactions, all respecting reduced motion. ([#52](https://github.com/ShibangiRoy/Manasika/pull/52))
- **Feedback:** toasts and accessible confirm dialogs replace browser alerts. ([#53](https://github.com/ShibangiRoy/Manasika/pull/53))
- **AI Companion:** conversation memory within the session, a typing indicator, rich replies and real error states. ([#56](https://github.com/ShibangiRoy/Manasika/pull/56))
- **Discover and Scenarios:** 16 real articles with search and topic links, several scenarios with per-choice feedback. ([#58](https://github.com/ShibangiRoy/Manasika/pull/58))
- **Peace Corner:** guided practices that actually run, breathing in sync, soft chimes. ([#60](https://github.com/ShibangiRoy/Manasika/pull/60))
- **Student Life, My Growth and Find Support:** a focus/break timer with notifications, stable tasks, milestones from real activity, and a "plan what to say" helper. ([#61](https://github.com/ShibangiRoy/Manasika/pull/61))
- **Settings:** working daily reminders, a Cosmic Corner toggle, data export, and a contact form. ([#62](https://github.com/ShibangiRoy/Manasika/pull/62))
- **API status page** at `/healthz`: shows uptime, version, a database check and which features are switched on. Scripts can get JSON.
- `TODO.md`: a setup checklist for connecting Firebase and the other services. `docs/screenshots/` has a gallery of every section.

### Changed

- **Creative Space** rebuilt: fast loading (no 21 MB download), editable briefs and curated suggestions, generated writing that never overwrites drafts, real voice recording, and one upload flow. ([#55](https://github.com/ShibangiRoy/Manasika/pull/55))
- **Cosmic Corner:** the Zodiac atlas loads from a prebuilt index, with proper loading and empty states. ([#57](https://github.com/ShibangiRoy/Manasika/pull/57))
- **My Space, Mood Journey and Reflection:** honest widgets, personalised next steps, undo and confirmations. ([#59](https://github.com/ShibangiRoy/Manasika/pull/59))
- **Faster first load:** fonts no longer block rendering, code is split by section, and the API warm-up is quieter. ([#54](https://github.com/ShibangiRoy/Manasika/pull/54))
- **Design pass:** documented design tokens, a readable type scale (nothing below 11 px), consistent interactive states, and a landing page with motion and links into the app. ([#65](https://github.com/ShibangiRoy/Manasika/pull/65))
- **Onboarding:** animated steps, keyboard flow, and a visible summary of personalisation. ([#64](https://github.com/ShibangiRoy/Manasika/pull/64))
- README rewritten with architecture, user-journey, sequence and data-model diagrams.

### Fixed

- WCAG 2.1 AA on every page, 44 px touch targets, a scroll lock for the mobile menu, and labelled fields. ([#63](https://github.com/ShibangiRoy/Manasika/pull/63))
- The sticky mobile header no longer hides the focused element. The community column no longer overflows on phones.
- `npm ci` failing in CI and the Docker build because of a lockfile missing Linux-only packages. ([#72](https://github.com/ShibangiRoy/Manasika/pull/72))

### Security

- The API verifies Firebase ID tokens itself (RS256 against Google's keys) and keeps zero runtime dependencies.
- Firestore and Storage rules: personal data is owner-only, community posts are read-only from the browser, and keys, shapes, sizes and file types are validated.
- Cross-Origin-Opener-Policy is `same-origin-allow-popups`, so Google sign-in works. The CSP covers the Firebase endpoints.

## [1.0.0] - 2026-12-13

The first deployable release: the repository cleaned up, audited and moved to the root, with the API split into modules.

### Added

- Layered **AI guardrails** for the Companion and Creative Space:
  - crisis and medical checks before any model call
  - model-based moderation
  - grounded retrieval
  - rejection of hallucinated quotes
  - link and phone-number allowlists
  - rate limits and storage quotas
- **Render Blueprint** for the static site and the API, with security headers and a Docker image for the API.
- CI: lint, typecheck, server check, build, unit/API tests with a fake LLM, Docker build, and Playwright on desktop and mobile.
- A deployment-focused README and `.env.example`.

### Changed

- The app moved to the repository root, and the API split into `server/` modules. ([#1](https://github.com/ShibangiRoy/Manasika/pull/1), [#13](https://github.com/ShibangiRoy/Manasika/pull/13))

### Fixed

- All findings from the security and technical audit (issues #2–#12), and broken images across the app. ([#13](https://github.com/ShibangiRoy/Manasika/pull/13))

[Unreleased]: https://github.com/ShibangiRoy/Manasika/compare/main...dev
[1.0.0]: https://github.com/ShibangiRoy/Manasika/pull/13
