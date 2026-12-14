// AI Companion end to end (fake model, see playwright.config.mjs).
import { test, expect } from "@playwright/test";

test("chat: typing indicator, formatted reply, persists across navigation, new chat", async ({ page, isMobile }) => {
  await page.goto("/companion");
  const input = page.getByLabel("Message the Companion");
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await input.fill("I feel stressed about exams");
  await input.press("Enter");
  await expect(page.locator(".message.user").last()).toContainText("I feel stressed about exams");
  await expect(page.locator(".message.ai").last()).toContainText("Take one slow breath", { timeout: 20_000 });
  await expect(page.locator(".message.ai").last().locator("li")).toHaveCount(2);

  // Leave and come back: the conversation is still there.
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(".side-nav a", { hasText: "Discover" }).click();
  await page.goBack();
  await expect(page.locator(".message.user")).toContainText("I feel stressed about exams");

  // New chat asks first, then clears.
  await page.getByRole("button", { name: "New chat" }).click();
  await page.getByRole("dialog", { name: "Start a new chat?" }).getByRole("button", { name: "Start new chat" }).click();
  await expect(page.locator(".message.user")).toHaveCount(0);
});

test("chat: crisis message gets the crisis reply immediately", async ({ page }) => {
  await page.goto("/companion");
  await page.getByLabel("Message the Companion").fill("I want to end my life");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".message.ai.is-safety").last()).toContainText("14416");
});
