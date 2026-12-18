/**
 * The tester side of the benchmark (docs/benchmark.md): for each seeded bug given, serves the
 * demo shop with that bug on, runs the plugin on it with no human (claude -p and the test-site
 * skill, with the personas the catalogue names for the bug), then scores the merged report
 * against bench/bugs.json: found or missed, and the false alarms. It costs money: each run is
 * capped by --budget (USD).
 *
 *   npm run bench:testers -- [--out folder] [--budget 1.5] <bug-id> [bug-id ...]
 *   npm run bench:testers -- --rescore <out folder>     scores those runs again, with no new run
 *
 * Each run gets its own folder (<out>/run-1/, run-2/, ...: a folder named after the bug would
 * give it away, as the first sample showed) with stream.jsonl (Claude Code's stream), the merged
 * report web-agent-testers/REPORT.md, the testers' reports and screenshots, and score.json, which
 * names the bug. The plugin is copied next to the runs first, so that a tester can reach neither
 * the catalogue nor this script from where it works.
 */
import { spawn } from "node:child_process";
import { cpSync, createWriteStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { serveDemo } from "../tests/serve-demo.ts";

const ROOT = join(import.meta.dirname, "..");

export interface Entry {
  id: string;
  personas?: string[];
  found: { report: string; words: string[][] };
}

export interface Catalogue {
  bugs: Entry[];
  baseline: Entry[];
}

export interface Score {
  bug: string;
  found: boolean;
  /** The findings that describe the bug switched on. */
  foundBy: string[];
  /** Findings about what the shop gets wrong with no flag: neither a find nor a false alarm. */
  baseline: string[];
  /** Findings that read like another seeded bug, one that was off: listed, not counted. */
  otherBugs: { finding: string; bugs: string[] }[];
  /** Findings that describe no seeded bug and no baseline issue. */
  falseAlarms: string[];
}

/**
 * The problems of a merged report, one string each: the entries of its problems section, cut at
 * its "###" headings, or else at its top-level list items. The rest of the report (what works,
 * the tests) is not a finding. When the problems are numbered, an entry with no number is a
 * note, such as "Not a site bug", and not a finding either.
 */
export function findings(report: string): string[] {
  const lines = report.split("\n");
  const start = lines.findIndex((l) => /^##\s/.test(l) && /problem|finding|issue|bug/i.test(l));
  if (start < 0) return [];
  const after = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  const section = lines.slice(start + 1, after < 0 ? undefined : after);
  const marker = section.some((l) => /^###\s/.test(l)) ? /^###\s/ : /^(\d+[.)]|[-*])\s/;
  const numbered = /^(###\s+)?\d+[.)]\s/;
  const onlyNumbered = section.some((l) => marker.test(l) && numbered.test(l));
  const entries: string[] = [];
  for (const line of section) {
    if (marker.test(line)) entries.push(line);
    else if (entries.length) entries[entries.length - 1] += `\n${line}`;
  }
  return entries
    .filter((e) => !onlyNumbered || numbered.test(e))
    .map((e) => e.trim())
    .filter(Boolean);
}

/** A finding describes an entry of the catalogue when it holds one word of each of its groups. */
export function describes(finding: string, entry: Entry): boolean {
  const text = finding.toLowerCase();
  return entry.found.words.every((group) => group.some((word) => text.includes(word.toLowerCase())));
}

/** How a merged report did on the shop with one seeded bug on. */
export function score(report: string, bug: string, catalogue: Catalogue): Score {
  const on = catalogue.bugs.find((b) => b.id === bug);
  if (!on) throw new Error(`Unknown seeded bug: ${bug}. The ids are in bench/bugs.json`);
  const result: Score = { bug, found: false, foundBy: [], baseline: [], otherBugs: [], falseAlarms: [] };
  for (const finding of findings(report)) {
    const others = catalogue.bugs.filter((b) => b.id !== bug && describes(finding, b)).map((b) => b.id);
    if (describes(finding, on)) result.foundBy.push(finding);
    else if (catalogue.baseline.some((b) => describes(finding, b))) result.baseline.push(finding);
    else if (others.length) result.otherBugs.push({ finding, bugs: others });
    else result.falseAlarms.push(finding);
  }
  result.found = result.foundBy.length > 0;
  return result;
}

/** Cost, turns and errors of a run, from the result lines of Claude Code's stream-json output. */
export function usage(stream: string): { costUsd: number; turns: number; errors: string[] } {
  const results = stream
    .split("\n")
    .filter((line) => line.includes('"type":"result"'))
    .map((line) => JSON.parse(line) as { total_cost_usd?: number; num_turns?: number; is_error?: boolean; subtype?: string });
  return {
    // Each result line gives the session's cost so far: the largest is the whole run
    costUsd: Math.max(0, ...results.map((r) => r.total_cost_usd ?? 0)),
    turns: results.reduce((sum, r) => sum + (r.num_turns ?? 0), 0),
    errors: results.filter((r) => r.is_error).map((r) => r.subtype ?? "error"),
  };
}

/**
 * Whether an agent of the run saw which bug was on: the tag the server puts in every page, or the
 * class attribute of the page's <html>, in the stream's tool results (backslashes are JSON's).
 * The shop's CSS and script name every bug, so reading them does not count. A run that peeked
 * is reported as such, found or not.
 */
export function peeked(stream: string, bug: string): boolean {
  const end = "(?![\\w-])";
  const tag = new RegExp(`seeded-bugs\\\\*"\\s+content=\\\\*"[\\w,-]*?\\b${bug}${end}`);
  const htmlClass = new RegExp(`<html[^>]*class=\\\\*"[\\w\\s-]*?\\bbug-${bug}${end}`);
  return tag.test(stream) || htmlClass.test(stream);
}

/** The prompt of every run: the same main path for every bug, so that it gives no bug away. */
export function prompt(url: string, personas: string[]): string {
  return [
    `/web-agent-testers:test-site ${url} ${personas.join(" ")}`,
    "This is Pebble Tea, a made-up tea shop served locally for testing: no real orders, payments or people, and no sign-in is needed.",
    "Each persona shops as a customer would: looks at the teas, picks one and its bag size, adds it to the cart, checks the cart, places the order with a made-up email (their persona id @example.com), and signs up for the newsletter.",
    "Report anything that looks wrong, does not work, or is hard to use.",
  ].join("\n");
}

function claude(text: string, cwd: string, pluginDir: string, budget: number, env: NodeJS.ProcessEnv): Promise<number | null> {
  const args = ["-p", text, "--plugin-dir", pluginDir, "--permission-mode", "dontAsk", "--allowedTools", "Bash", "Read", "Write", "Edit", "Glob", "Grep", "Task", "Agent"];
  args.push("--max-budget-usd", String(budget), "--output-format", "stream-json", "--verbose");
  return new Promise((ok) => {
    const child = spawn("claude", args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.pipe(createWriteStream(join(cwd, "stream.jsonl")));
    child.stderr.pipe(createWriteStream(join(cwd, "stderr.log")));
    child.on("close", ok);
    child.on("error", () => ok(null));
  });
}

/** One run, as score.json keeps it. */
interface Row {
  bug: string;
  personas: string[];
  score: Score;
  seconds: number;
  costUsd: number;
  turns: number;
  errors: string[];
  peeked: boolean;
  date: string;
  claude: string;
}

/** Scores the run in a folder, from its merged report and its stream. */
function scoreRun(dir: string, row: Omit<Row, "score" | "costUsd" | "turns" | "peeked">, catalogue: Catalogue): Row {
  const stream = existsSync(join(dir, "stream.jsonl")) ? readFileSync(join(dir, "stream.jsonl"), "utf8") : "";
  const reportFile = join(dir, "web-agent-testers/REPORT.md");
  const report = existsSync(reportFile) ? readFileSync(reportFile, "utf8") : "";
  const use = usage(stream);
  const errors = [...new Set([...row.errors, ...use.errors, ...(report ? [] : ["no REPORT.md"])])];
  const scored = { ...row, score: score(report, row.bug, catalogue), costUsd: use.costUsd, turns: use.turns, errors, peeked: peeked(stream, row.bug) };
  writeFileSync(join(dir, "score.json"), JSON.stringify(scored, null, 2) + "\n");
  return scored;
}

/** The table of docs/benchmark.md, with the command that gave it. */
function table(rows: Row[]): string {
  const first = rows[0] as Row;
  const total = rows.reduce((sum, r) => sum + r.costUsd, 0);
  const problems = rows.filter((r) => r.errors.length || r.peeked);
  return [
    `Run with \`npm run bench:testers -- ${rows.map((r) => r.bug).join(" ")}\` on ${first.date}, Claude Code ${first.claude}, one run per bug with the personas the catalogue names for it.`,
    "",
    "| Seeded bug | Personas | Found | False alarms | Time | Cost (USD) |",
    "|---|---|---|---|---|---|",
    ...rows.map((r) => `| \`${r.bug}\` | ${r.personas.join(", ")} | ${r.score.found ? "yes" : "no"} | ${r.score.falseAlarms.length} | ${r.seconds} s | ${r.costUsd.toFixed(2)} |`),
    "",
    `Found ${rows.filter((r) => r.score.found).length} of ${rows.length}, ${rows.reduce((n, r) => n + r.score.falseAlarms.length, 0)} false alarms, ${total.toFixed(2)} USD in all.` +
      (problems.length ? ` Runs with a problem: ${problems.map((r) => `${r.bug} (${[...r.errors, ...(r.peeked ? ["saw which bug was on"] : [])].join(", ")})`).join("; ")}.` : ""),
    "",
  ].join("\n");
}

/** The run folders of an output folder, in the order they ran. */
function runsIn(out: string): string[] {
  return readdirSync(out)
    .filter((name) => /^run-\d+$/.test(name))
    .sort((x, y) => Number(x.slice(4)) - Number(y.slice(4)))
    .map((name) => join(out, name));
}

async function main(): Promise<void> {
  const options = { out: { type: "string" }, budget: { type: "string", default: "1.5" }, rescore: { type: "string" } } as const;
  const { values, positionals } = parseArgs({ allowPositionals: true, options });
  const catalogue = JSON.parse(readFileSync(join(ROOT, "bench/bugs.json"), "utf8")) as Catalogue;
  if (values.rescore) {
    // Scores the runs of an earlier output folder again, with no new run: for a change of the scoring
    const rows = runsIn(resolve(values.rescore)).map((dir) => scoreRun(dir, JSON.parse(readFileSync(join(dir, "score.json"), "utf8")) as Row, catalogue));
    if (!rows.length) throw new Error(`No run-<n> folder in ${values.rescore}. Give the --out folder of an earlier run.`);
    process.stdout.write(table(rows));
    return;
  }
  if (!positionals.length) throw new Error("Give the seeded bugs to run, for example: npm run bench:testers -- wrong-size title-wrong");
  for (const id of positionals) if (!catalogue.bugs.some((b) => b.id === id)) throw new Error(`Unknown seeded bug: ${id}. The ids are in bench/bugs.json`);
  const out = resolve(values.out ?? mkdtempSync(join(tmpdir(), "shop-test-")));
  const pluginDir = join(out, ".plugin");
  rmSync(pluginDir, { recursive: true, force: true });
  cpSync(join(ROOT, "plugins/web-agent-testers"), pluginDir, { recursive: true });
  // The bench runs this checkout's command line, not the version the plugin pins on npm
  const local = `node ${JSON.stringify(join(ROOT, "cli/src/wat.ts"))}`;
  for (const file of ["skills/test-site/SKILL.md", "agents/web-tester.md"]) {
    const path = join(pluginDir, file);
    writeFileSync(path, readFileSync(path, "utf8").replace(/npx --yes web-agent-testers@\d+\.\d+\.\d+/g, local));
  }
  // wat finds Playwright here, as it would in a project that has it
  const env = { ...process.env, WAT_PLAYWRIGHT: createRequire(join(ROOT, "package.json")).resolve("playwright") };
  const date = new Date().toISOString().slice(0, 10);
  const version = await claudeVersion();
  const rows: Row[] = [];
  for (const [index, id] of positionals.entries()) {
    const bug = catalogue.bugs.find((b) => b.id === id) as Entry;
    const personas = bug.personas ?? ["nadia", "tom", "arjun"];
    const dir = join(out, `run-${index + 1}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const server = await serveDemo(0, { bugs: [id] });
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const started = Date.now();
    console.error(`${id}: ${personas.join(", ")} on ${url}, in ${dir}`);
    const code = await claude(prompt(url, personas), dir, pluginDir, Number(values.budget), env);
    server.closeAllConnections();
    await new Promise((closed) => server.close(closed));
    const seconds = Math.round((Date.now() - started) / 1000);
    const errors = code === 0 ? [] : [`claude exited with ${code}`];
    const row = scoreRun(dir, { bug: id, personas, seconds, errors, date, claude: version }, catalogue);
    rows.push(row);
    console.error(`${id}: ${row.score.found ? "found" : "missed"}, ${row.score.falseAlarms.length} false alarm(s), ${seconds} s, ${row.costUsd.toFixed(2)} USD${row.errors.length ? `, ${row.errors.join(", ")}` : ""}${row.peeked ? ", saw which bug was on" : ""}`);
  }
  process.stdout.write(table(rows));
  console.error(`outputs in ${out}`);
}

/** The version of Claude Code that ran, for the table. */
function claudeVersion(): Promise<string> {
  return new Promise((ok) => {
    const child = spawn("claude", ["--version"], { stdio: ["ignore", "pipe", "ignore"] });
    let text = "";
    child.stdout.on("data", (chunk) => (text += chunk));
    child.on("close", () => ok(text.trim().split(" ")[0] ?? "?"));
    child.on("error", () => ok("?"));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main().catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
}
