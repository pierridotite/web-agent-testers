import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const tests = join(import.meta.dirname, "examples/tests");

// Playwright does not support phone emulation in Firefox, so the firefox project leaves out the
// paths recorded on a phone. Each compiled test names its device (...devices["Galaxy S24"]): this
// reads it, so a new path is sorted with no list to keep. A test that names no device is desktop.
const phonePaths = readdirSync(tests).filter((file) => {
  const device = /\.\.\.devices\["([^"]+)"\]/.exec(readFileSync(join(tests, file), "utf8"))?.[1];
  return device !== undefined && devices[device]?.isMobile === true;
});

// Replays the compiled example paths against the demo shop, with no model, on Chromium, WebKit
// (Safari's engine) and Firefox. A project's browserName wins over the engine the persona's device
// would pick, so every path runs on Chromium and WebKit, and every desktop path on Firefox.
export default defineConfig({
  testDir: "examples/tests",
  retries: 0,
  reporter: [["list"]],
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "firefox", use: { browserName: "firefox" }, testIgnore: phonePaths },
  ],
  webServer: {
    command: "node tests/serve-demo.ts 4173",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: true,
  },
});
