// Scenarios and Discover: real content, per-choice feedback, article URLs and search.
import { test, expect } from "@playwright/test";

test("scenarios: each step is a new scenario with feedback for the chosen answer", async ({ page }) => {
  await page.goto("/scenarios");
  const firstTitle = await page.locator(".scenario-context h2").innerText();
  await page.getByRole("radio").nth(3).click();
  await expect(page.locator(".scenario-feedback")).toContainText("Absolute words like");
  await page.getByRole("radio").nth(0).click();
  await expect(page.locator(".scenario-feedback")).toContainText("Acknowledging their feelings");
  await page.getByRole("button", { name: "Next scenario" }).click();
  await expect(page.locator(".scenario-context h2")).not.toHaveText(firstTitle);
  for (let step = 2; step <= 6; step += 1) {
    await page.getByRole("radio").first().click();
    await page.getByRole("button", { name: step === 6 ? "See summary" : "Next scenario" }).click();
  }
  await expect(page.getByRole("heading", { name: /You practised 6 different moments/ })).toBeVisible();
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.locator(".scenario-context h2")).toHaveText(firstTitle);
});

test("discover: unique articles, synonym search, article URL and Back", async ({ page }) => {
  await page.goto("/discover");
  await page.getByPlaceholder(/Search a topic/).fill("can't sleep");
  await expect(page.locator(".topic-card")).toHaveCount(1);
  await expect(page.locator(".topic-card h2")).toHaveText("Sleep and the Student Mind");
  await page.getByPlaceholder(/Search a topic/).fill("");
  for (const query of ["anxiety", "stress", "lonely"]) {
    await page.getByPlaceholder(/Search a topic/).fill(query);
    expect(await page.locator(".topic-card").count(), query).toBeGreaterThan(0);
  }
  await page.getByPlaceholder(/Search a topic/).fill("exam");
  await page.locator(".topic-card", { hasText: "Exam Stress" }).getByRole("button").click();
  await expect(page).toHaveURL(/\/discover\?topic=exam-stress$/);
  await expect(page.locator(".article h1")).toHaveText("Exam Stress");
  const examBody = await page.locator(".article > p").nth(1).innerText();
  await page.goBack();
  await expect(page.locator(".topic-grid")).toBeVisible();
  await page.goto("/discover?topic=loneliness");
  await expect(page.locator(".article h1")).toHaveText("Loneliness");
  expect(await page.locator(".article > p").nth(1).innerText()).not.toBe(examBody);
});
