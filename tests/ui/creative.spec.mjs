// Creative Space end to end, against fake image and text providers (see playwright.config.mjs).
import { test, expect } from "@playwright/test";

// A fake microphone so the recorder can be tested without hardware or a permission prompt.
test.use({
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  permissions: ["microphone"],
});

async function openCreative(page) {
  await page.goto("/creative");
  await expect(page.getByRole("heading", { name: "My Creative Space" })).toBeVisible();
  // The studio connects; generation buttons become usable.
  await expect(page.getByRole("button", { name: "Create artwork" })).toBeEnabled({ timeout: 20_000 });
}

test("art: create artwork from a brief and see it in the gallery", async ({ page }) => {
  await openCreative(page);
  const brief = page.getByLabel("Describe the artwork you’d like");
  await brief.fill("short");
  await expect(page.getByRole("button", { name: "Create artwork" })).toBeDisabled();
  await expect(page.getByText(/at least 20 characters/)).toBeVisible();
  await page.getByRole("button", { name: "Surprise me" }).first().click();
  expect((await brief.inputValue()).length).toBeGreaterThan(20);
  await brief.fill("A calm lake at sunrise with soft mist and pine trees, watercolor style");
  await page.getByRole("button", { name: "Create artwork" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your artwork is ready" })).toBeVisible({ timeout: 20_000 });
  const image = page.locator(".creative-gallery img").first();
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
});

test("music: lyrics render with line breaks and save to the library", async ({ page }) => {
  await openCreative(page);
  await page.getByRole("tab", { name: "My Music" }).click();
  await page.getByLabel("What should the song be about?").fill("A hopeful song about walking home after my last exam");
  await page.getByRole("button", { name: "Write lyrics" }).click();
  const lyrics = page.getByRole("region", { name: "Your lyrics" });
  await expect(lyrics).toContainText("The sky turns pink above the gate");
  expect(await lyrics.locator("br").count()).toBeGreaterThan(0);
  await expect(lyrics).not.toContainText("**");
  await lyrics.getByRole("button", { name: "Save to library" }).click();
  await expect(page.locator(".creative-library")).toContainText("Walking Home");
});

test("stories: generated story never overwrites the draft without asking", async ({ page }) => {
  await openCreative(page);
  await page.getByRole("tab", { name: "My Stories" }).click();
  const draft = page.getByLabel("Your story", { exact: true });
  await draft.fill("My own opening line.");
  await page.getByLabel("Need a spark? Describe a story").fill("Two strangers keep leaving notes in the same library book");
  await page.getByRole("button", { name: "Write a story" }).click();
  const story = page.getByRole("region", { name: "AI story" });
  await expect(story).toContainText("page forty-two");
  await expect(draft).toHaveValue("My own opening line.");
  await story.getByRole("button", { name: "Insert into my story" }).click();
  await expect(draft).toHaveValue(/My own opening line\.\n\n# The Note in the Margin/);
  await story.getByRole("button", { name: "Replace my draft" }).click();
  await expect(page.getByRole("dialog", { name: "Replace your draft?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(draft).toHaveValue(/My own opening line/);
});

test("library: upload, then remove with confirmation", async ({ page }) => {
  await openCreative(page);
  await page.getByRole("tab", { name: "My Stories" }).click();
  await page.locator(".creative-library input[type=file]").setInputFiles({ name: "Notes for chapter one.txt", mimeType: "text/plain", buffer: Buffer.from("A beginning.") });
  const row = page.locator(".creative-file-row", { hasText: "Notes for chapter one" });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: /Remove/ }).click();
  await page.getByRole("dialog", { name: "Remove this file?" }).getByRole("button", { name: "Remove" }).click();
  await expect(row).toBeHidden();
});

test("voice memo: record, play back and save", async ({ page, isMobile }) => {
  test.skip(isMobile, "Recording flow is the same on mobile; covered on desktop.");
  await openCreative(page);
  await page.getByRole("tab", { name: "My Music" }).click();
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.locator(".voice-recorder")).toHaveAttribute("data-state", "recording");
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByLabel("Play back your recording")).toBeVisible();
  await page.getByRole("button", { name: "Save to library" }).click();
  await expect(page.locator(".creative-library")).toContainText("Recording");
});
