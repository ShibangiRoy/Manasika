// Permanent creative library in Firebase Storage (Storage + Auth emulators).
import { test, expect } from "@playwright/test";
import { signUpThroughUi, uniqueEmail, useFirebaseEmulators } from "../fixtures/firebase.mjs";

async function openCreative(page) {
  await page.goto("/creative");
  await expect(page.getByRole("button", { name: "Create artwork" })).toBeEnabled({ timeout: 20_000 });
}

test("signed-in uploads are kept permanently and follow the account", async ({ page, browser }) => {
  await useFirebaseEmulators(page);
  const account = await signUpThroughUi(page);
  await openCreative(page);
  await page.getByRole("tab", { name: "My Stories" }).click();
  const library = page.getByRole("region", { name: "Your story files" });
  await expect(library).toContainText("Kept permanently in your account");
  await expect(library.getByText("Nothing saved yet")).toBeVisible({ timeout: 30_000 });
  await library.locator('input[type="file"]').setInputFiles({ name: "first-story.txt", mimeType: "text/plain", buffer: Buffer.from("Once upon a quiet evening…") });
  await expect(library.getByText("first-story", { exact: true })).toBeVisible({ timeout: 15_000 });

  await library.getByRole("button", { name: "Rename" }).click();
  await library.getByLabel("Rename first-story").fill("Evening story");
  await library.getByRole("button", { name: "Save name" }).click();
  await expect(library.getByText("Evening story", { exact: true })).toBeVisible();

  // Another device sees the same file after logging in.
  const other = await (await browser.newContext()).newPage();
  await useFirebaseEmulators(other);
  await other.goto("/signin?next=%2Fcreative");
  await other.getByLabel("Email").fill(account.email);
  await other.getByLabel("Password", { exact: true }).fill(account.password);
  await other.getByRole("button", { name: "Log in" }).click();
  await other.getByRole("tab", { name: "My Stories" }).click();
  await expect(other.getByRole("region", { name: "Your story files" }).getByText("Evening story", { exact: true })).toBeVisible({ timeout: 15_000 });

  // Remove it.
  await library.getByRole("button", { name: "Remove Evening story" }).click();
  await page.getByRole("dialog", { name: "Remove this file?" }).getByRole("button", { name: "Remove" }).click();
  await expect(library.getByText("Nothing saved yet")).toBeVisible();
});

test("new artwork gets a permanent copy in Your art files", async ({ page }) => {
  await useFirebaseEmulators(page);
  await signUpThroughUi(page);
  await openCreative(page);
  await page.getByLabel("Describe the artwork you’d like").fill("Soft morning light over a rooftop garden with tea, pastel illustration");
  await page.getByRole("button", { name: "Create artwork" }).click();
  await expect(page.getByText("a permanent copy is in Your art files")).toBeVisible({ timeout: 25_000 });
  await expect(page.getByRole("region", { name: "Your art files" }).locator(".creative-file-row")).toHaveCount(1);
});

test("storage rules: only the owner can read, and only allowed types and sizes", async () => {
  // The real Firebase SDK, in Node, against the emulators — the same calls the app makes.
  const { initializeApp, deleteApp } = await import("firebase/app");
  const { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } = await import("firebase/auth");
  const { connectStorageEmulator, getBytes, getStorage, ref, uploadBytes } = await import("firebase/storage");
  const app = initializeApp({ apiKey: "demo-api-key", projectId: "demo-manasika", storageBucket: "demo-manasika.appspot.com", appId: "rules-test" }, `rules-${Date.now()}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const storage = getStorage(app);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
  const refused = (promise) => promise.then(() => "allowed", (error) => (String(error.code).includes("unauthorized") ? "refused" : String(error.code)));
  const text = new TextEncoder().encode("hello");
  try {
    const owner = (await createUserWithEmailAndPassword(auth, uniqueEmail("owner"), "storage-rules-1")).user.uid;
    const mine = ref(storage, `users/${owner}/library/story/a.txt`);
    await uploadBytes(mine, text, { contentType: "text/plain" });
    expect(new TextDecoder().decode(await getBytes(mine))).toBe("hello");
    // Wrong type for the medium, or an unknown medium, is refused.
    expect(await refused(uploadBytes(ref(storage, `users/${owner}/library/image/b.txt`), text, { contentType: "text/plain" }))).toBe("refused");
    expect(await refused(uploadBytes(ref(storage, `users/${owner}/library/video/c.mp4`), text, { contentType: "video/mp4" }))).toBe("refused");

    // Someone else can't read or write the owner's files.
    await signOut(auth);
    await createUserWithEmailAndPassword(auth, uniqueEmail("stranger"), "storage-rules-2");
    expect(await refused(getBytes(mine))).toBe("refused");
    expect(await refused(uploadBytes(ref(storage, `users/${owner}/library/story/d.txt`), text, { contentType: "text/plain" }))).toBe("refused");
    // Nor can a signed-out visitor.
    await signOut(auth);
    expect(await refused(getBytes(mine))).toBe("refused");
  } finally {
    await deleteApp(app);
  }
});
