/**
 * Gets the replay ready for the GitHub Action: finds the project's own @playwright/test,
 * or installs the version the plugin uses and links it next to the tests, then says which
 * engines the tests need. Each test replays on its persona's engine (the one its compiled
 * test names, else the default engine of its Playwright device), or on every engine of the
 * `browsers` input: the phone tests on every one but Firefox, which has no phone emulation.
 *
 *   node action/setup.ts <tests folder> [browsers]
 *
 * Writes to $GITHUB_OUTPUT (or prints): cli (Playwright's command line), engines (to install),
 * link (to remove at the end, if Playwright was linked next to the tests) and output (a new
 * folder for the reports).
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PLAYWRIGHT_VERSION = "1.63.0";
type Engine = "chromium" | "webkit" | "firefox";
const ENGINES: Engine[] = ["chromium", "webkit", "firefox"];
const isEngine = (value: unknown): value is Engine => ENGINES.includes(value as Engine);

export interface Project {
  name: Engine;
  use: { browserName: Engine };
  testMatch?: RegExp[];
  testIgnore?: RegExp[];
}

/** Playwright's devices, as much of them as the engines need. */
type Devices = Record<string, { defaultBrowserType?: string; isMobile?: boolean }>;

/** The test files of a folder, as Playwright finds them by default (node_modules left out). */
export function specFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "node_modules" ? [] : specFiles(path);
      return entry.isFile() && /\.(spec|test)\.[cm]?[jt]sx?$/.test(entry.name) ? [path] : [];
    });
}

/** The engines of the `browsers` input ("chromium, webkit"), or none: each test on its persona's engine. */
export function parseBrowsers(value: string): Engine[] {
  const words = [...new Set(value.toLowerCase().split(/[\s,]+/).filter(Boolean))];
  const unknown = words.find((word) => !isEngine(word));
  if (unknown) throw new Error(`Unknown engine "${unknown}" in browsers: use ${ENGINES.join(", ")}, or leave it empty to replay each test on its persona's engine`);
  return words.filter(isEngine);
}

/** The Playwright device a test emulates, as compiled tests write it: ...devices["Pixel 7"]. */
export function deviceOf(source: string): string | undefined {
  return /devices\[\s*(["'`])(.+?)\1\s*\]/.exec(source)?.[2];
}

/**
 * The engine of a test's persona: the one the compiler wrote when it is not the device's own
 * (`defaultBrowserType: "firefox"` for a persona on Desktop Chrome with Firefox as its browser),
 * else the device's default engine. A test with no device, or one this Playwright does not know,
 * runs on Playwright's default, Chromium.
 */
export function engineOf(source: string, devices: Devices): Engine {
  const own = /^\s*defaultBrowserType:\s*(["'`])(\w+)\1/m.exec(source)?.[2];
  if (isEngine(own)) return own;
  const device = deviceOf(source);
  const engine = device ? devices[device]?.defaultBrowserType : undefined;
  return isEngine(engine) ? engine : "chromium";
}

/** Whether a test emulates a phone (or a tablet), which Playwright cannot do in Firefox. A test with no device is desktop. */
export function isPhone(source: string, devices: Devices): boolean {
  const device = deviceOf(source);
  return device !== undefined && devices[device]?.isMobile === true;
}

/** Patterns for exactly these files: Playwright matches them against the absolute path. */
const exactly = (files: string[]): RegExp[] => files.map((file) => new RegExp(`^${file.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")}$`));

/**
 * One project per engine. With engines given, every test replays on each of them, except the
 * phone tests on Firefox (an engine left with no test is dropped). With none, each test replays
 * on its persona's engine.
 */
export function projectsFor(files: string[], browsers: Engine[], devices: Devices): Project[] {
  const sources = new Map(files.map((file) => [file, readFileSync(file, "utf8")]));
  if (browsers.length) {
    const phones = files.filter((file) => isPhone(sources.get(file) ?? "", devices));
    return browsers.flatMap((engine): Project[] => {
      if (engine !== "firefox" || !phones.length) return [{ name: engine, use: { browserName: engine } }];
      return phones.length === files.length ? [] : [{ name: engine, use: { browserName: engine }, testIgnore: exactly(phones) }];
    });
  }
  const byEngine = new Map<Engine, string[]>();
  for (const file of files) {
    const engine = engineOf(sources.get(file) ?? "", devices);
    byEngine.set(engine, [...(byEngine.get(engine) ?? []), file]);
  }
  return [...byEngine].map(([engine, list]) => ({ name: engine, use: { browserName: engine }, testMatch: exactly(list) }));
}

/** The folder of the @playwright/test the tests import, if they find one. */
export function findPlaywright(tests: string): string | undefined {
  try {
    return dirname(createRequire(join(tests, "index.js")).resolve("@playwright/test/package.json"));
  } catch {
    return undefined;
  }
}

/** Installs @playwright/test outside the repository and links it next to the tests, so that they import it. */
function install(tests: string): void {
  const dir = join(process.env.RUNNER_TEMP ?? tmpdir(), "web-agent-testers-playwright");
  const link = join(tests, "node_modules");
  if (existsSync(link)) fail(`${link} has no @playwright/test: install it in your project (npm install -D @playwright/test) and run npm ci before this action`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), '{ "private": true }\n');
  console.log(`The project has no @playwright/test: installing ${PLAYWRIGHT_VERSION}, the version the plugin uses`);
  const npm = spawnSync("npm", ["install", "--no-audit", "--no-fund", `@playwright/test@${PLAYWRIGHT_VERSION}`], { cwd: dir, stdio: "inherit", shell: process.platform === "win32" });
  if (npm.status !== 0) fail("npm install @playwright/test failed: see the log above");
  symlinkSync(join(dir, "node_modules"), link, "junction");
  output("link", link); // at once, so that the link is removed even if a later step fails
}

function output(key: string, value: string): void {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
  else console.log(`${key}=${value}`);
}

function fail(message: string): never {
  console.error(process.env.GITHUB_ACTIONS === "true" ? `::error title=web-agent-testers::${message}` : message);
  process.exit(1);
}

function main(): void {
  const [folder = "web-agent-testers/tests", browsersInput = ""] = process.argv.slice(2);
  const tests = resolve(folder);
  if (!existsSync(tests) || !statSync(tests).isDirectory()) fail(`No folder ${folder}: set the tests input to the folder of the compiled tests`);
  const files = specFiles(tests);
  if (!files.length) fail(`No test in ${folder}: the compiled tests end in .spec.ts`);
  let browsers: Engine[] = [];
  try {
    browsers = parseBrowsers(browsersInput);
  } catch (e) {
    fail((e as Error).message);
  }

  const own = findPlaywright(tests);
  if (!own) install(tests);
  const playwright = own ?? findPlaywright(tests) ?? fail("Playwright was installed but the tests do not find it");
  const version = (JSON.parse(readFileSync(join(playwright, "package.json"), "utf8")) as { version: string }).version;
  const { devices } = createRequire(join(tests, "index.js"))("@playwright/test");
  const projects = projectsFor(files, browsers, devices);
  if (!projects.length) fail("Every test emulates a phone, and Playwright has no phone emulation in Firefox: add chromium or webkit to the browsers input");
  const engines = projects.map((p) => p.name);
  console.log(`Playwright ${version}${own ? " (the project's own)" : ""}, ${files.length} test file(s) in ${relative(process.cwd(), tests) || "."}, on ${engines.join(", ")}`);
  const phones = projects.find((p) => p.name === "firefox")?.testIgnore?.length;
  if (phones) console.log(`${phones} phone test(s) not on Firefox: Playwright has no phone emulation in Firefox`);
  output("cli", join(playwright, "cli.js"));
  output("engines", engines.join(" "));
  output("output", mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), "web-agent-testers-")));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
