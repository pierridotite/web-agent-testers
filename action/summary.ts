/**
 * Sums up a replay for a pull request, from Playwright's JSON report and the compiled tests:
 * the paths that passed, the paths that failed with the failing step in plain words, the
 * known bugs still there and the bugs fixed. No dependency.
 *
 *   node action/summary.ts <report.json> <summary.md>
 *
 * Reads WAT_TESTS (the folder of the tests), BASE_URL, WAT_REPORT_URL (the uploaded report)
 * and WAT_RUN_URL. In GitHub Actions it also writes the counts to $GITHUB_OUTPUT (passed,
 * failed, known-bugs, bugs-fixed) and the markdown to the job summary.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

interface Annotation {
  type: string;
  description?: string;
}
interface JsonError {
  message?: string;
}
interface JsonStep {
  title: string;
  error?: JsonError;
}
interface JsonResult {
  status: string;
  errors?: JsonError[];
  steps?: JsonStep[];
  annotations?: Annotation[];
}
interface JsonTest {
  projectName: string;
  status: string;
  annotations?: Annotation[];
  results: JsonResult[];
}
interface JsonSpec {
  title: string;
  file: string;
  tests: JsonTest[];
}
interface JsonSuite {
  specs?: JsonSpec[];
  suites?: JsonSuite[];
}
/** The part of Playwright's JSON report the summary reads. */
export interface Report {
  suites?: JsonSuite[];
  errors?: JsonError[];
}

export interface Options {
  /** The folder of the tests, as given to the action: shown, and where the tests are read from. */
  tests: string;
  baseUrl?: string;
  /** Where the HTML report and the screenshots were uploaded. */
  reportUrl?: string;
  runUrl?: string;
}

export interface Summary {
  markdown: string;
  passed: number;
  failed: number;
  knownBugs: number;
  bugsFixed: number;
}

/** One line of a list: a path, the engines it ran on, and what happened there. */
interface Item {
  path: string;
  text: string;
  engines: string[];
}

const ENGINES: Record<string, string> = { chromium: "Chromium", webkit: "WebKit", firefox: "Firefox" };
const VERBS: Record<string, string> = { click: "click", dblclick: "double-click", fill: "fill", hover: "hover over", check: "tick", uncheck: "untick", selectOption: "choose an option in", press: "press a key in" };

/** Text from the site or the tests, shown as code: no markdown, no mention, no link. */
export function code(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.includes("`") ? `\`\` ${flat} \`\`` : `\`${flat}\``;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** An element in plain words, from a locator as Playwright prints it (getByRole('button', { name: 'Pay' })) or as a compiled test writes it. */
export function describeLocator(locator: string): string {
  const m = /getBy(Text|Role|Label|Placeholder|TestId)\((['"])((?:\\.|(?!\2).)*)\2(?:,\s*\{\s*name:\s*(['"])((?:\\.|(?!\4).)*)\4)?/.exec(locator);
  if (!m) return locator ? code(locator) : "an element";
  const unescape = (s: string): string => s.replace(/\\(.)/g, "$1");
  const value = unescape(m[3] as string);
  const name = m[5] === undefined ? undefined : unescape(m[5]);
  const what = {
    Text: code(value),
    Role: name === undefined ? `the ${value}` : `the ${value} ${code(name)}`,
    Label: `the field ${code(value)}`,
    Placeholder: `the field ${code(value)}`,
    TestId: `the element ${code(value)} (test id)`,
  }[m[1] as string] as string;
  const nth = /\.nth\((\d+)\)/.exec(locator)?.[1] ?? (/\.first\(\)/.test(locator) ? "0" : undefined);
  return nth === undefined ? what : `${what} (number ${Number(nth) + 1})`;
}

/** Why a step failed, in plain words, from Playwright's error message. */
export function plainReason(message: string): string {
  const text = message.replace(/\u001b\[[0-9;]*m/g, "");
  const first = (text.split("\n")[0] ?? "").replace(/^Error: /, "").trim().replace(/\.$/, "");
  const field = (name: string): string => new RegExp(`^${name}:\\s*(.*)$`, "m").exec(text)?.[1]?.trim() ?? "";
  const unquote = (value: string): string => value.replace(/^"(.*)"$/, "$1");
  const target = describeLocator(field("Locator") || (/waiting for (getBy.+)$/m.exec(text)?.[1] ?? ""));
  const matcher = /^expect\((?:locator|page)\)\.(\w+)\(/.exec(first)?.[1];
  if (matcher === "toBeVisible") return `${target} did not appear`;
  if (matcher === "toHaveCount" && field("Expected") === "0") return `${target} is still on the screen`;
  if (matcher === "toBeFocused") return `${target} does not have the keyboard focus`;
  if (matcher === "toHaveURL") return `the page is ${code(unquote(field("Received string")))}, not the one recorded`;
  if (matcher === "toHaveTitle") return `the page title is ${code(unquote(field("Received")))}, not ${code(unquote(field("Expected")))}`;
  // An accessibility check (expect.poll(...).toEqual([])): the problems it measured, as the diff lists them
  if (/^expect\(received\)\.toEqual\(expected\)/.test(first)) {
    const unquoted = (value: string): string => {
      try {
        return String(JSON.parse(value));
      } catch {
        return value.slice(1, -1);
      }
    };
    const found = [...text.matchAll(/^\+\s+("(?:\\.|[^"\\])*"),?$/gm)].map((m) => unquoted(m[1] as string));
    if (found.length) return found.map(code).join(", ");
  }
  const action = /^locator\.(\w+): (.*)$/.exec(first);
  if (action) return `could not ${VERBS[action[1] as string] ?? action[1]} ${target}: ${code(action[2] as string)}`;
  const page = /^page\.goto: (.*)$/.exec(first)?.[1];
  if (page) return `the page did not open: ${code(page)}`;
  return code(first || "unknown error");
}

/** The check on a line of a compiled test: what it is about, and what it should be. */
export function describeCheck(line: string): [string, string] | undefined {
  if (/\)\.toBeVisible\(/.test(line)) return [describeLocator(line), "visible"];
  if (/\.toHaveCount\(0\b/.test(line)) return [describeLocator(line), "hidden"];
  if (/\)\.toBeFocused\(/.test(line)) return [describeLocator(line), "focused"];
  const title = /\.toHaveTitle\(("(?:\\.|[^"\\])*")/.exec(line)?.[1];
  if (title) return ["the page title", code(JSON.parse(title) as string)];
  // compile.ts writes a url check as /^[^:]+:\/\/[^/]+<path>(#.*)?$/
  const path = /\.toHaveURL\(\/\^\[\^:\]\+:\\\/\\\/\[\^\/\]\+(.*?)(?:\(#\.\*\)\?)?\$\//.exec(line)?.[1];
  if (path !== undefined) return ["the page", code(path.replace(/\\(.)/g, "$1"))];
  // The accessibility checks compile.ts writes as expect.poll(() => problems(<locator>, <measure>))
  if (/\bproblems\(.*, targetSize\)/.test(line)) return [describeLocator(line), "at least 24 x 24 px"];
  if (/\bproblems\(.*, accessibleName\)/.test(line)) return [describeLocator(line), "named, not only by a placeholder"];
  if (/\bproblems\(.*, textContrast\)/.test(line)) return [describeLocator(line), "readable, with enough contrast"];
  if (/\bproblemsAtZoom\(page\)/.test(line)) return ["the page at 200% zoom", "free of sideways scrolling and of cut or overlapping content"];
  if (/\bproblemsWithReducedMotion\(page\)/.test(line)) return ["the page with reduced motion", "still"];
  if (/\bproblemsWithReducedMotion\(page, /.test(line)) return [`${describeLocator(line)} with reduced motion`, "still"];
  return undefined;
}

/** The known bugs of a compiled test: for each id, the title of its step and its check. */
export function knownBugsIn(source: string): Map<string, { step: string; check?: [string, string] }> {
  const bugs = new Map<string, { step: string; check?: [string, string] }>();
  const lines = source.split("\n");
  let step = "";
  lines.forEach((line, i) => {
    const title = /await test\.step\(("(?:\\.|[^"\\])*")/.exec(line)?.[1];
    if (title) step = JSON.parse(title) as string;
    const id = /await knownBug\(("(?:\\.|[^"\\])*")/.exec(line)?.[1];
    if (id) bugs.set(JSON.parse(id) as string, { step, check: describeCheck(lines[i + 1] ?? "") });
  });
  return bugs;
}

/** A path name in bold when it is a plain file name (a trace id), as code otherwise. */
const label = (path: string): string => (/^[\w./-]+$/.test(path) ? `**${path}**` : code(path));
const line = (item: Item): string => `- ${label(item.path)} (${item.engines.join(", ")}) ${item.text}.`;

function add(list: Map<string, Item>, path: string, key: string, text: string, engine: string): void {
  const item = list.get(`${path}\n${key}`) ?? { path, text, engines: [] };
  item.engines.push(engine);
  list.set(`${path}\n${key}`, item);
}

export function summarize(report: Report, options: Options): Summary {
  const specs: JsonSpec[] = [];
  const collect = (suite: JsonSuite): void => {
    specs.push(...(suite.specs ?? []));
    (suite.suites ?? []).forEach(collect);
  };
  (report.suites ?? []).forEach(collect);
  // The same test can come once per engine: count the titles of each file
  const titles = new Map<string, Set<string>>();
  for (const spec of specs) titles.set(spec.file, (titles.get(spec.file) ?? new Set()).add(spec.title));

  const passedOn = new Map<string, string[]>();
  const failedPaths = new Set<string>();
  const failures = new Map<string, Item>();
  const known = new Map<string, Item>();
  const fixed = new Map<string, Item>();
  for (const spec of specs) {
    // A compiled test is one test per file, named after its trace: the file name is the path
    const name = spec.file.replace(/\.(spec|test)\.[cm]?[jt]sx?$/, "");
    const path = (titles.get(spec.file)?.size ?? 1) > 1 ? `${name} › ${spec.title}` : name;
    const file = join(options.tests, spec.file);
    const bugsInSource = existsSync(file) ? knownBugsIn(readFileSync(file, "utf8")) : new Map();
    for (const test of spec.tests) {
      const engine = ENGINES[test.projectName] ?? test.projectName;
      const result = test.results[test.results.length - 1];
      if (test.status === "skipped" || !result) continue;
      if (test.status === "unexpected") {
        failedPaths.add(path);
        const step = [...(result.steps ?? [])].reverse().find((s) => s.error);
        const errors = result.errors ?? [];
        const error = step?.error ?? errors.find((e) => !/^Test timeout of/.test(e.message ?? "")) ?? errors[0];
        const reason = plainReason(error?.message ?? "unknown error");
        const text = step ? `failed at ${code(step.title)}: ${reason}` : `failed before its first step: ${reason}`;
        add(failures, path, text, text, engine);
      } else passedOn.set(path, [...(passedOn.get(path) ?? []), engine]);

      for (const annotation of result.annotations ?? test.annotations ?? []) {
        if (annotation.type !== "known bug" && annotation.type !== "bug fixed") continue;
        const id = (annotation.description ?? "").split(" ")[0] ?? "";
        const bug = bugsInSource.get(id);
        const isKnown = annotation.type === "known bug";
        let text = `check ${code(id)}`;
        if (bug?.check) text = `${bug.check[0]} ${isKnown ? "should be" : "is"} ${bug.check[1]}${isKnown ? "" : " now"} (${text})`;
        if (bug?.step) text = `at ${code(bug.step)}: ${text}`;
        add(isKnown ? known : fixed, path, id, text, engine);
      }
    }
  }

  const passed = [...passedOn].filter(([path]) => !failedPaths.has(path));
  const total = new Set([...passedOn.keys(), ...failedPaths]).size;
  const bugCounts = [known.size ? plural(known.size, "known bug still there", "known bugs still there") : "", fixed.size ? plural(fixed.size, "bug fixed", "bugs fixed") : ""];
  let headline = failedPaths.size ? `${failedPaths.size} of ${plural(total, "path", "paths")} failed` : total ? `${plural(total, "path", "paths")} passed` : "no path replayed";
  headline = [headline, ...bugCounts].filter(Boolean).join(", ");

  const out = [`### web-agent-testers: ${headline}`, ""];
  // A plain address stays a link to the site; anything else is shown as code
  const site = options.baseUrl && (/^https?:\/\/[\w.:/~%?=&#+-]+$/.test(options.baseUrl) ? options.baseUrl : code(options.baseUrl));
  out.push(`The tests of ${code(options.tests)} replayed${site ? ` on ${site}` : ""}, with no model.`, "");
  const errors = (report.errors ?? []).map((e) => plainReason(e.message ?? ""));
  if (errors.length) out.push("**The replay could not run every test**", "", ...errors.map((e) => `- ${e}`), "");
  if (failures.size) out.push("**Failed**", "", ...[...failures.values()].map(line), "");
  if (known.size) out.push("**Known bugs still there**", "", ...[...known.values()].map(line), "", "These checks were false when the paths were recorded. They are reported, they do not fail the replay.", "");
  if (fixed.size) {
    out.push("**Bugs fixed**", "", ...[...fixed.values()].map(line), "");
    out.push('For the replay to fail if one comes back, remove `"observed": "failed"` from its check in the trace, then compile the test again (`wat compile`).', "");
  }
  if (passed.length) out.push("<details><summary>Passed</summary>", "", ...passed.map(([path, engines]) => `- ${label(path)} (${engines.join(", ")})`), "", "</details>", "");
  const links = [options.reportUrl ? `[HTML report and screenshots](${options.reportUrl})` : "", options.runUrl ? `[run](${options.runUrl})` : ""].filter(Boolean);
  if (links.length) out.push(links.join(" · "), "");
  return { markdown: out.join("\n"), passed: passed.length, failed: failedPaths.size, knownBugs: known.size, bugsFixed: fixed.size };
}

function main(): void {
  const [reportFile, outFile] = process.argv.slice(2);
  if (!reportFile || !outFile) throw new Error("node action/summary.ts <report.json> <summary.md>");
  const env = process.env;
  const report: Report = existsSync(reportFile) ? JSON.parse(readFileSync(reportFile, "utf8")) : { errors: [{ message: "Playwright wrote no report: see the log of the replay step" }] };
  const summary = summarize(report, { tests: env.WAT_TESTS ?? "web-agent-testers/tests", baseUrl: env.BASE_URL, reportUrl: env.WAT_REPORT_URL || undefined, runUrl: env.WAT_RUN_URL || undefined });
  writeFileSync(outFile, summary.markdown);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, summary.markdown);
  const outputs = { passed: summary.passed, failed: summary.failed, "known-bugs": summary.knownBugs, "bugs-fixed": summary.bugsFixed };
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, Object.entries(outputs).map(([k, v]) => `${k}=${v}\n`).join(""));
  console.log(summary.markdown);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
