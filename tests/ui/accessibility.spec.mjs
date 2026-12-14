// Automated accessibility checks (axe, WCAG 2.1 AA) on every page, desktop and mobile.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = ["/", "/welcome", "/space", "/discover", "/discover?topic=sleep", "/reflection", "/mood", "/scenarios", "/peace", "/student-life", "/creative", "/cosmic", "/cosmic/atlas", "/cosmic/tarot", "/cosmic/graph", "/growth", "/companion", "/support", "/community", "/contact"];

for (const path of pages) {
  test(`no serious accessibility violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.locator("h1").first().waitFor();
    // Let data load and entrance animations finish so contrast is measured at rest.
    await page.waitForTimeout(1_200);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(serious.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
  });
}

test("mobile landing page has a working menu", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The menu button only appears on small screens.");
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.locator("#landing-mobile-menu");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await menu.getByRole("link", { name: "Peace Corner" }).click();
  await expect(page).toHaveURL(/\/peace$/);
});
