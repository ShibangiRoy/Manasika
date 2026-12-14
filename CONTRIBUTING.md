# Contributing to Manasika

Thank you for helping make Manasika better. It's a wellbeing space for students, some of whom may be having a hard time, so we care as much about **safety, privacy and kindness** as about code quality.

## Ways to help

- **Report a bug or suggest an idea:** open an [issue](https://github.com/ShibangiRoy/Manasika/issues). Include steps to reproduce, what you expected, what happened, your browser or device, and a screenshot if it helps.
- **Improve content:** articles, practices, scenarios, prompts or Hindi translations. Plain, warm, non-clinical language is the house style.
- **Fix or build something:** pick an open issue, or open one first for anything larger than a small fix, so we can agree on the approach.
- **Improve accessibility:** keyboard flow, screen-reader labels, contrast and mobile layouts are always welcome.

> **Found a security or safety problem?** For example, a crisis message that doesn't get the crisis reply, a way around moderation, or a data leak. Please **don't open a public issue**. Email the maintainers through the address on the site's *Contact* page with the details. We'll respond as quickly as we can.

## Getting set up

```bash
git clone https://github.com/ShibangiRoy/Manasika.git
cd Manasika
npm ci
cp .env.example .env
npm run server                    # API on :4174 (optional for UI work)
npm run dev -- --port 4173        # UI on :4173
```

You need Node.js 22.14+. Java 11+ is only needed for the Firebase emulators, which account features and the UI tests use. See the README's *Run it locally* section for every option, including running with accounts against the emulators. No provider keys are needed: without them the app falls back gracefully, and the tests use fake providers.

## Branches and pull requests

- **Branch from `dev`** and open your pull request **into `dev`**. `main` is production; maintainers merge `dev` into `main` when a release is approved.
- Name branches by intent: `feat/…`, `fix/…`, `docs/…`, `chore/…`.
- Keep pull requests focused on one change. Describe **what changed and why**, how you tested it, and include screenshots for UI changes (desktop and mobile).
- Link the issue it closes (`Closes #123`).
- CI must pass before merging (see below). A maintainer reviews every PR.

## Before you push

```bash
npm run lint          # oxlint, warnings fail
npm run typecheck     # tsc --noEmit
npm run check:server  # API syntax check
npm test              # unit and API tests
npm run build
npm run test:ui       # Playwright, desktop and mobile (needs Java for the Firebase emulators)
```

Run `npx playwright install chromium` once, or use `PW_CHANNEL=chrome npm run test:ui` with an installed Chrome.

## Code guidelines

- **TypeScript and React 19** in `src/`. Plain dependency-free JavaScript in `server/` and `shared/`. **The API has no npm runtime dependencies; please keep it that way.**
- **Styling** uses the design tokens in `src/styles/base.css` (colour roles, type scale, spacing, radii, elevation) and the motion tokens in `src/styles/motion.css`. Don't add text smaller than `--text-2xs` (11 px).
- **Accessibility is part of "done":**
  - every control is reachable and labelled
  - focus is visible and never hidden
  - touch targets are at least 44 px
  - motion respects `prefers-reduced-motion`
  - the axe tests in `tests/ui/accessibility.spec.mjs` must stay green
- **Every user-facing string** goes through `t()` from `src/lib/i18n.ts`, with a Hindi entry in `src/data/i18n/hi.ts`. `tests/i18n.test.mjs` checks this.
- **New external origins** (APIs, fonts, images) must be added to the Content-Security-Policy in **both** `render.yaml` and `server/routes.mjs`.
- **Data:** guests' data stays in the browser. Saved keys use `useSavedState` with a `manasika.<area>.<name>.v1` key, so they sync automatically for signed-in people. Never send personal data to third parties.
- Prefer small, readable functions and clear names over comments. Comment the *why*, not the *what*.

## Safety rules (please read)

Changes that touch the AI Companion, Creative Space prompts, the community, or anything a struggling person might read need extra care:

- Crisis, medical and prompt-injection rules live in `shared/companionSafety.js`. **If you find a crisis phrasing that isn't caught, add it to `tests/companionSafety.test.mjs`** along with the fix. Add everyday phrasings that must *not* trigger it as well.
- Output guardrails live in `server/guardrails.mjs`. Never let a model's reply reach people without them.
- Only verified helplines may appear (`crisisResources` in `shared/companionSafety.js`). Don't add phone numbers or links elsewhere.
- Manasika never diagnoses, gives medication advice, or presents itself as a crisis service.

## Commit messages

Write the subject in the imperative and say what changes for people, e.g. `Peace Corner: guided practices that run`. Use the body for the *why*, plus anything reviewers should know. Keep unrelated changes in separate commits.

## Changelog

Add a line under **[Unreleased]** in [`CHANGELOG.md`](CHANGELOG.md) for anything people will notice (Added, Changed, Fixed, Security), linking your PR.

## Code of conduct

Be kind, patient and constructive, the same spirit we ask of the community inside the app. Harassment or discrimination of any kind isn't tolerated, in issues, pull requests or anywhere else in the project. Maintainers may remove comments or contributions that break this, and may block repeat offenders.

Thank you for contributing. 💜
