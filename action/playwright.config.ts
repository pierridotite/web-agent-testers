// The replay config of the GitHub Action: the compiled tests of one folder (WAT_TESTS) against
// BASE_URL, with no model. A JSON report for the summary, an HTML report, and a screenshot of
// each failure, all in WAT_OUTPUT. Each test runs on its persona's engine, or on every engine
// of WAT_BROWSERS ("chromium, webkit, firefox"), except a phone test on Firefox.
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import type { PlaywrightTestConfig } from "@playwright/test";
import { parseBrowsers, projectsFor, specFiles } from "./setup.ts";

const tests = resolve(process.env.WAT_TESTS ?? "web-agent-testers/tests");
const out = resolve(process.env.WAT_OUTPUT ?? "web-agent-testers-report");
// The Playwright the tests import (the project's own, or the one setup.ts linked next to them)
const { devices } = createRequire(join(tests, "index.js"))("@playwright/test");

export default {
  testDir: tests,
  outputDir: join(out, "test-results"),
  retries: 0,
  reporter: [
    ["list"],
    ["json", { outputFile: join(out, "report.json") }],
    ["html", { outputFolder: join(out, "html-report"), open: "never" }],
  ],
  use: { screenshot: "only-on-failure" },
  projects: projectsFor(specFiles(tests), parseBrowsers(process.env.WAT_BROWSERS ?? ""), devices),
} satisfies PlaywrightTestConfig;
