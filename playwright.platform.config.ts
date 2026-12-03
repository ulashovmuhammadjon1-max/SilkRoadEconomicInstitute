import { defineConfig, devices } from "@playwright/test";

/**
 * Member experience, admin dashboard and Research Forum against a throwaway
 * local Postgres. Run:  PLATFORM_DB=postgres://... npm run test:platform
 */
const PORT = 3250;
export default defineConfig({
  testDir: "e2e/platform",
  timeout: 90_000,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 900 } }, grepInvert: /@mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: false, timeout: 60_000, env: { ...process.env } as Record<string, string> },
});
