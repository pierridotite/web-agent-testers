import { defineConfig } from "@playwright/test";

// The replay side of the benchmark (bench/replay.ts runs it): the compiled example paths of the
// demo shop, as they are, on Chromium, against the shop that bench/replay.ts serves on BASE_URL.
// An action waits 10 s at most instead of the whole test, so that a path a seeded bug blocks
// fails in seconds. A test that fails runs once more: a seeded bug fails it both times, while a
// replay that fails once on a busy machine passes the second time and is not counted as a catch.
export default defineConfig({
  testDir: "../examples/tests",
  retries: 1,
  workers: 2,
  reporter: [["json", { outputFile: process.env.BENCH_REPORT }]],
  use: { browserName: "chromium", actionTimeout: 10000, trace: "off", screenshot: "off", video: "off" },
});
