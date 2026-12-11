/**
 * The replay side of the benchmark (docs/benchmark.md), with no model: replays the compiled
 * example paths of the demo shop (examples/tests/) on Chromium, against the shop with no flag,
 * then against the shop with each seeded bug of bench/bugs.json on its own, and prints a table
 * of the bugs they catch.
 *
 *   npm run bench:replay [-- [--json results.json] [--port N] [bug-id ...]]
 *
 * A bug is caught when a test that passes on the shop with no flag fails with the bug on, on
 * both tries (a failed test runs once more), or when the known bugs it reports change (a "known
 * bug" that turns into "bug fixed", say). The shop runs in this process, one variant at a time,
 * with the bug switched on for every page it serves; the tests run as they are, with BASE_URL
 * pointing at it.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { DEMO_ACCOUNTS, serveDemo } from "../tests/serve-demo.ts";

const ROOT = join(import.meta.dirname, "..");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");

interface Bug {
  id: string;
  kind: string;
  when: string;
}

/** How one compiled test ended on one variant of the shop. */
export interface Outcome {
  test: string;
  status: string;
  step?: string;
  error?: string;
  annotations: string[];
  /** Failed, then passed when Playwright ran it again: a flaky replay, not a catch. */
  flaky?: true;
}

/** A test that noticed a seeded bug, and how. */
export interface Catch {
  test: string;
  step?: string;
  how: string;
}

const plain = (text: string) => text.replace(/\u001b\[[0-9;]*m/g, "");

/**
 * A Playwright error in one line: its first line, the element it was about, and why it failed
 * when the message says so (two elements where one was expected, another element on top, an
 * element that keeps moving).
 */
export function reason(message: string): string {
  const lines = plain(message).split("\n").map((line) => line.trim().replace(/^- /, ""));
  const first = (lines[0] ?? "").replace(/^(Timeout)?Error: /, "").replace(/\.$/, "");
  const element = lines.find((l) => l.startsWith("Locator: "))?.slice("Locator: ".length) ?? lines.find((l) => /^waiting for (get|locator\()/.test(l))?.slice("waiting for ".length);
  const why =
    lines.find((l) => l.startsWith("Error: strict mode violation"))?.replace(/^Error: (strict mode violation).*(resolved to \d+ elements).*$/, "$1, $2") ??
    lines.findLast((l) => l.endsWith("intercepts pointer events")) ??
    lines.find((l) => l === "Error: element(s) not found")?.replace(/^Error: /, "") ??
    lines.findLast((l) => /^element is not (visible|enabled|stable)$/.test(l));
  return `${first}${element ? `, ${element}` : ""}${why ? `: ${why}` : ""}`;
}

/** One outcome per test, from Playwright's JSON report. */
export function outcomes(report: any): Outcome[] {
  const specs = (suite: any): any[] => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(specs)];
  const list: Outcome[] = [];
  for (const spec of (report.suites ?? []).flatMap(specs)) {
    for (const test of spec.tests) {
      const result = test.results.at(-1) ?? { status: "skipped", steps: [] };
      const failed = (result.steps ?? []).find((s: any) => s.error);
      const annotations = [...(test.annotations ?? []), ...(result.annotations ?? [])].map((a: any) => `${a.type}: ${a.description}`);
      list.push({
        test: String(spec.file).replace(/\.spec\.ts$/, ""),
        status: result.status,
        ...(result.status === "passed" && test.results.length > 1 ? { flaky: true } : {}),
        ...(failed ? { step: failed.title } : {}),
        ...(result.error ? { error: reason(String(result.error.message)) } : {}),
        annotations: [...new Set(annotations)].sort(),
      });
    }
  }
  return list.sort((a, b) => a.test.localeCompare(b.test));
}

/** The tests that noticed the bug: they fail, or report other known bugs than with no flag. */
export function catches(baseline: Outcome[], variant: Outcome[]): Catch[] {
  const found: Catch[] = [];
  for (const outcome of variant) {
    const before = baseline.find((b) => b.test === outcome.test);
    if (outcome.status !== "passed") {
      found.push({ test: outcome.test, ...(outcome.step ? { step: outcome.step } : {}), how: `${outcome.status}: ${outcome.error ?? "no error message"}` });
    } else if (before && before.annotations.join("\n") !== outcome.annotations.join("\n")) {
      const changed = outcome.annotations.filter((a) => !before.annotations.includes(a));
      found.push({ test: outcome.test, how: `passed, reporting ${changed.join("; ") || "fewer known bugs"}` });
    }
  }
  return found;
}

/** Runs a command, keeping what it prints for an error message. */
function run(command: string, args: string[], env: NodeJS.ProcessEnv): Promise<{ code: number | null; output: string }> {
  return new Promise((ok) => {
    const child = spawn(command, args, { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => ok({ code, output }));
  });
}

/** Replays every example test against the shop with these bugs on. */
async function replay(bugs: string[], port: number, work: string): Promise<Outcome[]> {
  const server = await serveDemo(port, { bugs });
  const report = join(work, `report-${bugs.join("+") || "no-flag"}.json`);
  try {
    const env = {
      ...DEMO_ACCOUNTS,
      ...process.env,
      BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      EMAIL: process.env.EMAIL ?? "bench@example.com",
      BENCH_REPORT: report,
    };
    const { code, output } = await run(process.execPath, [CLI, "test", "--config", join(ROOT, "bench/replay.config.ts"), "--output", join(work, "results")], env);
    if (!existsSync(report)) throw new Error(`Playwright wrote no report (exit code ${code}):\n${plain(output).slice(-3000)}`);
    return outcomes(JSON.parse(readFileSync(report, "utf8")));
  } finally {
    server.closeAllConnections();
    await new Promise((closed) => server.close(closed));
  }
}

/** The replays that failed once and passed on the second try, so that a reader knows they happened. */
function flakyLines(baseline: Outcome[], rows: { bug: Bug; outcomes: Outcome[] }[]): string[] {
  const flaky = [
    ...baseline.filter((o) => o.flaky).map((o) => `${o.test} with no flag`),
    ...rows.flatMap(({ bug, outcomes: seen }) => seen.filter((o) => o.flaky).map((o) => `${o.test} with \`${bug.id}\``)),
  ];
  return flaky.length ? ["", `Passed only on a second try, so not counted: ${flaky.join(", ")}.`] : [];
}

// A table cell: no line break, and no | or < that markdown would read as a column or a tag
const cell = (text: string) => text.replace(/[|<]/g, "\\$&").replace(/\s+/g, " ");

function markdown(command: string, date: string, baseline: Outcome[], rows: { bug: Bug; by: Catch[]; outcomes: Outcome[] }[], seconds: number): string {
  const known = baseline.flatMap((o) => o.annotations.map((a) => `${o.test} "${a}"`));
  const caught = (of: typeof rows) => of.filter((r) => r.by.length).length;
  // Per setting a person needs to meet the bug: the paths were recorded with few of them
  const settings = [...new Set(rows.map((r) => r.bug.when))].map((when) => {
    const of = rows.filter((r) => r.bug.when === when);
    return `${when} ${caught(of)} of ${of.length}`;
  });
  return [
    `Replayed with \`${command}\` on ${date}, on Chromium: the ${baseline.length} compiled example paths of the demo shop (${baseline.map((o) => o.test).join(", ")}), against the shop with no flag, then with each seeded bug on its own.`,
    "",
    `With no flag: ${baseline.length} of ${baseline.length} passed${known.length ? `, reporting ${known.join(", ")}` : ""}.`,
    "",
    "| Seeded bug | Kind | Seen with | Caught | By test and step |",
    "|---|---|---|---|---|",
    ...rows.map(({ bug, by }) => `| \`${bug.id}\` | ${bug.kind} | ${bug.when} | ${by.length ? "yes" : "no"} | ${cell(by.map((c) => `${c.test}${c.step ? `, ${c.step}` : ""} (${c.how})`).join("; "))} |`),
    "",
    `Caught ${caught(rows)} of ${rows.length} seeded bugs (${settings.join(", ")}), in ${Math.round(seconds)} s.`,
    ...flakyLines(baseline, rows),
    "",
  ].join("\n");
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { json: { type: "string" }, port: { type: "string", default: "0" } } });
  const catalogue = (JSON.parse(readFileSync(join(ROOT, "bench/bugs.json"), "utf8")) as { bugs: Bug[] }).bugs;
  const unknown = positionals.filter((id) => !catalogue.some((b) => b.id === id));
  if (unknown.length) throw new Error(`Unknown seeded bug: ${unknown.join(", ")}. The ids are in bench/bugs.json`);
  const bugs = positionals.length ? catalogue.filter((b) => positionals.includes(b.id)) : catalogue;
  const port = Number(values.port);
  const work = mkdtempSync(join(tmpdir(), "bench-replay-"));
  const started = Date.now();
  try {
    const baseline = await replay([], port, work);
    if (!baseline.length) throw new Error("No compiled test found in examples/tests/");
    const red = baseline.filter((o) => o.status !== "passed");
    if (red.length) throw new Error(`With no flag, every example must pass first:\n${red.map((o) => `${o.test}: ${o.status}${o.step ? ` at ${o.step}` : ""}: ${o.error ?? ""}`).join("\n")}`);
    console.error(`no flag: ${baseline.length} passed`);
    const rows: { bug: Bug; by: Catch[]; outcomes: Outcome[] }[] = [];
    for (const bug of bugs) {
      const seen = await replay([bug.id], port, work);
      const by = catches(baseline, seen);
      rows.push({ bug, by, outcomes: seen });
      console.error(`${bug.id}: ${by.length ? `caught by ${by.map((c) => `${c.test}${c.step ? ` (${c.step})` : ""}`).join(", ")}` : "not caught"}`);
    }
    const seconds = (Date.now() - started) / 1000;
    const command = `npm run bench:replay${positionals.length ? ` -- ${positionals.join(" ")}` : ""}`;
    const date = new Date().toISOString().slice(0, 10);
    process.stdout.write(markdown(command, date, baseline, rows, seconds));
    if (values.json) {
      const results = rows.map(({ bug, by, outcomes: seen }) => ({ id: bug.id, kind: bug.kind, when: bug.when, caught: by.length > 0, by, outcomes: seen }));
      writeFileSync(values.json, JSON.stringify({ command, date, browser: "chromium", seconds: Math.round(seconds), baseline, bugs: results }, null, 2) + "\n");
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main().catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
}
