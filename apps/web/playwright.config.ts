import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

// End-to-end checks of the demo journey: keyboard access and a11y scan (NFR-02), desktop and
// mobile layout (NFR-01) and lab performance budgets (NFR-03).
// Runs against a production build (`npm run build` first) and a real Learning API.
const repoRoot = path.resolve(__dirname, "../..");
const webPort = 13000;
const apiPort = 18081;
const oidcPort = 18090;
// Lets a machine with a preinstalled Chromium skip `playwright install`.
const launchOptions = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
  : {};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    trace: "off",
    locale: "pl-PL",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], launchOptions },
    },
    {
      // NFR-01: the browser layout on a phone stays supported (desktop-first, mobile web in v1).
      name: "mobile",
      use: { ...devices["Pixel 7"], launchOptions },
    },
  ],
  webServer: [
    {
      // Test-only identity provider so the login flow runs end to end without ZITADEL.
      command: "node e2e/mock-oidc.mjs",
      env: { MOCK_OIDC_PORT: String(oidcPort) },
      url: `http://127.0.0.1:${oidcPort}/healthz`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: "go run ./services/learning-api/cmd/server",
      cwd: repoRoot,
      env: { LEARNING_API_ADDR: `127.0.0.1:${apiPort}`, CONTENT_PACKAGES_DIR: path.join(repoRoot, "content/packages") },
      url: `http://127.0.0.1:${apiPort}/readyz`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npm run start -- --hostname 127.0.0.1 --port ${webPort}`,
      env: {
        LEARNING_API_BASE_URL: `http://127.0.0.1:${apiPort}`,
        FEEDBACK_OPS_API_BASE_URL: "http://127.0.0.1:9",
        PROGRESS_API_BASE_URL: "http://127.0.0.1:9",
        OIDC_ISSUER: `http://127.0.0.1:${oidcPort}`,
        OIDC_CLIENT_ID: "e2e-client",
        OIDC_REDIRECT_URI: `http://127.0.0.1:${webPort}/api/auth/callback/zitadel`,
        SESSION_SECRET: "e2e-only-session-secret-not-used-anywhere-else",
      },
      url: `http://127.0.0.1:${webPort}/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
