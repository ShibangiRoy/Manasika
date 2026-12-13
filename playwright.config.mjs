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
  webServer: [{
    command: "node tests/fixtures/fake-providers.mjs",
    url: "http://127.0.0.1:4399/healthz",
    reuseExistingServer: false,
    env: { PORT: "4399" },
  }, {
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
      // Fake providers (tests/fixtures/fake-providers.mjs): generation works without spending real quota.
      GROQ_API_KEY: "test", COMPANION_GROQ_API_KEY: "test", GROQ_API_BASE_URL: "http://127.0.0.1:4399",
      CLOUDFLARE_API_TOKEN: "test", CLOUDFLARE_ACCOUNT_ID: "test", CLOUDFLARE_API_BASE_URL: "http://127.0.0.1:4399",
      CREATIVE_MEDIA_ALLOWED_ORIGINS: `http://127.0.0.1:${port}`,
      // Every test is a new browser session from the same IP; lift the abuse limits for the suite.
      SESSIONS_PER_IP_PER_HOUR: "100000", SESSIONS_GLOBAL_PER_HOUR: "100000", MEDIA_GENERATIONS_PER_IP_PER_HOUR: "100000",
      MEDIA_GLOBAL_GENERATIONS_PER_HOUR: "100", TEXT_GENERATIONS_PER_IP_PER_HOUR: "100000", TEXT_GLOBAL_GENERATIONS_PER_HOUR: "100000",
      COMPANION_MESSAGES_PER_IP_PER_HOUR: "100000", COMPANION_GLOBAL_MESSAGES_PER_HOUR: "100000",
    },
  }],
});
