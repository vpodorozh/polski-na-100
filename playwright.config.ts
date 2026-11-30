import { defineConfig, devices } from "@playwright/test";

/** e2e runs the production build made from fixture content (tests/fixtures/content). */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4180/", trace: "retain-on-failure", locale: "pl-PL" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 740 }, hasTouch: true }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: "rm -rf dist-e2e && CONTENT_DIR=tests/fixtures/content OUT_DIR=dist-e2e npx vite build --logLevel warn && npx vite preview --outDir dist-e2e --port 4180 --strictPort",
      url: "http://localhost:4180/",
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "sh -c 'while [ ! -f dist-e2e/index.html ]; do sleep 1; done; npx vite preview --outDir dist-e2e --port 4181 --strictPort --base /podkatalog/ --bypass-lock'",
      url: "http://localhost:4181/podkatalog/",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
