import { defineConfig } from "@playwright/test";

// Replays the four paths recorded on TodoMVC (React), on Chromium and on WebKit. Serve the
// TodoMVC gh-pages build on BASE_URL first (see .github/workflows/ci.yml).
export default defineConfig({
  testDir: "tests",
  retries: 0,
  reporter: [["list"]],
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
