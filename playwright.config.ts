import { defineConfig } from "@playwright/test";

// Replays the compiled example paths against the demo shop, with no model, on Chromium
// and on WebKit (Safari's engine). A project's browserName wins over the engine the
// persona's device would pick, so every path runs on both.
export default defineConfig({
  testDir: "examples/tests",
  retries: 0,
  reporter: [["list"]],
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "node tests/serve-demo.ts 4173",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: true,
  },
});
