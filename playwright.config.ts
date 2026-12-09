import { defineConfig } from "@playwright/test";

// Replays the compiled example paths against the demo shop, with no model.
export default defineConfig({
  testDir: "examples/tests",
  retries: 0,
  reporter: [["list"]],
  webServer: {
    command: "node tests/serve-demo.ts 4173",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: true,
  },
});
