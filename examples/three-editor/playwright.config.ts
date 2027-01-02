import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const tests = join(import.meta.dirname, "tests");

// Playwright does not support phone emulation in Firefox, so the firefox project leaves out the
// paths recorded on a phone. Each compiled test names its device (...devices["iPhone SE"]): this
// reads it, so a new path is sorted with no list to keep. A test that names no device is desktop.
const phonePaths = readdirSync(tests).filter((file) => {
  const device = /\.\.\.devices\["([^"]+)"\]/.exec(readFileSync(join(tests, file), "utf8"))?.[1];
  return device !== undefined && devices[device]?.isMobile === true;
});

// Replays the paths recorded on the three.js editor, on Chromium and on WebKit, and the desktop ones
// on Firefox. Serve the editor on BASE_URL first: bash examples/three-editor/serve.sh <folder> serves
// it on http://127.0.0.1:8111 (see .github/workflows/ci.yml).
export default defineConfig({
  testDir: "tests",
  retries: 0,
  reporter: [["list"]],
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "firefox", use: { browserName: "firefox" }, testIgnore: phonePaths },
  ],
});
