// My Space, Mood Journey and Reflection: data is never lost, saves are honest, deletes can be undone.
import { test, expect } from "@playwright/test";

const checkIns = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("manasika.checkins.v1") || "[]"));

test("a mood tap on My Space keeps today's tags and note", async ({ page }) => {
  await page.goto("/mood");
  await page.locator(".mood-picker button", { hasText: "Okay" }).click();
  await page.locator(".tag-question").getByRole("button", { name: "Anxious" }).click();
  await page.getByPlaceholder("What might be contributing to this feeling?").fill("Big test on Friday");
  await page.getByRole("button", { name: "Save today’s check-in" }).click();
  await expect(page.getByRole("status").filter({ hasText: "check-in is saved" })).toBeVisible();

  await page.goto("/space");
  await page.locator(".mood-picker button", { hasText: "Good" }).click();
  await expect.poll(async () => (await checkIns(page)).at(-1)?.mood).toBe(1);
  const today = (await checkIns(page)).at(-1);
  expect(today.tags).toContain("Anxious");
  expect(today.note).toBe("Big test on Friday");
});

test("reflections: saving confirms, deleting can be undone", async ({ page }) => {
  await page.goto("/reflection");
  await page.locator(".reflection-page textarea, textarea").first().fill("Today I noticed I need more rest.");
  await page.getByRole("button", { name: /Save entry/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Reflection saved" })).toBeVisible();
  const entry = page.getByText("Today I noticed I need more rest.").last();
  await expect(entry).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).first().click();
  await expect(page.getByText("Today I noticed I need more rest.")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Today I noticed I need more rest.").last()).toBeVisible();
});

test("My Space continues the article you started", async ({ page }) => {
  await page.goto("/discover?topic=burnout");
  await expect(page.locator(".article h1")).toHaveText("Burnout");
  await page.goto("/space");
  const card = page.locator(".recommend-card.lavender");
  await expect(card).toContainText("Continue learning");
  await expect(card).toContainText("Burnout");
  await card.click();
  await expect(page).toHaveURL(/\/discover\?topic=burnout$/);
  await expect(page.locator(".article h1")).toHaveText("Burnout");
});
