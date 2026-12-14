// Cosmic Corner: the zodiac atlas loads its compact index and handles empty searches.
import { test, expect } from "@playwright/test";

test("atlas: notes load, search filters, and no-results offers a reset", async ({ page }) => {
  await page.goto("/cosmic/atlas");
  await expect(page.locator(".cosmic-record-list article h3").first()).toBeVisible({ timeout: 20_000 });
  const search = page.getByLabel("Search astrology notes");
  await search.fill("venus");
  await expect(page.locator(".cosmic-record-list article").first()).toContainText(/venus/i);
  await search.fill("zzzznotfound");
  await expect(page.getByRole("heading", { name: "No notes match" })).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(search).toHaveValue("");
  await expect(page.locator(".cosmic-record-list article h3").first()).toBeVisible();
});

test("atlas downloads the compact index, not the full 10 MB library", async ({ page }) => {
  const requested = [];
  page.on("request", (request) => requested.push(new URL(request.url()).pathname));
  await page.goto("/cosmic/atlas");
  await expect(page.locator(".cosmic-record-list article h3").first()).toBeVisible({ timeout: 20_000 });
  expect(requested).toContain("/data/cosmic/atlas-index.json");
  expect(requested).not.toContain("/data/cosmic/astrology-reference.json");
});
