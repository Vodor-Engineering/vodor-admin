import { defineConfig, devices } from "@playwright/test";

// Runs against the production build (`pnpm build` first), served by `next start`.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3001", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    // vodor-backend on a fresh local database (see e2e/start-api.sh). Never reused:
    // each run needs the clean seed, so stop a dev API on :8080 first.
    { command: "bash e2e/start-api.sh", url: "http://127.0.0.1:8080/healthz", timeout: 180_000 },
    { command: "node e2e/fake-storage.mjs", url: "http://127.0.0.1:8091/health" },
    { command: "pnpm start", url: "http://localhost:3001", reuseExistingServer: !process.env.CI },
  ],
});
