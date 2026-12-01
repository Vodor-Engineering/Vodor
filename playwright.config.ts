import { defineConfig, devices } from "@playwright/test";

// Runs against the built static site (`pnpm build` first), served the way Cloudflare Pages serves it,
// with vodor-backend on a fresh local database seeded by e2e/seed.setup.ts.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure" },
  projects: [
    { name: "setup", testMatch: /seed\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, dependencies: ["setup"] },
    { name: "phone", use: { ...devices["Pixel 7"] }, dependencies: ["setup"] },
  ],
  webServer: [
    // Never reused: each run needs the clean seed, so stop a dev API on :8080 first.
    { command: "bash e2e/start-api.sh", url: "http://127.0.0.1:8080/healthz", timeout: 180_000 },
    { command: "pnpm preview", url: "http://localhost:4173", reuseExistingServer: !process.env.CI },
  ],
});
