// bench/ci-history.ts: the counts read from a replay job's log, and docs/reliability.md matches its data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { parseLog } from "../bench/ci-history.ts";

const ROOT = join(import.meta.dirname, "..");

test("parseLog sums Playwright's counts and names the failed tests", () => {
  const log = [
    "2026-12-11T10:00:00.0000000Z Running 800 tests using 2 workers",
    "  1) [firefox] › examples/tests/nadia-sign-out.spec.ts:22:1 › nadia: do it › s6 ",
    "  1 failed",
    "  799 passed (10.1m)",
    "Running 200 tests using 2 workers",
    "  200 passed (2.3m)",
  ].join("\n");
  assert.deepEqual(parseLog(log), { ran: 1000, passed: 999, failed: 1, flaky: 0, failedTests: ["nadia-sign-out (firefox)"] });
});

test("a job that never ran a test counts nothing", () => {
  assert.deepEqual(parseLog("E: Failed to fetch https://packages.microsoft.com/ 403 Forbidden\n"), { ran: 0, passed: 0, failed: 0, flaky: 0, failedTests: [] });
});

test("docs/reliability.md matches docs/runs/data/ci-history.json", () => {
  execFileSync(process.execPath, [join(ROOT, "bench/ci-history.ts"), "render", "--check"], { stdio: "pipe" });
});
