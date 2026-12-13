// Student Life focus timer and tasks, My Growth goals and milestones, Find Support script.
import { test, expect } from "@playwright/test";

test("focus timer counts down and switches to a break", async ({ page }) => {
  await page.clock.install();
  await page.goto("/student-life");
  const timer = page.locator(".focus-timer");
  await timer.getByRole("button", { name: "25 / 5 min" }).click();
  await expect(timer.getByRole("timer")).toHaveText("25:00");
  await timer.getByRole("button", { name: "Start focusing" }).click();
  await page.clock.runFor(61_000);
  await expect(timer.getByRole("timer")).toHaveText("23:59");
  // Stop just after the block ends, before the toast's own 4.5 s auto-dismiss runs.
  await page.clock.runFor(23 * 60_000 + 59_000 + 500);
  await expect(page.getByRole("status").filter({ hasText: "Focus block done" })).toBeVisible();
  await expect(timer).toHaveClass(/mode-break/);
  await expect(timer.getByRole("timer")).toHaveText("5:00");
});

test("tasks can be removed and restored with Undo", async ({ page }) => {
  await page.goto("/student-life");
  await page.getByLabel("Add a task").fill("Email my project group");
  await page.getByLabel("Add a task").press("Enter");
  const row = page.locator(".task-list label", { hasText: "Email my project group" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: /Remove/ }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row).toBeVisible();
});

test("goals can be edited and removed; milestones are real moments, not clicks", async ({ page }) => {
  await page.goto("/mood");
  await page.locator(".mood-picker button", { hasText: "Good" }).click();
  await page.getByRole("button", { name: "Save today’s check-in" }).click();
  await page.goto("/growth");
  const goal = page.locator(".goal-list article").first();
  await goal.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Edit goal").fill("Pause before saying yes, even to friends");
  await page.getByLabel("Edit goal").press("Enter");
  await expect(goal.locator("h3")).toHaveText("Pause before saying yes, even to friends");
  await goal.getByRole("button", { name: "Complete goal" }).click();
  await expect(page.locator(".milestone-list")).toContainText("Goal completed");
  await expect(page.locator(".milestone-list")).toContainText("Your first check-in");
  await expect(page.locator(".milestone-list")).not.toContainText("Opened a section");
  await expect(page.locator(".stats-grid")).toContainText("Articles read");
  await page.locator(".goal-list article").nth(1).getByRole("button", { name: "Remove" }).click();
  await expect(page.locator(".goal-list article")).toHaveCount(1);
});

test("Find Support: plan what to say builds an editable script", async ({ page }) => {
  await page.goto("/support");
  await page.getByRole("button", { name: /Plan what to say/ }).click();
  const dialog = page.getByRole("dialog", { name: "Plan what to say" });
  await dialog.getByRole("button", { name: "teacher or mentor" }).click();
  await dialog.getByLabel(/What’s been going on/).fill("I’ve been struggling to keep up with classes");
  await dialog.getByRole("button", { name: "some flexibility with deadlines" }).click();
  const preview = dialog.locator(".support-script-preview");
  await expect(preview).toContainText("Lately, I’ve been struggling to keep up with classes.");
  await expect(preview).toContainText("some flexibility with deadlines");
});
