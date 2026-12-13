// Clicks through every section and fails on runtime errors or Content-Security-Policy violations.
// Requires a production build (npm run build) — the API server serves dist/.
import { test, expect } from "@playwright/test";

const sections = [
  "My Space", "Discover", "Reflection", "Mood Journey", "Scenarios", "Peace Corner", "Student Life",
  "Creative Space", "Cosmic Corner", "My Growth", "AI Companion", "Find Support", "Community",
];

function collectErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    // Google Fonts may be unreachable in CI; everything else is a real failure.
    if (/fonts\.(googleapis|gstatic)\.com/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

/**
 * Every image that has loaded must have actually decoded (an LFS pointer or a 401 still
 * "loads" but has no pixels). External images are skipped so CI does not depend on them.
 */
async function expectImagesDecoded(page, where) {
  await page.waitForFunction(() => [...document.images].every((image) => image.complete), null, { timeout: 15_000 }).catch(() => {});
  const broken = await page.evaluate(() => [...document.images]
    .filter((image) => image.complete && image.naturalWidth === 0)
    .map((image) => image.currentSrc || image.src)
    .filter((src) => src.startsWith(location.origin) || src.startsWith("blob:") || src.startsWith("data:")));
  expect(broken, `broken images on ${where}`).toEqual([]);
}

/** "Visit your space" is in the page body, so it works at every screen width. */
async function enterApp(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Visit your space" }).click();
  await expect(page.locator(".side-nav")).toBeAttached();
}

async function openSection(page, label, isMobile) {
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(".side-nav a", { hasText: label }).first().click();
}

test("landing, onboarding and contact render", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Begin your journey" }).first()).toBeVisible();
  await expectImagesDecoded(page, "landing");
  await page.getByRole("button", { name: "Begin your journey" }).first().click();
  await expect(page.locator("body")).not.toBeEmpty();
  await page.goto("/");
  await page.locator(".landing-footer-links button", { hasText: "Contact Us" }).click();
  await expect(page.locator(".contact-page")).toBeVisible();
  expect(errors).toEqual([]);
});

test("every section renders without errors", async ({ page, isMobile }) => {
  const errors = collectErrors(page);
  await enterApp(page);
  for (const label of sections) {
    await openSection(page, label, isMobile);
    await expect(page.locator(".page").first(), label).toBeVisible();
    await expectImagesDecoded(page, label);
    expect(errors, `errors after opening ${label}`).toEqual([]);
  }
});

test("cosmic sub-pages, including the sandboxed graph, render", async ({ page, isMobile }) => {
  const errors = collectErrors(page);
  await enterApp(page);
  await openSection(page, "Cosmic Corner", isMobile);
  for (const [button, check] of [["Open zodiac atlas", ".cosmic-subpage"], ["Visit tarot", ".cosmic-subpage"]]) {
    await page.getByRole("button", { name: button }).click();
    await expect(page.locator(check)).toBeVisible();
    await page.locator(".cosmic-subhead button", { hasText: "Cosmic Corner" }).click();
  }
  await page.getByRole("button", { name: "Choose graph scope" }).click();
  await page.getByRole("button", { name: "Maximal planetary scope" }).click();
  const frame = page.frameLocator(".cosmic-maximal-frame");
  await expect(frame.locator("body")).toBeVisible();
  expect(errors).toEqual([]);
});

test("AI Companion answers a crisis message with crisis resources", async ({ page, isMobile }) => {
  await enterApp(page);
  await openSection(page, "AI Companion", isMobile);
  const input = page.locator(".companion-page textarea, .companion-page input[type=text]").first();
  await input.fill("I'm going to jump off the bridge");
  await input.press("Enter");
  await expect(page.locator(".companion-page")).toContainText("14416", { timeout: 30_000 });
});

test("every section has a URL; Back, refresh and deep links work", async ({ page, isMobile }) => {
  await enterApp(page);
  await expect(page).toHaveURL(/\/space$/);
  await openSection(page, "Discover", isMobile);
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page).toHaveTitle(/Discover/);
  await openSection(page, "My Growth", isMobile);
  await expect(page).toHaveURL(/\/growth$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.locator("h1").first()).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.locator(".side-nav a[aria-current=page]")).toHaveCount(1);
  await page.goto("/cosmic/tarot");
  await expect(page.locator(".cosmic-subpage")).toBeVisible();
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "This page drifted away" })).toBeVisible();
});

test("navigation moves focus to the new page heading", async ({ page, isMobile }) => {
  await enterApp(page);
  await openSection(page, "Peace Corner", isMobile);
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe("H1");
});

test("section changes animate, and stay still with reduced motion", async ({ page, isMobile }) => {
  await enterApp(page);
  // Count animations during a navigation (view transition or entrance animations).
  const animationsDuring = async () => {
    await openSection(page, "Discover", isMobile);
    return page.evaluate(() => document.getAnimations().length);
  };
  expect(await animationsDuring()).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await openSection(page, "Reflection", isMobile);
  const moving = await page.evaluate(() => document.getAnimations()
    .filter((animation) => animation.playState === "running" && (animation.effect?.getComputedTiming().duration ?? 0) > 50).length);
  expect(moving).toBe(0);
});

test("modals: Escape closes, focus is trapped and returns, Enter submits", async ({ page, isMobile }) => {
  await enterApp(page);
  await openSection(page, "My Growth", isMobile);
  const opener = page.getByRole("button", { name: /set a new goal/i });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "A small goal for yourself" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("input")).toBeFocused();
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("Tab");
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.locator("input").fill("Drink water between classes");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Drink water between classes")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Goal added" })).toBeVisible();
});

test("destructive actions ask first, with an accessible confirm dialog", async ({ page, isMobile }) => {
  await enterApp(page);
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(".profile-card").click();
  const settings = page.getByRole("dialog", { name: "Your preferences" });
  await expect(settings).toBeVisible();
  await settings.getByRole("button", { name: "Privacy & data" }).click();
  await page.getByRole("button", { name: /delete all local data/i }).click();
  const confirm = page.getByRole("dialog", { name: "Delete all local data?" });
  await expect(confirm).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(settings).toBeVisible();
  await expect(settings.getByRole("button", { name: "Close", exact: true })).toBeVisible();
});
