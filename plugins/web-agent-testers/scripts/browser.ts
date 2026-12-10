/**
 * The tester's browser: one Playwright page kept open between commands, and the
 * recorder that turns each command into a step of an ECR trace.
 *
 * Each `wat` command is a separate process, so the page lives here, behind a small
 * HTTP server on 127.0.0.1 that only answers requests carrying the key written to a
 * file of this user (the site under test can reach 127.0.0.1 too, but cannot read it).
 *
 * Every action goes through the locator that will be written in the test, after the
 * recorder checked that this locator finds exactly the element the tester chose. So
 * what was explored is what the compiled test replays.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { elementNumber, listElements } from "./page.js";
import { RunLog } from "./runlog.ts";
import { ADAPTER_ID, TRACE_SCHEMA, type Action, type Browser, type Check, type Oracle, type Param, type Step, type Target, type Text, type Trace } from "./trace.ts";

export interface Settings {
  url: string;
  persona: { id: string; profile: string; goal: string; locale?: string };
  device: string;
  /** The engine to run instead of the device's own. */
  browser?: Browser;
  theme?: "light" | "dark";
  reduceMotion?: boolean;
  increaseContrast?: boolean;
  outDir: string;
  port: number;
  keyFile: string;
}

interface ElementInfo {
  n: number;
  kind: string;
  role: string;
  name: string;
  label: string;
  placeholder: string;
  testId: string;
  text: string;
  value: string;
  options?: string[];
  small: boolean;
  placeholderOnly: boolean;
}

/** Where Playwright is: WAT_PLAYWRIGHT, the project in the current folder, or the folder `wat setup` installs into. */
export function findPlaywright(home: string): string {
  const tries = [process.env.WAT_PLAYWRIGHT, join(process.cwd(), "package.json"), join(home, "package.json")].filter(Boolean) as string[];
  for (const from of tries) {
    try {
      if (from.endsWith("package.json")) return createRequire(from).resolve("playwright");
      return createRequire(join(from, "x.js")).resolve(from);
    } catch {
      // next place
    }
  }
  throw new Error(`Playwright is not installed: run "wat setup" once (installs into ${home})`);
}

/** Playwright from the project, from WAT_PLAYWRIGHT, or from the folder `wat setup` installs into. */
export function loadPlaywright(home: string): any {
  return createRequire(import.meta.url)(findPlaywright(home));
}

/** Starts an engine headless and opens a blank page. Returns why it does not start, or "" when it does. */
export async function engineError(pw: any, engine: string): Promise<string> {
  let browser: any;
  try {
    browser = await pw[engine].launch({ headless: true });
    const page = await browser.newPage();
    await page.close();
    return "";
  } catch (e) {
    return String((e as Error).message ?? e) || "unknown error";
  } finally {
    await browser?.close().catch(() => {});
  }
}

/** Where the user runs wat, to write commands they can paste as they are. */
export interface Host {
  platform: string; // process.platform
  node: string; // process.execPath
  cli: string; // cli.js of the Playwright that wat uses
  root: boolean; // already root: no sudo
}

const SYSTEM_DEPENDENCIES = "https://playwright.dev/docs/browsers#install-system-dependencies";

/** Playwright's error as plain lines: no colours, no box, no call log, no stack. */
function plainLines(error: string): string[] {
  const text = error.replace(/\x1b\[[0-9;]*m/g, "").split(/\nCall log:|\n\s+at /)[0] ?? "";
  return text
    .split("\n")
    .map((line) => line.replace(/[╔╗╚╝║═]/g, "").replace(/^\s*browserType\.launch:/, "").replace(/^\s*\[pid=\d+\]\[\w+\]/, "").trim())
    .filter((line) => line && !/^(<launching>|<launched>|Browser logs:|<3 Playwright Team)/.test(line));
}

/**
 * What to tell the user when an engine does not start: which engine, the personas that need it
 * (as "id: device"), and what to do next. `error` is the message Playwright gave.
 */
export function cannotStart(engine: string, users: string[], error: string, host: Host): string {
  const lines = plainLines(error);
  const out = [`${engine}: does not start (${users.join(", ") || "no persona uses it"})`];
  const quote = (path: string): string => `"${path}"`;
  const cli = `${quote(host.node)} ${quote(host.cli)}`;
  const libraries = /Host system is missing dependencies|error while loading shared libraries/.test(error);
  if (libraries && host.platform === "linux") {
    // Playwright names the libraries (libgtk-4.so.1), or the Ubuntu packages that hold them after "apt-get install"
    const sonames = lines.join("\n").match(/\blib[\w.+-]*?\.so(?:\.\d+)*\b/g) ?? [];
    const apt = /apt-get install ((?:.*\\\n)*.*)/.exec(lines.join("\n"))?.[1]?.split(/[\\\s]+/).filter(Boolean) ?? [];
    const missing = [...new Set(sonames.length ? sonames : apt)];
    out.push(
      `  This Linux lacks system libraries that ${engine} needs${missing.length ? `: ${missing.join(", ")}` : ""}.`,
      "  On Debian or Ubuntu (WSL included), install them with:",
      `    ${host.root ? "" : "sudo "}${cli} install-deps ${engine}`,
      `  On another system, see ${SYSTEM_DEPENDENCIES}`,
      "  Then check again with: wat setup --check",
    );
  } else if (/Executable doesn't exist at /.test(error)) {
    out.push(`  Its browser is not downloaded (${lines[0]}). Download it with:`, `    ${cli} install ${engine}`, "  Then check again with: wat setup --check");
  } else {
    out.push(...(lines.length ? lines : [error.slice(0, 300)]).slice(0, 8).map((line) => `  ${line}`));
    out.push(`  Run "wat setup" again. If ${engine} still does not start, see ${SYSTEM_DEPENDENCIES}`);
  }
  return out.join("\n");
}

const KEYS = ["Enter", "Escape", "Tab", "Backspace", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Home", "End", "PageUp", "PageDown"];

export class Recorder {
  pw: any;
  settings: Settings;
  browser: any;
  context: any;
  page: any;
  events = new Map<string, [string, number]>();
  steps: Step[] = [];
  params = new Map<string, Param>();
  shot = 0;
  saved: string[] = [];
  origin: string;
  startPath: string;
  /** The element the current command used, for the run log. */
  used?: ElementInfo;

  constructor(pw: any, settings: Settings) {
    this.pw = pw;
    this.settings = settings;
    const url = new URL(settings.url);
    this.origin = url.origin;
    this.startPath = url.pathname + url.search;
  }

  async open(): Promise<void> {
    const device = this.settings.device === "desktop" ? "Desktop Chrome" : this.settings.device;
    const descriptor = this.pw.devices[device];
    if (!descriptor) throw new Error(`Unknown device "${device}": use a Playwright device name, such as "iPhone 15" or "Desktop Chrome"`);
    const { defaultBrowserType, ...options } = descriptor;
    this.browser ??= await this.pw[this.settings.browser ?? defaultBrowserType].launch({ headless: true });
    this.context = await this.browser.newContext({
      ...options,
      locale: this.settings.persona.locale ?? "en-US",
      colorScheme: this.settings.theme ?? "light",
      reducedMotion: this.settings.reduceMotion ? "reduce" : "no-preference",
      contrast: this.settings.increaseContrast ? "more" : "no-preference",
      // WAT_VIDEO=1 films the tester's screen (for a demo); it changes nothing in the trace
      ...(process.env.WAT_VIDEO === "1" ? { recordVideo: { dir: join(this.settings.outDir, "runs", this.settings.persona.id, "video"), size: options.viewport } } : {}),
    });
    this.page = await this.context.newPage();
    this.watch(this.page);
    this.context.on("page", (page: any) => page !== this.page && this.watch(page, true));
    this.steps = [];
    this.params = new Map();
    await this.run({ kind: "goto", path: this.startPath }, "Open the site");
  }

  watch(page: any, opened = false): void {
    page.on("pageerror", (e: Error) => this.note(`page error: ${e.message}`));
    page.on("console", (m: any) => m.type() === "error" && this.note(`console error: ${m.text()}`));
    page.on("response", (r: any) => r.status() >= 400 && this.note(`HTTP ${r.status()} ${r.url()}`));
    page.on("requestfailed", (r: any) => !/abort|cancel/i.test(r.failure()?.errorText ?? "") && this.note(`request failed: ${r.url()}`));
    if (opened) {
      this.note("the site opened a new tab: the test follows the page that was open before");
    }
  }

  /** What went wrong since the last screen; the same message with other numbers is counted once. */
  note(text: string): void {
    const key = text.replace(/\d+/g, "#");
    const seen = this.events.get(key);
    if (seen) seen[1] += 1;
    else if (this.events.size < 40) this.events.set(key, [text.slice(0, 300), 0]);
  }

  locatorFor(target: Target, values: Map<string, string> = new Map()): any {
    const t = (value: Text): string => (typeof value === "string" ? value : (values.get(value.param) ?? ""));
    let loc: any;
    if ("testId" in target) loc = this.page.getByTestId(target.testId);
    else if ("role" in target) loc = target.name === undefined ? this.page.getByRole(target.role) : this.page.getByRole(target.role, { name: t(target.name), exact: true });
    else if ("label" in target) loc = this.page.getByLabel(t(target.label), { exact: true });
    else if ("placeholder" in target) loc = this.page.getByPlaceholder(t(target.placeholder), { exact: true });
    else loc = this.page.getByText(t(target.text), { exact: true });
    return target.nth === undefined ? loc : loc.nth(target.nth);
  }

  /** The most readable locator that finds exactly element n, checked on the live page. */
  async targetFor(n: number): Promise<{ target: Target; info: ElementInfo }> {
    const info = (await this.page.evaluate(listElementInfo, n)) as ElementInfo | null;
    const handle = await this.page.evaluateHandle(elementNumber, n);
    if (!info || !(await handle.evaluate((el: unknown) => el !== null))) {
      throw new Error(`There is no element ${n} on the screen any more: run "wat look" and use a number from the new list`);
    }
    this.used = info;
    const candidates: Target[] = [];
    if (info.testId) candidates.push({ testId: info.testId });
    if (info.placeholderOnly) candidates.push({ placeholder: info.placeholder }); // its name is only the placeholder
    if (info.role && info.name) candidates.push({ role: info.role, name: info.name });
    if (info.label) candidates.push({ label: info.label });
    if (info.placeholder) candidates.push({ placeholder: info.placeholder });
    if (info.text && info.text.length <= 80) candidates.push({ text: info.text });
    if (info.role) candidates.push({ role: info.role });
    let fallback: Target | undefined;
    for (const candidate of candidates) {
      const loc = this.locatorFor(candidate);
      const index: number = await loc.evaluateAll((els: unknown[], el: unknown) => els.indexOf(el), handle);
      if (index < 0) continue;
      const count: number = await loc.count();
      if (count === 1) return { target: candidate, info };
      fallback ??= { ...candidate, nth: index };
    }
    if (fallback) return { target: fallback, info };
    throw new Error(`Element ${n} has no name, label, text or role a test could find it by: report it (an unnamed control is an accessibility bug too)`);
  }

  /** While filming, rings the element about to be used, so a viewer can follow. */
  async showTarget(action: Action): Promise<void> {
    if (process.env.WAT_VIDEO !== "1" || !("target" in action)) return;
    await this.locatorFor(action.target)
      .evaluate((el: HTMLElement) => {
        el.style.outline = "4px solid #22c55e";
        el.style.outlineOffset = "2px";
        setTimeout(() => (el.style.outline = ""), 900);
      })
      .catch(() => {});
    await this.page.waitForTimeout(700);
  }

  async perform(action: Action, values: Map<string, string>): Promise<void> {
    const timeout = { timeout: 10000 };
    await this.showTarget(action);
    switch (action.kind) {
      case "goto":
        await this.page.goto(this.origin + action.path, { waitUntil: "domcontentloaded", timeout: 30000 });
        return;
      case "click":
        await this.locatorFor(action.target).click(timeout);
        return;
      case "hover":
        await this.locatorFor(action.target).hover(timeout);
        return;
      case "fill":
        await this.locatorFor(action.target).fill(typeof action.text === "string" ? action.text : (values.get(action.text.param) ?? ""), timeout);
        return;
      case "select":
        await this.locatorFor(action.target).selectOption({ label: typeof action.option === "string" ? action.option : (values.get(action.option.param) ?? "") }, timeout);
        return;
      case "check":
        await this.locatorFor(action.target).check(timeout);
        return;
      case "uncheck":
        await this.locatorFor(action.target).uncheck(timeout);
        return;
      case "press":
        await this.page.keyboard.press(action.key);
        return;
      case "scroll":
        await this.page.evaluate((up: boolean) => window.scrollBy(0, (up ? -1 : 1) * Math.round(window.innerHeight * 0.6)), action.direction === "up");
        return;
      case "back":
        await this.page.goBack({ timeout: 15000 });
        return;
    }
  }

  async settle(): Promise<void> {
    await this.page.waitForLoadState("domcontentloaded", { timeout: 10000 }).catch(() => {});
    await this.page.waitForTimeout(400);
  }

  /** Runs one action on the page and records it as a step. A failed action is not recorded. */
  async run(action: Action, intent?: string, values: Map<string, string> = new Map()): Promise<Step> {
    await this.perform(action, values);
    await this.settle();
    const step: Step = { id: `s${this.steps.length + 1}`, action, checkpoints: [] };
    if (intent) step.intent = intent;
    this.steps.push(step);
    return step;
  }

  /** Runs a check now. Returns whether it holds. */
  async holds(check: Check): Promise<boolean> {
    try {
      switch (check.kind) {
        case "visible":
          return await this.locatorFor(check.target).isVisible();
        case "notVisible":
          return (await this.locatorFor(check.target).filter({ visible: true }).count()) === 0;
        case "url": {
          const url = new URL(this.page.url());
          return url.pathname + url.search + url.hash === check.path || (!check.path.includes("#") && url.pathname + url.search === check.path);
        }
        case "title":
          return (await this.page.title()) === check.text;
      }
    } catch {
      return false;
    }
  }

  /** Adds a check to the last step: `held` must be true now, a bug (`failed`) must be false now. */
  async expect(check: Check, observed: "held" | "failed"): Promise<Oracle> {
    const ok = await this.holds(check);
    if (observed === "held" && !ok) throw new Error('This check is false on the page now. If it should be true, it is a bug: record it with "wat bug" instead');
    if (observed === "failed" && ok) throw new Error('This check is true on the page now, so it is not a bug: record it with "wat expect" instead');
    const step = this.steps[this.steps.length - 1] as Step;
    const oracle: Oracle = { id: `${step.id}-${check.kind}-${step.checkpoints.length + 1}`, check };
    if (observed === "failed") oracle.observed = "failed";
    step.checkpoints.push(oracle);
    return oracle;
  }

  async screen(): Promise<Record<string, unknown>> {
    await this.settle();
    const dir = join(this.settings.outDir, "runs", this.settings.persona.id);
    mkdirSync(dir, { recursive: true });
    this.shot += 1;
    const file = join(dir, `${String(this.shot).padStart(3, "0")}.png`);
    const state = await this.page.evaluate(listElements);
    await this.page.screenshot({ path: file, scale: "css", timeout: 30000 });
    const step = this.steps[this.steps.length - 1];
    if (step) step.evidence = { screen: file.split("/").slice(-3).join("/") };
    const events = [...this.events.values()].map(([t, more]) => (more ? `${t} (and ${more} more like it)` : t));
    this.events.clear();
    return { ...state, screenshot: file, url: this.page.url(), title: await this.page.title(), steps: this.steps.length, events };
  }

  /** Writes the path recorded so far as a trace, then starts a fresh path from the start page. */
  async save(name: string, now = new Date()): Promise<string> {
    if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(name)) throw new Error("A path name is lowercase letters, digits and dashes, such as add-to-cart");
    if (this.steps.length < 2) throw new Error("Nothing to save yet: this path has no step after opening the site");
    const context: Record<string, unknown> = { device: this.settings.device === "desktop" ? "Desktop Chrome" : this.settings.device };
    if (this.settings.browser) context.browser = this.settings.browser; // only when set: other traces stay as they were
    if (this.settings.theme) context.theme = this.settings.theme;
    if (this.settings.reduceMotion) context.reduceMotion = true;
    if (this.settings.increaseContrast) context.increaseContrast = true;
    const trace: Trace = {
      schema: TRACE_SCHEMA,
      id: `${this.settings.persona.id}-${name}`,
      adapter: { id: ADAPTER_ID, version: "0.1.0" },
      persona: { ...this.settings.persona, context },
      params: [...this.params.values()],
      invariants: [],
      steps: this.steps,
      evidence: { origin: this.origin },
      provenance: { exploredAt: now.toISOString(), agent: "web-agent-testers (Claude Code)" },
    };
    const dir = join(this.settings.outDir, "traces");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${trace.id}.trace.json`);
    writeFileSync(file, JSON.stringify(trace, null, 2) + "\n");
    this.saved.push(file);
    await this.context.close();
    await this.open();
    return file;
  }

  async close(): Promise<void> {
    await this.context?.close().catch(() => {}); // writes the video, if one is filmed
    await this.browser?.close();
  }
}

/** The details of element n, as the last listElements kept them (runs in the page). */
function listElementInfo(n: number): unknown {
  const all = (window as any).__watInfo as unknown[] | undefined;
  return all ? (all[n - 1] ?? null) : null;
}

/** One request: the command name and its arguments, as `wat` sends them. */
export interface Command {
  do: string;
  args: Record<string, any>;
}

export async function handle(rec: Recorder, cmd: Command): Promise<Record<string, unknown>> {
  const a = cmd.args;
  const values = new Map<string, string>(Object.entries((a.values ?? {}) as Record<string, string>));
  for (const p of (a.params ?? []) as Param[]) rec.params.set(p.name, p);
  const intent = typeof a.why === "string" && a.why ? a.why : undefined;
  const element = async (): Promise<Target> => (await rec.targetFor(Number(a.n))).target;
  switch (cmd.do) {
    case "ping":
      return { ok: true, browser: `${rec.browser.browserType().name()} ${rec.browser.version()}` };
    case "start": // the first screen, after wat start opened the site: a look the run log tells apart
    case "look":
      return rec.screen();
    case "click":
      await rec.run({ kind: "click", target: await element() }, intent);
      return rec.screen();
    case "fill":
      await rec.run({ kind: "fill", target: await element(), text: a.text as Text }, intent, values);
      return rec.screen();
    case "select":
      await rec.run({ kind: "select", target: await element(), option: a.option as Text }, intent);
      return rec.screen();
    case "hover":
    case "check":
    case "uncheck":
      await rec.run({ kind: cmd.do, target: await element() }, intent);
      return rec.screen();
    case "press":
      if (!KEYS.includes(a.key)) throw new Error(`Keys: ${KEYS.join(", ")}`);
      await rec.run({ kind: "press", key: a.key }, intent);
      return rec.screen();
    case "scroll":
      await rec.run({ kind: "scroll", direction: a.direction === "up" ? "up" : "down" }, intent);
      return rec.screen();
    case "back":
      await rec.run({ kind: "back" }, intent);
      return rec.screen();
    case "goto": {
      const url = new URL(String(a.path), rec.origin);
      if (url.origin !== rec.origin) throw new Error(`goto opens pages of the site under test only (${rec.origin}); follow its links to go elsewhere`);
      await rec.run({ kind: "goto", path: url.pathname + url.search + url.hash }, intent);
      return rec.screen();
    }
    case "expect":
    case "bug": {
      const check = await checkFrom(rec, a);
      const oracle = await rec.expect(check, cmd.do === "bug" ? "failed" : "held");
      return { ok: true, oracle };
    }
    case "save":
      return { ok: true, trace: await rec.save(String(a.name)) };
    default:
      throw new Error(`Unknown command: ${cmd.do}`);
  }
}

async function checkFrom(rec: Recorder, a: Record<string, any>): Promise<Check> {
  const what = String(a.what);
  if (what === "url") {
    const url = new URL(String(a.value), rec.page.url());
    return { kind: "url", path: url.pathname + url.search + url.hash };
  }
  if (what === "title") return { kind: "title", text: String(a.value) };
  if (what !== "visible" && what !== "hidden") throw new Error("wat expect|bug visible|hidden <number or text> | url <path> | title <text>");
  const kind = what === "visible" ? "visible" : "notVisible";
  if (/^\d+$/.test(String(a.value))) return { kind, target: (await rec.targetFor(Number(a.value))).target };
  return { kind, target: { text: String(a.value) } };
}

export async function serve(pw: any, settings: Settings): Promise<void> {
  const rec = new Recorder(pw, settings);
  const log = new RunLog(settings); // a new start of the same persona resumes its run log
  rec.shot = log.lastScreenshot(); // and numbers its screens after the earlier ones
  const key = randomBytes(16).toString("hex");
  let busy = Promise.resolve();
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const given = Buffer.from(String(req.headers["x-wat-key"] ?? ""));
    if (given.length !== key.length || !timingSafeEqual(given, Buffer.from(key))) {
      res.writeHead(403).end();
      return;
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      busy = busy.then(async () => {
        let out: Record<string, unknown>;
        let cmd: Command | undefined;
        rec.used = undefined;
        try {
          cmd = JSON.parse(body) as Command;
          out = cmd.do === "stop" ? { ok: true } : await handle(rec, cmd);
        } catch (e) {
          out = { error: String((e as Error).message ?? e).split("\n")[0]?.slice(0, 400) };
        }
        if (cmd && cmd.do !== "ping") await log.command(rec, cmd, out);
        res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(out));
        if (cmd?.do === "stop") {
          setImmediate(async () => {
            await rec.close();
            server.close();
            process.exit(0);
          });
        }
      });
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(settings.port, "127.0.0.1", () => resolve());
  });
  await rec.open();
  writeFileSync(settings.keyFile, key, { mode: 0o600 });
  console.log(`browser ready on port ${settings.port}`);
}
