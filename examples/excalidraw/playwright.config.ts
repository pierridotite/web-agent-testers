import { defineConfig } from "@playwright/test";

// Replays the paths recorded on Excalidraw, on Chromium, where they were recorded. Serve the app
// on BASE_URL first: bash examples/excalidraw/serve.sh <folder> serves it on http://127.0.0.1:8105
// (see .github/workflows/ci.yml).
export default defineConfig({
  testDir: "tests",
  retries: 0,
  reporter: [["list"]],
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
