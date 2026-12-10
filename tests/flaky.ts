/**
 * Replays every example path N times on each engine of the replay configs (Chromium and WebKit,
 * and Firefox for the desktop paths), with no model, and prints for each path and engine how
 * many replays passed. A path that does not pass every time is flaky.
 *
 *   npm run flaky                     20 replays of each path on each engine
 *   npm run flaky -- 100 --workers 4  100 replays; the words after N go to Playwright
 *
 * The demo shop is served here on a free port. The TodoMVC paths need its gh-pages build:
 * serve it as the todomvc job of .github/workflows/ci.yml does, and give its address in
 * TODOMVC_URL (for example TODOMVC_URL=http://127.0.0.1:8080 npm run flaky).
 * Exits with 1 when a replay failed.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { DEMO_ACCOUNTS, serveDemo } from "./serve-demo.ts";

const ROOT = join(import.meta.dirname, "..");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const [first, ...rest] = process.argv.slice(2);
const times = /^\d+$/.test(first ?? "") ? Number(first) : 20;
const extra = /^\d+$/.test(first ?? "") ? rest : process.argv.slice(2);

interface JsonTest {
  projectName: string;
  status: string;
  annotations: { type: string }[];
  results: { errors: { message?: string; location?: { line: number } }[] }[];
}
interface JsonSuite {
  file: string;
  specs: { tests: JsonTest[] }[];
  suites?: JsonSuite[];
}

/** Runs one Playwright config N times over and counts, per path and engine, the replays that passed. */
async function replay(name: string, config: string, baseURL: string): Promise<number> {
  const dir = mkdtempSync(join(tmpdir(), "wat-flaky-"));
  const report = join(dir, "report.json");
  // No retry: a retry would hide the failure this measures
  const args = [CLI, "test", "--config", config, "--repeat-each", String(times), "--retries", "0", "--trace", "off", "--reporter", "dot,json", "--output", join(dir, "results"), ...extra];
  const code = await new Promise<number | null>((done) => {
    spawn(process.execPath, args, {
      cwd: ROOT,
      stdio: ["ignore", "inherit", "inherit"],
      env: { ...DEMO_ACCOUNTS, ...process.env, BASE_URL: baseURL, EMAIL: process.env.EMAIL ?? "flaky@example.com", PLAYWRIGHT_JSON_OUTPUT_FILE: report },
    }).on("close", done);
  });
  let json: { suites: JsonSuite[]; errors: { message?: string }[]; stats: { duration: number } };
  try {
    json = JSON.parse(readFileSync(report, "utf8"));
  } catch {
    console.log(`${name}: Playwright gave no report (exit code ${code}): see its output above`);
    return 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // path -> engine -> counts
  const rows = new Map<string, Map<string, { passed: number; runs: number; knownBug: number; errors: string[] }>>();
  const walk = (suite: JsonSuite): void => {
    const path = basename(suite.file, ".spec.ts");
    for (const spec of suite.specs) {
      for (const t of spec.tests) {
        const engines = rows.get(path) ?? new Map();
        rows.set(path, engines);
        const row = engines.get(t.projectName) ?? { passed: 0, runs: 0, knownBug: 0, errors: [] };
        engines.set(t.projectName, row);
        row.runs += 1;
        const error = t.results.at(-1)?.errors[0];
        if (t.status === "expected") row.passed += 1;
        else row.errors.push(`${firstLine(error?.message ?? t.status)}${error?.location ? ` (line ${error.location.line})` : ""}`);
        if (t.annotations.some((a) => a.type === "known bug")) row.knownBug += 1;
      }
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  json.suites.forEach(walk);

  let failed = json.errors.length;
  for (const e of json.errors) console.log(`${name}: ${firstLine(e.message ?? "")}`);
  console.log(`\n${name}: each path replayed ${times} times per engine, in ${Math.round(json.stats.duration / 1000)} s`);
  const width = Math.max(...[...rows.keys()].map((p) => p.length));
  for (const [path, engines] of [...rows].sort(([a], [b]) => a.localeCompare(b))) {
    const counts = [...engines].map(([engine, r]) => `${engine} ${r.passed}/${r.runs}`).join("  ");
    const known = [...engines.values()].reduce((n, r) => n + r.knownBug, 0);
    const runs = [...engines.values()].reduce((n, r) => n + r.runs, 0);
    console.log(`  ${path.padEnd(width)}  ${counts}${known ? `  (known bug reported in ${known} of ${runs})` : ""}`);
    for (const [engine, r] of engines) {
      failed += r.runs - r.passed;
      const kinds = new Map<string, number>();
      for (const e of r.errors) kinds.set(e, (kinds.get(e) ?? 0) + 1);
      for (const [error, n] of kinds) console.log(`    ${engine}, ${n} failed: ${error}`);
    }
  }
  return failed;
}

/** The first line of a Playwright error, without its terminal colours. */
function firstLine(message: string): string {
  return (message.replace(/\u001b\[[0-9;]*m/g, "").split("\n").find((l) => l.trim()) ?? "").trim().slice(0, 200);
}

const shop = await serveDemo(0);
let failed = await replay("Demo shop", "playwright.config.ts", `http://127.0.0.1:${(shop.address() as AddressInfo).port}`);
shop.close();
if (process.env.TODOMVC_URL) failed += await replay("TodoMVC", "examples/todomvc/playwright.config.ts", process.env.TODOMVC_URL);
else console.log("\nTodoMVC: not replayed. Serve its gh-pages build as the todomvc job of .github/workflows/ci.yml does, then set TODOMVC_URL.");
console.log(failed ? `\n${failed} replay(s) failed: the paths above are flaky or broken.` : `\nNo replay failed.`);
process.exit(failed ? 1 : 0);
