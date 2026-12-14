// Shared, moderated community (Firestore + Auth emulators).
import { test, expect } from "@playwright/test";
import { signUpThroughUi, uniqueEmail, useFirebaseEmulators } from "../fixtures/firebase.mjs";

/** Letters only: long digit runs would look like phone numbers to the contact-details check. */
const uniqueWord = () => Array.from({ length: 8 }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random() * 26)]).join("");

async function newDevice(browser) {
  const page = await (await browser.newContext()).newPage();
  await useFirebaseEmulators(page);
  return page;
}

async function postAs(page, text, circle = "Creative Corner") {
  await page.goto("/community");
  await page.getByLabel("Choose a circle").selectOption({ label: circle });
  await page.getByLabel("Your post").fill(text);
  await page.getByRole("button", { name: "Share", exact: true }).click();
}

test("guests can read; signed-in people share posts that appear live for everyone", async ({ page, browser }) => {
  const reader = await newDevice(browser);
  await reader.goto("/community");
  await expect(reader.getByRole("heading", { name: "Reading is open to everyone. Log in to share." })).toBeVisible();

  await useFirebaseEmulators(page);
  await signUpThroughUi(page, { name: "Meera" });
  const text = `Finished my first draft today, small win ${uniqueWord()}`;
  await postAs(page, text);
  await expect(page.getByText(/Shared with Creative Corner/)).toBeVisible();
  const mine = page.locator(".community-post", { hasText: text });
  await expect(mine).toContainText("You");

  // The guest sees it without reloading, under the display name only.
  const theirs = reader.locator(".community-post", { hasText: text });
  await expect(theirs).toBeVisible({ timeout: 15_000 });
  await expect(theirs).toContainText("Meera");
  await expect(theirs).not.toContainText("@example.com");

  // The author can delete it, and it disappears for everyone.
  await mine.getByRole("button", { name: "Delete post" }).click();
  await page.getByRole("dialog", { name: "Delete this post?" }).getByRole("button", { name: "Delete" }).click();
  await expect(theirs).toHaveCount(0, { timeout: 15_000 });
});

test("posts with contact details are refused, and crisis messages get support instead of being posted", async ({ page }) => {
  await useFirebaseEmulators(page);
  await signUpThroughUi(page);
  await postAs(page, "message me on insta @someone_123 or 98765 43210");
  await expect(page.getByRole("alert")).toContainText("leave out contact details");

  await page.getByLabel("Your post").fill("I don't want to be alive anymore");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "We didn’t post this" })).toContainText("14416");
  await expect(page.locator(".community-post", { hasText: "alive anymore" })).toHaveCount(0);
});

test("a post reported by three people is hidden", async ({ page, browser }) => {
  await useFirebaseEmulators(page);
  await signUpThroughUi(page);
  const text = `A post that will be reported ${uniqueWord()}`;
  await postAs(page, text, "Soft Starts");
  await expect(page.locator(".community-post", { hasText: text })).toBeVisible();

  for (let reporter = 0; reporter < 3; reporter += 1) {
    const other = await newDevice(browser);
    await signUpThroughUi(other, { email: uniqueEmail(`reporter${reporter}`) });
    await other.goto("/community");
    const post = other.locator(".community-post", { hasText: text });
    await post.getByRole("button", { name: "Report" }).click();
    await other.getByRole("dialog", { name: "Report this post?" }).getByRole("button", { name: "Report" }).click();
    await expect(other.getByText("Thanks for letting us know.")).toBeVisible();
    await other.close();
  }
  await expect(page.locator(".community-post", { hasText: text })).toHaveCount(0, { timeout: 15_000 });
});

test("browsers can't write posts directly, and the API needs a sign-in", async ({ request }) => {
  const signUp = await (await request.post("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key", {
    data: { email: uniqueEmail("direct"), password: "direct-write-1", returnSecureToken: true },
  })).json();
  const direct = await request.post("http://127.0.0.1:8085/v1/projects/demo-manasika/databases/(default)/documents/communityPosts", {
    headers: { Authorization: `Bearer ${signUp.idToken}` },
    data: { fields: { circle: { stringValue: "soft-starts" }, text: { stringValue: "unmoderated" }, hidden: { booleanValue: false } } },
  });
  expect(direct.status()).toBe(403);
  expect((await request.post("/api/community/posts", { data: { circle: "soft-starts", text: "hello" } })).status()).toBe(401);
  expect((await (await request.get("/api/community/status")).json()).enabled).toBe(true);
});

test("deleting an account removes its community posts", async ({ page, browser, isMobile }) => {
  await useFirebaseEmulators(page);
  const account = await signUpThroughUi(page);
  const text = `Posted before leaving ${uniqueWord()}`;
  await postAs(page, text, "Quiet Study Circle");
  await expect(page.locator(".community-post", { hasText: text })).toBeVisible();

  const reader = await newDevice(browser);
  await reader.goto("/community");
  await expect(reader.locator(".community-post", { hasText: text })).toBeVisible({ timeout: 15_000 });

  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator(".profile-card").click();
  const dialog = page.getByRole("dialog", { name: "Your preferences" });
  await dialog.getByRole("button", { name: "Account", exact: true }).click();
  await dialog.getByRole("button", { name: "Delete my account…" }).click();
  await dialog.getByLabel("Current password").fill(account.password);
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("dialog", { name: "Delete your account?" }).getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("Your account and its data have been deleted.")).toBeVisible();
  await expect(reader.locator(".community-post", { hasText: text })).toHaveCount(0, { timeout: 15_000 });
});
