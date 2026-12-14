// Account settings: name, password, sign out and deleting an account with all its data.
import { test, expect } from "@playwright/test";
import { signUpThroughUi, useFirebaseEmulators } from "../fixtures/firebase.mjs";

async function openAccountTab(page, isMobile) {
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(".profile-card").click();
  const dialog = page.getByRole("dialog", { name: "Your preferences" });
  await dialog.getByRole("button", { name: "Account", exact: true }).click();
  return dialog;
}

test.beforeEach(async ({ page }) => { await useFirebaseEmulators(page); });

test("change the display name and password", async ({ page, isMobile, browser }) => {
  const account = await signUpThroughUi(page);
  const dialog = await openAccountTab(page, isMobile);
  await expect(dialog.getByText(account.email)).toBeVisible();

  await dialog.getByLabel("Display name").fill("Asha R");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Name updated.")).toBeVisible();

  await dialog.getByRole("button", { name: /Change password/ }).click();
  await dialog.getByLabel("Current password").fill("wrong-password-1");
  await dialog.getByLabel("New password").fill("brand-new-pass-9");
  await dialog.getByRole("button", { name: "Update password" }).click();
  await expect(dialog.getByRole("alert")).toContainText("don’t match");
  await dialog.getByLabel("Current password").fill(account.password);
  await dialog.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText("Password changed.")).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await useFirebaseEmulators(other);
  await other.goto("/signin");
  await other.getByLabel("Email").fill(account.email);
  await other.getByLabel("Password", { exact: true }).fill("brand-new-pass-9");
  await other.getByRole("button", { name: "Log in" }).click();
  await expect(other).toHaveURL(/\/space$/);
});

test("deleting the account removes it, its synced data and its archive", async ({ page, isMobile, request }) => {
  const account = await signUpThroughUi(page);
  await page.locator(".mood-hero-card").getByRole("button", { name: "Good" }).click();
  // The first sync finishes in the background; wait for it.
  const owner = () => page.evaluate(() => JSON.parse(localStorage.getItem("manasika.sync.owner.v1") ?? '""'));
  await expect.poll(owner, { timeout: 15_000 }).not.toBe("");
  const uid = await owner();
  // Wait until the check-in reached Firestore.
  const stateUrl = `http://127.0.0.1:8085/v1/projects/demo-manasika/databases/(default)/documents/users/${uid}/state`;
  const admin = { Authorization: "Bearer owner" };
  await expect.poll(async () => ((await (await request.get(stateUrl, { headers: admin })).json()).documents ?? []).length).toBeGreaterThan(0);

  const dialog = await openAccountTab(page, isMobile);
  await dialog.getByRole("button", { name: "Delete my account…" }).click();
  await dialog.getByLabel("Current password").fill(account.password);
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("dialog", { name: "Delete your account?" }).getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("Your account and its data have been deleted.")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  // Firestore data is gone, and the email can no longer log in.
  expect(((await (await request.get(stateUrl, { headers: admin })).json()).documents ?? []).length).toBe(0);
  await page.goto("/signin");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toContainText("don’t match");
  // Nothing personal is left on the device.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("manasika.checkins.v1") ?? "[]").length)).toBe(0);
});

test("the archive endpoint refuses to delete without a valid sign-in", async ({ request }) => {
  expect((await request.delete("/api/creative/account")).status()).toBe(401);
  expect((await request.delete("/api/creative/account", { headers: { "X-Firebase-Token": "forged.token.value" } })).status()).toBe(401);
});
