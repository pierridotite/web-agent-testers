/**
 * The reliability ledger (docs/reliability.md): every CI run of this repo replays the same
 * compiled paths with no model, so its history is the same replays repeated, push after push.
 *
 *   node bench/ci-history.ts fetch            # needs gh: reads every CI run and the log of each replay job
 *   node bench/ci-history.ts render [--check] # offline: writes the tables of docs/reliability.md
 *
 * Data: docs/runs/data/ci-history.json. Each replay job keeps its conclusion, how many tests
 * Playwright ran, passed, failed or found flaky, and the names of the tests that failed. "notes"
 * holds, by job id, why a job failed, read by hand from its log. render --check exits 1 when the
 * page does not match the data (npm test runs it).
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DATA = join(ROOT, "docs/runs/data/ci-history.json");
const DOC = join(ROOT, "docs/reliability.md");
const REPO = "pierridotite/web-agent-testers";
const START = "<!-- reliability:start -->";
const END = "<!-- reliability:end -->";
export const REPLAY_JOBS = ["flaky", "demo", "todomvc", "vitepress", "excalidraw", "reveal", "drawio", "three-editor"] as const;
type ReplayJob = (typeof REPLAY_JOBS)[number];
const WHAT: Record<ReplayJob, string> = {
  flaky: "every example path 20 times per engine",
  demo: "the demo shop paths, once per engine",
  todomvc: "the TodoMVC paths, once per engine",
  vitepress: "the VitePress docs paths, once per engine",
  excalidraw: "the Excalidraw paths, once per engine",
  reveal: "the reveal.js paths, once per engine",
  drawio: "the draw.io paths, once per engine",
  "three-editor": "the three.js editor paths, once per engine",
};

export interface Job {
  run: number;
  job: number;
  name: string;
  event: string;
  branch: string;
  created: string;
  attempt: number;
  conclusion: string;
  ran: number;
  passed: number;
  failed: number;
  flaky: number;
  failedTests: string[];
}

export interface Data {
  about: string;
  notes: Record<string, string>;
  jobs: Job[];
}

/** The counts Playwright prints at the end of a run, and the tests that failed. */
export function parseLog(text: string): Pick<Job, "ran" | "passed" | "failed" | "flaky" | "failedTests"> {
  const out = { ran: 0, passed: 0, failed: 0, flaky: 0, failedTests: [] as string[] };
  for (const raw of text.split("\n")) {
    const line = raw.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z /, "").trimEnd();
    let m = /^Running (\d+) tests? using/.exec(line);
    if (m) out.ran += Number(m[1]);
    m = /^\s+(\d+) (passed|failed|flaky)\b/.exec(line);
    if (m) out[m[2] as "passed" | "failed" | "flaky"] += Number(m[1]);
    m = /^\s+\d+\) \[(\w+)\] › (?:[\w/.-]+\/)?([\w.-]+)\.spec\.ts/.exec(line);
    if (m && !out.failedTests.includes(`${m[2]} (${m[1]})`)) out.failedTests.push(`${m[2]} (${m[1]})`);
  }
  return out;
}

function gh(path: string): string {
  return execFileSync("gh", ["api", path], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
}

function fetchAll(data: Data): void {
  const runs: { id: number; event: string; head_branch: string; created_at: string; status: string }[] = [];
  for (let page = 1; ; page++) {
    const got = JSON.parse(gh(`repos/${REPO}/actions/workflows/ci.yml/runs?per_page=100&page=${page}`)).workflow_runs;
    if (!got.length) break;
    runs.push(...got);
  }
  const known = new Map(data.jobs.map((j) => [j.job, j]));
  const jobs: Job[] = [];
  for (const run of runs.filter((r) => r.status === "completed")) {
    const listed = JSON.parse(gh(`repos/${REPO}/actions/runs/${run.id}/jobs?filter=all&per_page=100`)).jobs;
    for (const j of listed) {
      if (!(REPLAY_JOBS as readonly string[]).includes(j.name) || j.conclusion === "skipped") continue;
      const old = known.get(j.id);
      if (old) { jobs.push(old); continue; }
      let counts = { ran: 0, passed: 0, failed: 0, flaky: 0, failedTests: [] as string[] };
      if (j.conclusion === "success" || j.conclusion === "failure") {
        try { counts = parseLog(gh(`repos/${REPO}/actions/jobs/${j.id}/logs`)); } catch { /* log gone: counts stay 0 */ }
      }
      jobs.push({ run: run.id, job: j.id, name: j.name, event: run.event, branch: run.head_branch, created: run.created_at.slice(0, 10),
        attempt: j.run_attempt, conclusion: j.conclusion, ...counts });
    }
  }
  data.jobs = jobs.sort((a, b) => a.job - b.job);
}

const fmt = (n: number) => n.toLocaleString("en-US");

export function render(data: Data): string {
  const done = data.jobs.filter((j) => j.conclusion === "success" || j.conclusion === "failure");
  const rows = ["| Job | What it replays | Jobs | Failed | Tests run | Tests failed | Failed jobs that ran no test |", "|---|---|---|---|---|---|---|"];
  for (const name of REPLAY_JOBS) {
    const js = done.filter((j) => j.name === name);
    if (!js.length) continue;
    const sum = (k: "ran" | "failed") => js.reduce((a, j) => a + j[k], 0);
    rows.push(`| \`${name}\` | ${WHAT[name]} | ${js.length} | ${js.filter((j) => j.conclusion === "failure").length} | ${fmt(sum("ran"))} | ${fmt(sum("failed"))} | ` +
      `${js.filter((j) => j.conclusion === "failure" && j.ran === 0).length} |`);
  }
  const failed = done.filter((j) => j.conclusion === "failure");
  const why = ["| Date | Job | Run | Event | Tests failed | Why |", "|---|---|---|---|---|---|"];
  for (const j of failed) {
    why.push(`| ${j.created} | \`${j.name}\` | [${j.run}](https://github.com/${REPO}/actions/runs/${j.run}) | ${j.event} | ` +
      `${j.failedTests.join(", ") || "none ran"} | ${data.notes[String(j.job)] ?? "not read yet"} |`);
  }
  const first = done.reduce((a, j) => (j.created < a ? j.created : a), "9999");
  const last = done.reduce((a, j) => (j.created > a ? j.created : a), "0000");
  return [START, "", `From ${first} to ${last}: every replay job of every CI run (pushes, pull requests, attempts included).`, "",
    ...rows, "", "Every failed job, with its cause:", "", ...why, "", END].join("\n");
}

function main(argv: string[]): number {
  const data: Data = JSON.parse(readFileSync(DATA, "utf8"));
  if (argv[0] === "fetch") {
    fetchAll(data);
    writeFileSync(DATA, JSON.stringify(data, null, 1) + "\n");
    console.log(`${data.jobs.length} replay jobs`);
    return 0;
  }
  if (argv[0] !== "render") {
    console.error("usage: node bench/ci-history.ts fetch | render [--check]");
    return 2;
  }
  const doc = readFileSync(DOC, "utf8");
  if (!doc.includes(START) || !doc.includes(END)) { console.error("reliability.md: markers missing"); return 1; }
  const next = doc.split(START)[0] + render(data) + doc.split(END)[1];
  if (argv.includes("--check")) {
    if (next !== doc) { console.error("docs/reliability.md does not match its data: run node bench/ci-history.ts render"); return 1; }
    return 0;
  }
  writeFileSync(DOC, next);
  console.log("wrote docs/reliability.md");
  return 0;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
