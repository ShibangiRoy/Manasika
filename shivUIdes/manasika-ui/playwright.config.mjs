// UI smoke tests: serves the production build through the real API server (so the
// Content-Security-Policy and other headers apply) and clicks through every section.
import { defineConfig, devices } from "@playwright/test";

const port = 4310;

export default defineConfig({
  testDir: "./tests/ui",
  timeout: 120_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  // PW_CHANNEL=chrome uses an installed Google Chrome instead of Playwright's downloaded Chromium.
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure", ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node server.mjs",
    url: `http://127.0.0.1:${port}/healthz`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      PORT: String(port),
      HOST: "127.0.0.1",
      MANASIKA_MEDIA_DATA_DIR: "./.tmp-ui-test-data",
      MEDIA_SESSION_SECRET: "ui-test-secret",
      MODERATION_MODEL: "off",
      GROQ_API_KEY: "", COMPANION_GROQ_API_KEY: "", CLOUDFLARE_API_TOKEN: "", CLOUDFLARE_ACCOUNT_ID: "",
      CREATIVE_MEDIA_ALLOWED_ORIGINS: `http://127.0.0.1:${port}`,
    },
  },
});
