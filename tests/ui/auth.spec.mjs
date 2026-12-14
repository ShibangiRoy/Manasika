// Accounts: sign up, log in, log out, password reset and guest mode, against the Firebase Auth emulator.
import { test, expect } from "@playwright/test";
import { signUpThroughUi, uniqueEmail, useFirebaseEmulators } from "../fixtures/firebase.mjs";

async function openAccountArea(page, isMobile) {
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
}

test("without a Firebase config, sign-in explains that accounts are off and guests carry on", async ({ page }) => {
  await page.goto("/");
  await page.locator(".landing-actions").getByRole("button", { name: "Sign in" }).or(page.getByRole("button", { name: "Open menu" })).first().click();
  if (await page.locator("#landing-mobile-menu").isVisible()) await page.locator("#landing-mobile-menu").getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await expect(page.getByRole("heading", { name: "Accounts are coming soon" })).toBeVisible();
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/space$/);
});

test.describe("with Firebase", () => {
  test.beforeEach(async ({ page }) => { await useFirebaseEmulators(page); });

  test("sign up, stay signed in after a reload, then sign out", async ({ page, isMobile }) => {
    const { email } = await signUpThroughUi(page);
    await expect(page.getByText(/We sent a link to .* to confirm your address/)).toBeVisible();
    await openAccountArea(page, isMobile);
    await expect(page.locator(".profile-card")).toContainText(email);
    await expect(page.locator(".profile-card")).toContainText("Asha");
    await page.reload();
    await openAccountArea(page, isMobile);
    await expect(page.locator(".profile-card")).toContainText(email);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByText("You’ve signed out.")).toBeVisible();
    if (isMobile && !(await page.locator(".sidebar-open").count())) await openAccountArea(page, isMobile);
    await expect(page.getByRole("button", { name: /Sign in or create an account/ })).toBeVisible();
  });

  test("log in with the right password, with friendly errors for the wrong one", async ({ page, browser }) => {
    const account = { email: uniqueEmail(), password: "quiet-hills-77" };
    const setup = await browser.newPage();
    await useFirebaseEmulators(setup);
    await signUpThroughUi(setup, account);
    await setup.close();

    await page.goto("/signin");
    // Inline validation before anything is sent.
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText("Enter your email address.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");

    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert")).toContainText("That email and password don’t match");

    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/space$/);
  });

  test("returns to the page that asked for sign-in", async ({ page, browser }) => {
    const account = { email: uniqueEmail(), password: "soft-light-31" };
    const setup = await browser.newPage();
    await useFirebaseEmulators(setup);
    await signUpThroughUi(setup, account);
    await setup.close();

    await page.goto("/signin?next=%2Fgrowth");
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/growth$/);
    // Outside URLs are never followed.
    await page.goto("/signin?next=https%3A%2F%2Fexample.com");
    await expect(page).toHaveURL(/\/space$/);
  });

  test("sign-up checks the password length and existing accounts", async ({ page, browser }) => {
    const existing = { email: uniqueEmail(), password: "steady-tide-58" };
    const setup = await browser.newPage();
    await useFirebaseEmulators(setup);
    await signUpThroughUi(setup, existing);
    await setup.close();

    await page.goto("/signin?mode=signup");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

    await page.getByLabel("Email").fill(existing.email);
    await page.getByLabel("Password", { exact: true }).fill("another-pass-1");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("alert")).toContainText("There’s already an account with this email");
  });

  test("password reset confirms without revealing whether the account exists", async ({ page }) => {
    await page.goto("/signin");
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/mode=reset/);
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
    await page.getByLabel("Email").fill(uniqueEmail("nobody"));
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("status").filter({ hasText: "a reset link is on its way" })).toBeVisible();
    await page.getByRole("button", { name: "Back to log in" }).click();
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });
});

test.describe("account archive", () => {
  test("artwork made as a guest moves into the account and appears on another device", async ({ page, browser }) => {
    await useFirebaseEmulators(page);
    // As a guest, make something.
    await page.goto("/creative");
    await expect(page.getByRole("button", { name: "Create artwork" })).toBeEnabled({ timeout: 20_000 });
    await page.getByLabel("Describe the artwork you’d like").fill("A quiet library corner with warm lamps and rain on the window, gouache");
    await page.getByRole("button", { name: "Create artwork" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Your artwork is ready" })).toBeVisible({ timeout: 20_000 });

    // Sign up on this device: the guest archive becomes the account's.
    const account = await signUpThroughUi(page);
    await page.goto("/creative");
    await expect(page.locator(".creative-gallery img")).toHaveCount(1, { timeout: 20_000 });

    // A second device sees the same archive after logging in.
    const other = await (await browser.newContext()).newPage();
    await useFirebaseEmulators(other);
    await other.goto("/signin?next=%2Fcreative");
    await other.getByLabel("Email").fill(account.email);
    await other.getByLabel("Password", { exact: true }).fill(account.password);
    await other.getByRole("button", { name: "Log in" }).click();
    await expect(other).toHaveURL(/\/creative$/);
    await expect(other.locator(".creative-gallery img")).toHaveCount(1, { timeout: 20_000 });

    // Signing out switches back to an empty guest archive.
    await other.goto("/space");
    if (await other.getByRole("button", { name: "Open menu" }).isVisible()) await other.getByRole("button", { name: "Open menu" }).click();
    await other.getByRole("button", { name: "Sign out" }).click();
    await expect(other.getByText("You’ve signed out.")).toBeVisible();
    await other.goto("/creative");
    await expect(other.getByText("Your gallery is waiting")).toBeVisible({ timeout: 20_000 });
  });
});
