// Settings: preferences are stored and actually change the app.
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

async function openSettings(page, isMobile) {
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(".profile-card").click();
  return page.getByRole("dialog", { name: "Your preferences" });
}

test("turning off Cosmic Corner hides it everywhere and can be undone", async ({ page, isMobile }) => {
  await page.goto("/space");
  const settings = await openSettings(page, isMobile);
  // The checkbox is visually replaced by a styled track; click the row like a user would.
  await settings.locator(".setting-row", { hasText: "Cosmic Corner" }).click();
  await expect(settings.getByRole("switch").first()).not.toBeChecked();
  await settings.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".side-nav a", { hasText: "Cosmic Corner" })).toHaveCount(0);
  await expect(page.locator(".cosmic-widget")).toHaveCount(0);
  await page.goto("/cosmic/tarot");
  await expect(page.getByRole("heading", { name: "Cosmic Corner is turned off" })).toBeVisible();
  await page.getByRole("button", { name: "Turn Cosmic Corner on" }).click();
  await expect(page.locator(".cosmic-subpage")).toBeVisible();
  await page.reload();
  await expect(page.locator(".cosmic-subpage")).toBeVisible();
});

test("daily reminder is stored and shows once when due", async ({ page, isMobile }) => {
  await page.clock.install({ time: new Date("2026-12-14T19:58:00") });
  await page.goto("/space");
  const settings = await openSettings(page, isMobile);
  await settings.getByRole("button", { name: "Reminders" }).click();
  await settings.locator(".setting-row", { hasText: "Daily check-in reminder" }).click();
  await expect(settings.getByRole("switch")).toBeChecked();
  await settings.getByLabel("Reminder time").fill("20:00");
  await settings.getByRole("button", { name: "Done" }).click();
  // The reminder checks every 30 s and is due at 20:00 (2 min in); stop before its toast auto-dismisses.
  await page.clock.runFor(2 * 60_000 + 2_000);
  await expect(page.getByRole("status").filter({ hasText: "how are you feeling today" })).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("manasika.preferences.v1")));
  expect(stored).toMatchObject({ reminderEnabled: true, reminderTime: "20:00", lastReminder: "2026-12-14" });
});

test("export includes everything Manasika stores in this browser", async ({ page, isMobile }) => {
  await page.goto("/student-life");
  await page.goto("/space");
  const settings = await openSettings(page, isMobile);
  await settings.getByRole("button", { name: "Privacy & data" }).click();
  const download = page.waitForEvent("download");
  await settings.getByRole("button", { name: "Export my data" }).click();
  const file = await (await download).path();
  const data = JSON.parse(readFileSync(file, "utf8"));
  expect(Object.keys(data)).toContain("manasika.student.tasks.v1");
});

test("contact form prepares an email instead of assuming Gmail", async ({ page }) => {
  await page.goto("/contact");
  const open = page.getByRole("button", { name: "Open in my email app" });
  await expect(open).toBeDisabled();
  await page.getByLabel("Message").fill("I love the Peace Corner breathing exercise!");
  await expect(open).toBeEnabled();
  const gmail = page.getByRole("link", { name: "Use Gmail" });
  await expect(gmail).toHaveAttribute("href", /body=I%20love%20the%20Peace%20Corner/);
});

test("switching to Hindi translates the app, sets html lang and is remembered", async ({ page, isMobile }) => {
  await page.goto("/space");
  const settings = await openSettings(page, isMobile);
  await settings.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  // The open dialog re-renders in Hindi.
  await expect(page.getByRole("dialog", { name: "आपकी पसंद" })).toBeVisible();
  await page.getByRole("button", { name: "हो गया" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("आपकी जगह में स्वागत है।");
  await expect(page).toHaveTitle(/मेरी जगह/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("button", { name: "बहुत अच्छा" })).toBeVisible();
  // Switch back from the landing page toggle.
  await page.goto("/");
  if (isMobile) await page.getByRole("button", { name: "मेन्यू खोलें" }).click();
  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your past shaped you.");
});
