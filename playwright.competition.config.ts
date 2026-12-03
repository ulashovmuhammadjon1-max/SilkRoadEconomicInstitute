import { defineConfig } from "@playwright/test";

/**
 * Economics Case Competition: the full event, end to end, against a throwaway
 * local Postgres. Run:  COMP_DB=postgres://... npm run test:competition
 */
const PORT = 3240;
export default defineConfig({
  testDir: "e2e/competition",
  timeout: 90_000,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "off", viewport: { width: 1280, height: 900 } },
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: false, timeout: 60_000, env: { ...process.env } as Record<string, string> },
});
