// Account sync (Firestore emulator): live sync across devices, bringing guest data in,
// clearing a shared device on sign-out, and the Firestore security rules.
import { test, expect } from "@playwright/test";
import { signUpThroughUi, uniqueEmail, useFirebaseEmulators } from "../fixtures/firebase.mjs";

async function newDevice(browser) {
  const page = await (await browser.newContext()).newPage();
  await useFirebaseEmulators(page);
  return page;
}

async function logIn(page, { email, password }, next = "/space") {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(new RegExp(`${next}$`));
}

const moodButton = (page, name) => page.locator(".mood-hero-card").getByRole("button", { name });

test("a check-in on one device appears on another, live", async ({ page, browser }) => {
  await useFirebaseEmulators(page);
  const account = await signUpThroughUi(page);
  await moodButton(page, "Good").click();
  await expect(moodButton(page, "Good")).toHaveAttribute("aria-pressed", "true");

  const other = await newDevice(browser);
  await logIn(other, account);
  await expect(moodButton(other, "Good")).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });

  // A change on the first device reaches the second without a reload.
  await moodButton(page, "Okay").click();
  await expect(moodButton(other, "Okay")).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
});

test("guest data can be brought into a new account", async ({ page, browser }) => {
  await useFirebaseEmulators(page);
  await page.goto("/space");
  await moodButton(page, "Low").click();
  const account = await signUpThroughUi(page);
  const dialog = page.getByRole("dialog", { name: "Bring this device’s data into your account?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Bring my data" }).click();
  await expect(moodButton(page, "Low")).toHaveAttribute("aria-pressed", "true");

  const other = await newDevice(browser);
  await logIn(other, account);
  await expect(moodButton(other, "Low")).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
});

test("keeping guest data separate shows the account's data and keeps a local copy", async ({ page, browser }) => {
  const account = { email: uniqueEmail(), password: "gentle-wave-12" };
  const setup = await newDevice(browser);
  await signUpThroughUi(setup, account);
  await setup.close();

  await useFirebaseEmulators(page);
  await page.goto("/space");
  await moodButton(page, "Difficult").click();
  await logIn(page, account);
  await page.getByRole("dialog", { name: "Bring this device’s data into your account?" }).getByRole("button", { name: "Keep it separate" }).click();
  await expect(moodButton(page, "Difficult")).toHaveAttribute("aria-pressed", "false");
  const backup = await page.evaluate(() => localStorage.getItem("manasika.sync.guest-backup.v1"));
  expect(backup).toContain("manasika.checkins.v1");
});

test("signing out removes the account's data from a shared device", async ({ page, isMobile }) => {
  await useFirebaseEmulators(page);
  await signUpThroughUi(page);
  await moodButton(page, "Amazing").click();
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("Your data is safe in your account")).toBeVisible();
  await page.goto("/space");
  await expect(moodButton(page, "Amazing")).toHaveAttribute("aria-pressed", "false");
});

test.describe("security rules", () => {
  const authUrl = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key";
  const docUrl = (uid, key) => `http://127.0.0.1:8085/v1/projects/demo-manasika/databases/(default)/documents/users/${uid}/state/${key}`;
  const body = (json) => ({ fields: { json: { stringValue: json }, updatedAt: { integerValue: "1" } } });

  async function signUp(request) {
    const response = await request.post(authUrl, { data: { email: uniqueEmail("rules"), password: "rules-test-123", returnSecureToken: true } });
    const { idToken, localId } = await response.json();
    return { headers: { Authorization: `Bearer ${idToken}` }, uid: localId };
  }

  test("people read and write only their own data, within limits", async ({ request }) => {
    const owner = await signUp(request);
    const stranger = await signUp(request);
    const mine = docUrl(owner.uid, "manasika.reflections.v1");

    expect((await request.patch(mine, { headers: owner.headers, data: body("[]") })).status()).toBe(200);
    expect((await request.get(mine, { headers: owner.headers })).status()).toBe(200);
    // Someone else, or nobody, can't read or write it.
    expect((await request.get(mine, { headers: stranger.headers })).status()).toBe(403);
    expect((await request.patch(mine, { headers: stranger.headers, data: body("[]") })).status()).toBe(403);
    expect((await request.get(mine)).status()).toBe(403);
    // Wrong shape, oversized values and unexpected keys are refused.
    expect((await request.patch(mine, { headers: owner.headers, data: { fields: { json: { integerValue: "1" }, updatedAt: { integerValue: "1" } } } })).status()).toBe(403);
    expect((await request.patch(mine, { headers: owner.headers, data: body("x".repeat(900_001)) })).status()).toBe(403);
    expect((await request.patch(docUrl(owner.uid, "not-a-manasika-key"), { headers: owner.headers, data: body("[]") })).status()).toBe(403);
    expect((await request.patch(`http://127.0.0.1:8085/v1/projects/demo-manasika/databases/(default)/documents/users/${owner.uid}`, { headers: owner.headers, data: body("{}") })).status()).toBe(403);
  });
});
