// bench/ci-history.ts: the counts read from a replay job's log, and docs/reliability.md matches its data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPLAY_JOBS, parseLog, render, type Data } from "../bench/ci-history.ts";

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

test("REPLAY_JOBS covers every replay job in .github/workflows/ci.yml and render describes each", () => {
  const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
  const jobsSection = (ci.split(/^jobs:\n/m)[1] ?? "").split(/^\S/m)[0] ?? "";
  const ciReplayJobs = jobsSection
    .split(/^ {2}(?=[A-Za-z0-9_-]+:)/m)
    .filter((block) => /^\s+uses: \.\/$/m.test(block) || /^\s+run:.*\bnpm run flaky\b/m.test(block))
    .map((block) => /^([A-Za-z0-9_-]+):/.exec(block)?.[1])
    .filter((name): name is string => Boolean(name));
  assert.ok(ciReplayJobs.length >= 6, `expected at least 6 CI replay jobs, found ${ciReplayJobs.length}`);
  assert.deepEqual([...REPLAY_JOBS].sort(), [...ciReplayJobs].sort());

  const allJobs: Data = {
    about: "test",
    notes: {},
    jobs: REPLAY_JOBS.map((name, i) => ({
      run: i + 1,
      job: i + 100,
      name,
      event: "push",
      branch: "main",
      created: "2026-12-30",
      attempt: 1,
      conclusion: "success",
      ran: 1,
      passed: 1,
      failed: 0,
      flaky: 0,
      failedTests: [],
    })),
  };
  const rendered = render(allJobs);
  for (const job of REPLAY_JOBS) {
    const match = new RegExp(`^\\| \`${job}\` \\| ([^|]+) \\|`, "m").exec(rendered);
    assert.ok(match, `render() omitted replay job "${job}"`);
    const desc = (match[1] ?? "").trim();
    assert.ok(desc.length > 0 && desc !== "undefined" && desc !== job, `invalid description "${desc}" for "${job}"`);
  }
});

test("parseLog aggregates counts and nested test paths across multi-step replay jobs", () => {
  const log = [
    "2026-12-30T10:00:00.0000000Z Running 16 tests using 2 workers",
    "  16 passed (12.4s)",
    "2026-12-30T10:00:15.0000000Z Running 3 tests using 2 workers",
    "  1) [chromium] › examples/drawio/chromium-only/tests/nadia-shape-search.spec.ts:15:5 › nadia: find a shape",
    "  1 failed",
    "  2 passed (8.1s)",
  ].join("\n");
  assert.deepEqual(parseLog(log), {
    ran: 19,
    passed: 18,
    failed: 1,
    flaky: 0,
    failedTests: ["nadia-shape-search (chromium)"],
  });
});

test("render formats reveal and drawio replay jobs and failed job notes", () => {
  const sample: Data = {
    about: "test",
    notes: { "202": "timed out on webkit" },
    jobs: [
      { run: 10, job: 201, name: "reveal", event: "push", branch: "main", created: "2026-12-20", attempt: 1, conclusion: "success", ran: 23, passed: 23, failed: 0, flaky: 0, failedTests: [] },
      { run: 11, job: 202, name: "drawio", event: "pull_request", branch: "feat", created: "2026-12-30", attempt: 1, conclusion: "failure", ran: 19, passed: 18, failed: 1, flaky: 0, failedTests: ["nadia-shape-search (webkit)"] },
      { run: 12, job: 203, name: "drawio", event: "push", branch: "main", created: "2026-12-30", attempt: 1, conclusion: "failure", ran: 0, passed: 0, failed: 0, flaky: 0, failedTests: [] },
    ],
  };
  const md = render(sample);
  assert.match(md, /\| `reveal` \| the reveal\.js paths, once per engine \| 1 \| 0 \| 23 \| 0 \| 0 \|/);
  assert.match(md, /\| `drawio` \| the draw\.io paths, once per engine \| 2 \| 2 \| 19 \| 1 \| 1 \|/);
  assert.match(md, /\| 2026-12-30 \| `drawio` \| \[11\]\([^)]+\) \| pull_request \| nadia-shape-search \(webkit\) \| timed out on webkit \|/);
  assert.match(md, /\| 2026-12-30 \| `drawio` \| \[12\]\([^)]+\) \| push \| none ran \| not read yet \|/);
  assert.doesNotMatch(md, /\| undefined \|/);
});
