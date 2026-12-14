# Manasika screenshots

Taken from the production build using the project's test setup (fake AI providers and the Firebase emulators), so they show the real UI with sample content. Desktop shots are 1440 × 900; mobile shots are from a Pixel 7 viewport.

[← Back to the main README](../../README.md)

## Contents

- [Landing](#landing)
- [Sign in](#sign-in)
- [My Space](#my-space)
- [AI Companion](#ai-companion)
- [Creative Space](#creative-space)
- [Community](#community)
- [Peace Corner](#peace-corner)
- [Cosmic Corner](#cosmic-corner)
- [Find Support](#find-support)
- [हिन्दी (Hindi)](#hindi)
- [API status page](#api-status-page)

## Landing

The first page visitors see: hero, the three pillars with links into the app, and every feature at a glance.

| Desktop | Mobile |
| --- | --- |
| ![Landing page on desktop](landing-desktop.png) | <img src="landing-mobile.png" alt="Landing page on mobile" width="260"> |

## Sign in

Create an account with email or Google, or continue as a guest.

| Desktop | Mobile |
| --- | --- |
| ![Create account on desktop](sign-in-desktop.png) | <img src="sign-in-mobile.png" alt="Create account on mobile" width="260"> |

## My Space

Daily mood check-in, gentle next steps, reading progress and a weekly view.

| Desktop | Mobile |
| --- | --- |
| ![My Space on desktop](my-space-desktop.png) | <img src="my-space-mobile.png" alt="My Space on mobile" width="260"> |

## AI Companion

A supportive chat with crisis and medical safeguards.

| Desktop | Mobile |
| --- | --- |
| ![AI Companion on desktop](companion-desktop.png) | <img src="companion-mobile.png" alt="AI Companion on mobile" width="260"> |

## Creative Space

My Art, My Music and My Stories, with a gallery and a private library.

| Desktop | Mobile |
| --- | --- |
| ![Creative Space on desktop](creative-desktop.png) | <img src="creative-mobile.png" alt="Creative Space on mobile" width="260"> |

## Community

Moderated circles. Anyone can read; signed-in people can share.

| Desktop | Mobile |
| --- | --- |
| ![Community on desktop](community-desktop.png) | <img src="community-mobile.png" alt="Community on mobile" width="260"> |

## Peace Corner

Breathing, grounding and guided practices.

| Desktop | Mobile |
| --- | --- |
| ![Peace Corner on desktop](peace-desktop.png) | <img src="peace-mobile.png" alt="Peace Corner on mobile" width="260"> |

## Cosmic Corner

Optional, playful self-reflection.

| Desktop | Mobile |
| --- | --- |
| ![Cosmic Corner on desktop](cosmic-desktop.png) | <img src="cosmic-mobile.png" alt="Cosmic Corner on mobile" width="260"> |

## Find Support

Verified Indian helplines and campus counselling.

| Desktop | Mobile |
| --- | --- |
| ![Find Support on desktop](support-desktop.png) | <img src="support-mobile.png" alt="Find Support on mobile" width="260"> |

<h2 id="hindi">हिन्दी (Hindi)</h2>

My Space with the interface switched to Hindi.

| Desktop | Mobile |
| --- | --- |
| ![My Space in Hindi on desktop](hindi-desktop.png) | <img src="hindi-mobile.png" alt="My Space in Hindi on mobile" width="260"> |

## API status page

`/healthz` in a browser: uptime, version, database check, and which features are switched on. Scripts get JSON from `/healthz?format=json`.

![API status page](healthz-desktop.png)

## Updating these screenshots

Run a Playwright script against the production build (`npm run build`, then the servers in [`playwright.config.mjs`](../../playwright.config.mjs) start automatically) that visits each page and saves `docs/screenshots/<page>-<desktop|mobile>.png`. Shrink mobile shots to 430 px wide (`sips --resampleWidth 430 *-mobile.png` on macOS) to keep the repository light.
