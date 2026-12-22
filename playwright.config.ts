// Browser-level checks of the three 8.1 scenarios; run with `npm run test:e2e:browser`
// against an already running app (TEST_BASE_URL) and its test database.
// channel "msedge" uses the Edge already installed, so no browser is downloaded.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  timeout: 90_000,
  reporter: "list",
  use: {
    baseURL: process.env.TEST_BASE_URL ?? "http://localhost:3001",
    channel: process.env.BROWSER_CHANNEL ?? "msedge",
    headless: process.env.HEADED !== "1",
    locale: "vi-VN",
    screenshot: "only-on-failure",
    // Safety net for tests/browser/tiles.ts: a missed request can never reach OSM.
    launchOptions: {
      args: ["--host-resolver-rules=MAP tile.openstreetmap.org ~NOTFOUND"],
    },
  },
});
