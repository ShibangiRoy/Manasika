// Onboarding: keyboard flow, choices summarised at the end, logo returns home.
import { test, expect } from "@playwright/test";

test("onboarding flow personalises and the logo goes home", async ({ page }) => {
  await page.goto("/welcome");
  await page.getByPlaceholder("Your preferred name").fill("Asha");
  await page.getByPlaceholder("Your preferred name").press("Enter");
  await expect(page.getByRole("heading", { name: "Where would support feel helpful?" })).toBeFocused();
  await page.getByRole("button", { name: "Rest & sleep" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Music" }).click();
  await page.getByRole("button", { name: "Astrology" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  const summary = page.locator(".onboard-summary");
  await expect(summary).toContainText("rest & sleep");
  await expect(summary).toContainText("music");
  await expect(summary).toContainText("astrology");
  await page.getByRole("button", { name: "Enter my space" }).click();
  await expect(page).toHaveURL(/\/space$/);
  await expect(page.locator(".cosmic-widget")).toHaveCount(0);
});

test("onboarding logo returns to the home page", async ({ page }) => {
  await page.goto("/welcome");
  // Desktop shows the logo in the side panel; phones show a compact one above the steps.
  await page.locator(".onboarding .logo:visible").first().click();
  await expect(page).toHaveURL(/\/$/);
});
