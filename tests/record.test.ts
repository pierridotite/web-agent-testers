// The recorder end to end: real browsers (Chromium, WebKit for an iPhone persona, Firefox for a
// Firefox persona) on the demo shop, driven by the wat commands.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-test-"));
// The shop runs in its own process: execFileSync blocks this one while a command runs.
let server: ChildProcess;
const port = 4300 + Math.floor(Math.random() * 500);
const url = `http://127.0.0.1:${port}/`;

function wat(...args: string[]): string {
  return watAs("nadia", ...args);
}

function watAs(as: string, ...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", as], {
    env: { ...process.env, WAT_OUT: OUT, SHOP_PASSWORD: "hunter2-not-in-trace" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
}

interface Result {
  projectName: string;
  results: { status: string }[];
  annotations: { type: string }[];
}

/** Replays a compiled test as written, on one engine, from a folder where it finds @playwright/test. */
function replay(name: string, browser: string): Result {
  if (!existsSync(join(OUT, "node_modules"))) symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  const json = execFileSync(process.execPath, [CLI, "test", name, `--browser=${browser}`, "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  return JSON.parse(json).suites[0].specs[0].tests[0];
}

/** Replays a compiled test of OUT as written, on Chromium and on WebKit: the result on each engine. */
function replayBoth(name: string): { projectName: string; status: string; error?: string }[] {
  let json: string;
  try {
    json = execFileSync(process.execPath, [CLI, "test", name, "--config", join(OUT, "replay.config.mjs"), "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
      cwd: OUT,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 120000,
    });
  } catch (e: any) {
    // A replay that fails exits non-zero, and its JSON report still says which step failed and why
    if (!String(e.stdout ?? "").trimStart().startsWith("{")) throw e;
    json = e.stdout;
  }
  const report = JSON.parse(json);
  const results = report.suites.flatMap((s: any) => s.specs).flatMap((spec: any) => spec.tests).map((t: any) => ({ projectName: t.projectName, status: t.results[0]?.status, error: t.results[0]?.error?.message }));
  // Errors outside a test, such as a browser that does not start, come in report.errors
  if (!results.length) throw new Error(`The replay of ${name} ran no test: ${report.errors?.map((e: any) => e.message).join("\n") || "none matched"}`);
  return results;
}

function assertReplays(name: string): void {
  const results = replayBoth(name);
  assert.deepEqual(results.map((r) => r.projectName).sort(), ["chromium", "webkit"]);
  for (const r of results) assert.equal(r.status, "passed", `${name} on ${r.projectName}: ${r.error}`);
}

before(async () => {
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), String(port)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ready) => server.stdout?.once("data", ready));
  // The compiled tests replay from OUT, where they find @playwright/test through this link
  symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  writeFileSync(
    join(OUT, "replay.config.mjs"),
    'export default { testDir: "tests", retries: 0, projects: [{ name: "chromium", use: { browserName: "chromium" } }, { name: "webkit", use: { browserName: "webkit" } }] };\n',
  );
});

after(() => {
  try {
    execFileSync(process.execPath, [WAT, "stop", "--all"], { env: { ...process.env, WAT_OUT: OUT }, stdio: "ignore", timeout: 120000 });
  } finally {
    server.kill();
  }
});

test("a path is recorded with checked locators and compiles to a test", () => {
  const first = wat("start", url);
  assert.match(first, /opened .* on Desktop Chrome/);
  assert.match(first, /\[13\] combobox "Bag size"/);
  assert.match(first, /textbox "you@example.com" \(no label: only a placeholder\)/);

  wat("select", "13", "100 g", "--why", "the bigger bag");
  wat("click", "14");
  assert.match(wat("expect", "visible", "Assam (100 g) is in your cart."), /check recorded/);
  assert.match(wat("bug", "visible", "Cart (1)"), /bug recorded/);
  assert.throws(() => wat("expect", "visible", "Cart (1)"), /false on the page now/);
  assert.throws(() => wat("click", "99"), /no element 99/);
  wat("fill", "22", "--secret", "SHOP_PASSWORD");
  const saved = wat("save", "first-path");
  assert.match(saved, /nadia-first-path\.spec\.ts/);

  const raw = readFileSync(join(OUT, "traces", "nadia-first-path.trace.json"), "utf8");
  assert.ok(!raw.includes("hunter2"), "the secret value is not in the trace");
  const trace = JSON.parse(raw);
  assert.deepEqual(trace.steps[1].action, { kind: "select", target: { role: "combobox", name: "Bag size", nth: 1 }, option: "100 g" });
  assert.deepEqual(trace.steps[2].action, { kind: "click", target: { role: "button", name: "Add Assam to cart" } });
  assert.deepEqual(trace.steps[2].checkpoints[1], { id: "s3-visible-2", check: { kind: "visible", target: { text: "Cart (1)" } }, observed: "failed" });
  assert.deepEqual(trace.steps[3].action, { kind: "fill", target: { placeholder: "you@example.com" }, text: { param: "SHOP_PASSWORD" } });
  assert.deepEqual(trace.params, [{ name: "SHOP_PASSWORD", secret: true }]);

  const spec = readFileSync(join(OUT, "tests", "nadia-first-path.spec.ts"), "utf8");
  assert.ok(!spec.includes("hunter2"));
  assert.match(spec, /fill\(param\("SHOP_PASSWORD"\)\)/);
  assert.ok(readdirSync(join(OUT, "runs", "nadia")).length >= 4, "one screenshot per page command");
});

test("after a save the next path starts fresh on the start page", () => {
  const look = wat("look");
  assert.match(look, /steps in this path: 1/);
  assert.match(look, /link "Cart \(0\)"/);
});

test("goto stays on the site under test", () => {
  assert.throws(() => wat("goto", "https://example.com/"), /pages of the site under test only/);
});

test("a path recorded on WebKit replays on WebKit with no edit", () => {
  // tom's device is an iPhone SE: wat opens it in WebKit, and the compiled test asks for it too
  assert.match(watAs("tom", "start", url), /opened .* on iPhone SE/);
  watAs("tom", "select", "8", "100 g");
  watAs("tom", "click", "9");
  watAs("tom", "expect", "visible", "Sencha (100 g) is in your cart.");
  watAs("tom", "bug", "visible", "Cart (1)");
  watAs("tom", "goto", "/cart.html");
  watAs("tom", "fill", "6", "tom@example.com");
  watAs("tom", "press", "Enter");
  watAs("tom", "expect", "visible", "Thank you! Your order is on its way.");
  watAs("tom", "save", "buy-sencha");
  const spec = readFileSync(join(OUT, "tests", "tom-buy-sencha.spec.ts"), "utf8");
  assert.match(spec, /devices\["iPhone SE"\]/);

  const result = replay("tom-buy-sencha", "webkit");
  assert.equal(result.projectName, "webkit");
  assert.equal(result.results[0]?.status, "passed");
  assert.ok(result.annotations.some((a) => a.type === "known bug"), "the cart counter bug is reported, not failed");
});

test("a path recorded on Firefox replays on Firefox with no edit", () => {
  // ines's device is Desktop Firefox: wat opens it in Firefox, and the compiled test asks for it too
  assert.match(watAs("ines", "start", url), /opened .* on Desktop Firefox in firefox \d+/);
  watAs("ines", "select", "18", "100 g");
  watAs("ines", "click", "19");
  watAs("ines", "expect", "visible", "Rooibos (100 g) is in your cart.");
  watAs("ines", "bug", "visible", "Cart (1)");
  watAs("ines", "click", "2");
  watAs("ines", "expect", "visible", "Rooibos, 100 g");
  watAs("ines", "fill", "6", "ines@example.com");
  watAs("ines", "click", "7");
  watAs("ines", "expect", "visible", "Thank you! Your order is on its way.");
  watAs("ines", "save", "buy-rooibos");
  const spec = readFileSync(join(OUT, "tests", "ines-buy-rooibos.spec.ts"), "utf8");
  assert.match(spec, /devices\["Desktop Firefox"\]/);
  assert.ok(!spec.includes("defaultBrowserType"), "the device's own engine is Firefox: nothing to add");

  const result = replay("ines-buy-rooibos", "firefox");
  assert.equal(result.projectName, "firefox");
  assert.equal(result.results[0]?.status, "passed");
  assert.ok(result.annotations.some((a) => a.type === "known bug"), "the cart counter bug is reported, not failed");
});

test("--browser runs a persona on another engine, and Firefox on a phone is refused", () => {
  // paul's device, Desktop Safari, opens in WebKit; with --browser firefox the running browser says Firefox
  assert.match(watAs("paul", "start", url, "--browser", "firefox"), /opened .* on Desktop Safari in firefox \d+/);
  watAs("paul", "click", "9");
  watAs("paul", "expect", "visible", "Sencha (50 g) is in your cart.");
  watAs("paul", "save", "add-sencha");
  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-add-sencha.trace.json"), "utf8"));
  assert.deepEqual(trace.persona.context, { device: "Desktop Safari", browser: "firefox", theme: "dark" });
  const spec = readFileSync(join(OUT, "tests", "paul-add-sencha.spec.ts"), "utf8");
  assert.ok(spec.includes('  ...devices["Desktop Safari"],\n  defaultBrowserType: "firefox",\n'), "the test asks for Firefox too");

  // Playwright does not support phone emulation in Firefox: tom's iPhone SE is refused before a browser starts
  assert.throws(() => watAs("tom", "start", url, "--browser", "firefox"), /persona "tom": browser "firefox" needs a desktop device/);
});

test("a tab the site opens is followed, and the compiled test follows it too", () => {
  // paul's device is Desktop Safari: recorded on WebKit, replayed on both engines
  assert.match(watAs("paul", "start", `${url}help.html`), /tab 1 of 1/);
  const opened = watAs("paul", "click", "5");
  assert.match(opened, /help\.html "Help - Pebble Tea"  tab 1 of 2/);
  assert.match(opened, /the site opened tab 2 \(\/terms\.html\): "wat tab 2" goes to it/);
  assert.throws(() => watAs("paul", "tab", "3"), /There is no tab 3: 2 tab\(s\) are open/);
  assert.match(watAs("paul", "tab", "2"), /terms\.html "Delivery terms - Pebble Tea"  tab 2 of 2/);
  watAs("paul", "expect", "visible", "Sent within two working days, by post.");
  assert.match(watAs("paul", "tab", "1"), /other tab: \[2\] .*terms\.html/);
  assert.throws(() => watAs("paul", "tab", "1"), /already in tab 1/);
  watAs("paul", "tab", "2");
  assert.match(watAs("paul", "close"), /tab 1 of 1/);
  assert.throws(() => watAs("paul", "close"), /This is the only tab/);

  // The chat is a popup that closes itself once the message is sent: the path goes on in tab 1
  watAs("paul", "click", "8");
  watAs("paul", "tab", "2");
  watAs("paul", "fill", "3", "Do you send to Belgium?");
  const sent = watAs("paul", "click", "4");
  assert.match(sent, /the site closed tab 2, the one you were in: you are back in tab 1/);
  assert.match(sent, /help\.html "Help - Pebble Tea"  tab 1 of 1/);
  watAs("paul", "expect", "visible", "Thanks for your message. We answer by email within a day.");
  watAs("paul", "save", "ask-a-question");

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-ask-a-question.trace.json"), "utf8"));
  const kinds = trace.steps.map((s: { action: { kind: string } }) => s.action.kind);
  assert.deepEqual(kinds, ["goto", "click", "switchTab", "switchTab", "switchTab", "closeTab", "click", "switchTab", "fill", "click", "switchTab"]);
  assert.deepEqual(trace.steps[10].action, { kind: "switchTab", tab: 1, closed: true });
  assert.equal(trace.steps[10].intent, "The site closed tab 2: back to tab 1");
  const spec = readFileSync(join(OUT, "tests", "paul-ask-a-question.spec.ts"), "utf8");
  assert.match(spec, /async \(\{ page, context \}\) => \{/);
  assert.match(spec, /await closesTab\(page, async \(\) => \{\n\s+await page\.getByRole\("button", \{ name: "Send", exact: true \}\)\.click\(\);\n\s+\}\);/);
  assertReplays("paul-ask-a-question");
});
