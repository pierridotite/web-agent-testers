// The run log: a real browser on the demo shop driven by the wat commands, then the log.jsonl
// and run.json it leaves in runs/<persona>/, field by field. And no secret in any file.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { lstatSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RunLog } from "../plugins/web-agent-testers/scripts/runlog.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-runlog-"));
const RUNS = join(OUT, "runs", "nadia");
// Made up, with a space and a slash so that an address would have to encode it
const SECRET = "Plum 42/never-in-a-file";
const TITLE = "Pebble Tea - loose leaf tea";
let server: ChildProcess;
let url = "";

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", "nadia"], {
    env: { ...process.env, WAT_OUT: OUT, SHOP_PASSWORD: SECRET },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
}

/** The log lines, each without its time (checked on its own). */
function logLines(dir = RUNS): { at: string[]; lines: Record<string, any>[] } {
  const lines = readFileSync(join(dir, "log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  return { at: lines.map(({ at }) => at), lines: lines.map(({ at: _, ...rest }) => rest) };
}

function summary(dir = RUNS): Record<string, any> {
  return JSON.parse(readFileSync(join(dir, "run.json"), "utf8"));
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    const stat = lstatSync(path);
    return stat.isDirectory() ? filesUnder(path) : stat.isFile() ? [path] : [];
  });
}

before(async () => {
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), "0"], { stdio: ["ignore", "pipe", "inherit"] });
  url = await new Promise((ready) => server.stdout?.once("data", (line) => ready(/http:\S+/.exec(String(line))?.[0] ?? "")));
});

after(() => {
  try {
    wat("stop", "--all");
  } finally {
    server.kill();
  }
});

const shopFlags = { unnamed: 0, placeholderOnly: 1, small: 0, sideways: false };

test("each command is a line of log.jsonl and run.json sums them up", () => {
  wat("start", url);
  wat("select", "13", "100 g", "--why", "the bigger bag");
  wat("click", "14");
  wat("bug", "visible", "Cart (1)");
  assert.throws(() => wat("click", "99"), /no element 99/);
  wat("fill", "22", "--secret", "SHOP_PASSWORD");
  wat("goto", "/missing.html");
  wat("save", "first-path");
  wat("stop");

  const { at, lines } = logLines();
  assert.equal(lines.length, 10);
  for (let i = 0; i < at.length; i++) {
    assert.equal(new Date(at[i] as string).toISOString(), at[i], "at is an ISO time");
    if (i) assert.ok((at[i] as string) >= (at[i - 1] as string), "in the order the commands ran");
  }
  assert.deepEqual(lines[0], { n: 1, command: "start", args: { url }, ok: true, url, title: TITLE, screenshot: "001.png", step: "s1", flags: shopFlags });
  assert.deepEqual(lines[1], {
    n: 2,
    command: "select",
    args: { n: 13, option: "100 g", why: "the bigger bag" },
    target: '[13] combobox "Bag size"',
    ok: true,
    url,
    title: TITLE,
    screenshot: "002.png",
    step: "s2",
    flags: shopFlags,
  });
  assert.deepEqual(lines[2], { n: 3, command: "click", args: { n: 14 }, target: '[14] button "Add Assam to cart"', ok: true, url, title: TITLE, screenshot: "003.png", step: "s3", flags: shopFlags });
  assert.deepEqual(lines[3], {
    n: 4,
    command: "bug",
    args: { what: "visible", value: "Cart (1)" },
    ok: true,
    url,
    title: TITLE,
    step: "s3",
    oracle: "s3-visible-1",
    check: { kind: "visible", target: { text: "Cart (1)" } },
    observed: "failed",
  });
  const { error, ...failed } = lines[4] as Record<string, any>;
  assert.match(error, /^There is no element 99 on the screen any more/);
  assert.deepEqual(failed, { n: 5, command: "click", args: { n: 99 }, ok: false, url, title: TITLE });
  // The secret is logged by its name, as the trace keeps it
  assert.deepEqual(lines[5], {
    n: 6,
    command: "fill",
    args: { n: 22, text: { param: "SHOP_PASSWORD" } },
    target: '[22] textbox "you@example.com"',
    ok: true,
    url,
    title: TITLE,
    screenshot: "004.png",
    step: "s4",
    flags: shopFlags,
  });
  const { events, ...missing } = lines[6] as Record<string, any>;
  assert.ok(events.includes(`HTTP 404 ${url}missing.html`), "what went wrong since the previous screen");
  assert.deepEqual(missing, {
    n: 7,
    command: "goto",
    args: { path: "/missing.html" },
    ok: true,
    url: `${url}missing.html`,
    title: "",
    screenshot: "005.png",
    step: "s5",
    flags: { unnamed: 0, placeholderOnly: 0, small: 0, sideways: false },
  });
  // save writes the path; the screen after it is the start page of the next path
  assert.deepEqual(lines[7], {
    n: 8,
    command: "save",
    args: { name: "first-path" },
    ok: true,
    url,
    title: TITLE,
    path: "first-path",
    trace: "traces/nadia-first-path.trace.json",
    test: "tests/nadia-first-path.spec.ts",
  });
  assert.ok(lstatSync(join(OUT, "traces/nadia-first-path.trace.json")).isFile() && lstatSync(join(OUT, "tests/nadia-first-path.spec.ts")).isFile());
  assert.deepEqual(lines[8], { n: 9, command: "look", args: {}, ok: true, url, title: TITLE, screenshot: "006.png", flags: shopFlags });
  assert.deepEqual(lines[9], { n: 10, command: "stop", args: {}, ok: true, url, title: TITLE });

  const s = summary();
  assert.ok(s.started <= (at[0] as string), "started before the first screen");
  assert.deepEqual(s, {
    persona: "nadia",
    device: "Desktop Chrome",
    engine: "chromium",
    locale: "en-GB",
    site: url,
    started: s.started,
    ended: at[9],
    commands: 10,
    screenshots: 6,
    failed: 1,
    paths: ["first-path"],
  });
  // The trace points at the same screens as the log
  const trace = JSON.parse(readFileSync(join(OUT, "traces/nadia-first-path.trace.json"), "utf8"));
  assert.deepEqual(
    trace.steps.map((step: { evidence: { screen: string } }) => step.evidence.screen),
    ["001.png", "002.png", "003.png", "004.png", "005.png"].map((f) => `runs/nadia/${f}`),
  );
});

test("a new start resumes the run: the log goes on and no earlier screen is overwritten", () => {
  const written = lstatSync(join(RUNS, "001.png")).mtimeMs;
  const before = summary();
  assert.match(wat("start", url), /runs\/nadia\/007\.png/);
  wat("stop");

  const { at, lines } = logLines();
  assert.equal(lines.length, 12);
  assert.deepEqual(lines[10], { n: 11, command: "start", args: { url }, ok: true, url, title: TITLE, screenshot: "007.png", step: "s1", flags: shopFlags });
  assert.deepEqual(lines[11], { n: 12, command: "stop", args: {}, ok: true, url, title: TITLE });
  assert.deepEqual(summary(), { ...before, ended: at[11], commands: 12, screenshots: 7 });
  assert.equal(lstatSync(join(RUNS, "001.png")).mtimeMs, written, "001.png was not written again");
  assert.deepEqual(readdirSync(RUNS).filter((f) => f.endsWith(".png")).sort(), ["001.png", "002.png", "003.png", "004.png", "005.png", "006.png", "007.png"]);
});

test("the secret's value is in no file of the output folder", () => {
  const files = filesUnder(OUT);
  for (const kind of ["log.jsonl", "run.json", ".trace.json", ".spec.ts", ".png"]) assert.ok(files.some((f) => f.endsWith(kind)), `a ${kind} file was written`);
  for (const file of files) assert.ok(!readFileSync(file).includes(SECRET), `${file} holds the secret`);
});

test("a secret the page shows back is replaced by its name in the log and the summary", async () => {
  const out = mkdtempSync(join(tmpdir(), "wat-runlog-unit-"));
  const log = new RunLog({ url: "http://127.0.0.1:9/", outDir: out, device: "desktop", persona: { id: "t" } });
  // A page that echoes a password in its address (a GET form), its title and its text
  const address = `http://127.0.0.1:9/login?password=${encodeURIComponent(SECRET).replace(/%20/g, "+")}`;
  const page = { url: () => address, title: async () => `Signed in with ${SECRET}` };
  const rec = { page, steps: [{ id: "s1" }, { id: "s2" }], used: { n: 3, kind: "field", role: "textbox", name: "Password", text: "" } };
  const fill = { n: 3, text: { param: "PASSWORD" }, params: [{ name: "PASSWORD", secret: true }], values: { PASSWORD: SECRET } };
  await log.command(rec, { do: "fill", args: fill }, { error: `The page refused ${SECRET}` });
  const screen = { url: address, title: await page.title(), screenshot: join(out, "runs/t/001.png"), elements: [{ kind: "text", name: SECRET }], events: [`HTTP 500 ${address}`], sideways: false };
  await log.command({ ...rec, used: { n: 1, kind: "text", role: "", name: SECRET, text: SECRET } }, { do: "click", args: { n: 1 } }, screen);

  const dir = join(out, "runs/t");
  const written = readFileSync(join(dir, "log.jsonl"), "utf8") + readFileSync(join(dir, "run.json"), "utf8");
  for (const form of [SECRET, encodeURIComponent(SECRET), encodeURIComponent(SECRET).replace(/%20/g, "+")]) assert.ok(!written.includes(form));
  const { lines } = logLines(dir);
  assert.deepEqual(lines[0]?.args, { n: 3, text: { param: "PASSWORD" } });
  assert.equal(lines[0]?.error, "The page refused [secret PASSWORD]");
  assert.equal(lines[1]?.url, "http://127.0.0.1:9/login?password=[secret PASSWORD]");
  assert.equal(lines[1]?.title, "Signed in with [secret PASSWORD]");
  assert.equal(lines[1]?.target, '[1] text "[secret PASSWORD]"');
  assert.deepEqual(lines[1]?.events, ["HTTP 500 http://127.0.0.1:9/login?password=[secret PASSWORD]"]);
  assert.equal(summary(dir).device, "Desktop Chrome");
});
