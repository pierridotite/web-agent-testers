import { defineConfig } from "@playwright/test";

// Replays the four paths recorded on TodoMVC (React). Serve the TodoMVC gh-pages build
// on BASE_URL first (see .github/workflows/ci.yml).
export default defineConfig({
  testDir: "tests",
  retries: 0,
  reporter: [["list"]],
});
