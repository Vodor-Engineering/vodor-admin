import { defineConfig, devices } from "@playwright/test";

// Runs against the production build (`pnpm build` first), served by `next start`.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3001", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
  webServer: { command: "pnpm start", url: "http://localhost:3001", reuseExistingServer: !process.env.CI },
});
