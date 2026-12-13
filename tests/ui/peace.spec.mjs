// Peace Corner: practices actually run, and breathing text and circle stay in sync.
import { test, expect } from "@playwright/test";

test("breathing: words and circle change together on a 4-second rhythm", async ({ page }) => {
  await page.clock.install();
  await page.goto("/peace");
  const orb = page.locator(".breathing-orb");
  await page.getByRole("button", { name: "Begin breathing" }).click();
  await page.clock.runFor(1_000);
  await expect(orb.locator("b")).toHaveText("Breathe in");
  await expect(orb).toHaveAttribute("style", /--breath-scale: 1\.32/);
  await page.clock.runFor(4_000);
  await expect(orb.locator("b")).toHaveText("Hold gently");
  await page.clock.runFor(4_000);
  await expect(orb.locator("b")).toHaveText("Breathe out");
  await expect(orb).toHaveAttribute("style", /--breath-scale: 0\.82/);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
});

test("body scan: guided steps advance and the practice finishes", async ({ page }) => {
  await page.clock.install();
  await page.goto("/peace");
  await page.getByRole("button", { name: "Body scan" }).click();
  await page.getByRole("button", { name: "Start guided practice" }).click();
  await page.clock.runFor(2_000);
  await expect(page.locator(".practice-copy h2")).toContainText("Sit or lie comfortably");
  await page.clock.runFor(30_000);
  await expect(page.locator(".practice-copy h2")).toContainText("Notice your breath");
  await expect(page.locator(".practice-copy > p")).toContainText("Step 2 of 10");
  await page.clock.runFor(5 * 60_000);
  await expect(page.locator(".practice-copy h2")).toContainText("Take a moment before you move on");
  await expect(page.getByRole("button", { name: "Begin again" })).toBeVisible();
});

test("grounding: steps through all five senses and can restart", async ({ page }) => {
  await page.goto("/peace");
  await page.getByRole("button", { name: "5–4–3–2–1 grounding" }).click();
  for (let i = 0; i < 4; i += 1) await page.getByRole("button", { name: "Next sense" }).click();
  await page.getByRole("button", { name: "Complete practice" }).click();
  await expect(page.locator(".practice-copy h2")).toHaveText("You’re here, in this moment.");
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.locator(".practice-copy h2")).toHaveText("Notice five things you can see.");
});

test("more ways to rest open the right practice with honest durations", async ({ page }) => {
  await page.goto("/peace");
  const bedtime = page.locator(".peace-library button", { hasText: "Bedtime wind-down" });
  await expect(bedtime).toContainText("8 min");
  await bedtime.click();
  await expect(page.locator(".practice-copy")).toContainText("Bedtime wind-down · 8 min");
});
