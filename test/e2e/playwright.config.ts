import path from "node:path";
import { loadEnvFile } from "node:process";
import { defineConfig, devices } from "@playwright/test";
import { ciRetries } from "../shared/retries.ts";

const rootDir = path.resolve(import.meta.dirname, "../..");

try {
  loadEnvFile(path.join(rootDir, "frontend", ".env"));
  loadEnvFile(path.join(import.meta.dirname, ".env.e2e"));
} catch {}

/**
 * See https://playwright.dev/docs/test-configuration.
 */

export default defineConfig({
  testDir: "./tests",
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry crashes and timeouts on CI only */
  retries: ciRetries,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI
    ? [["failures"], ["html", { open: "never", onlyFailures: true }]]
    : "html",
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",

    /* Keep the trace of failed tests. See https://playwright.dev/docs/trace-viewer */
    trace: "retain-on-failure",

    // launchOptions: {
    //   slowMo: 300,
    // },
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chromium",
        locale: "en-GB",
      },
    },

    {
      name: "firefox",
      default: false,
      use: {
        ...devices["Desktop Firefox"],
        locale: "en-GB",
      },
    },
    {
      name: "webkit",
      default: false,
      use: {
        ...devices["Desktop Safari"],
        locale: "en-GB",
      },
    },
  ],

  /* Run your local dev server before starting the tests */
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "cd ../../frontend && npm run build && npm run preview",
        url: "http://localhost:3000",
        env: { VITE_SHOW_PREVIEW_BANNER: "true" },
        reuseExistingServer: !process.env.CI,
      },
});
