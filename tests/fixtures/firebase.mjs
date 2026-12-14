// Points the app at the local Firebase emulators (see playwright.config.mjs).
export const emulatorConfig = {
  apiKey: "demo-api-key",
  authDomain: "demo-manasika.firebaseapp.com",
  projectId: "demo-manasika",
  appId: "1:000000000000:web:demo",
  storageBucket: "demo-manasika.appspot.com",
  emulators: { auth: "http://127.0.0.1:9099", firestore: "127.0.0.1:8085", storage: "127.0.0.1:9199" },
};

export async function useFirebaseEmulators(page) {
  await page.addInitScript((config) => { window.__MANASIKA_FIREBASE__ = config; }, emulatorConfig);
}

export function uniqueEmail(label = "student") {
  return `${label}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** Creates an account through the sign-up form and waits until My Space opens. */
export async function signUpThroughUi(page, { email = uniqueEmail(), password = "calm-river-42", name = "Asha" } = {}) {
  await page.goto("/signin?mode=signup");
  await page.getByLabel(/What should we call you/).fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/space$/);
  return { email, password, name };
}
