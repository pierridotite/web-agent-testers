// The recorder end to end: real browsers (Chromium, WebKit for an iPhone persona, Firefox for a
// Firefox persona) on the demo shop, driven by the wat commands.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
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
  const cli = join(ROOT, "node_modules/@playwright/test/cli.js");
  const json = execFileSync(process.execPath, [cli, "test", name, `--browser=${browser}`, "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  return JSON.parse(json).suites[0].specs[0].tests[0];
}

before(async () => {
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), String(port)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ready) => server.stdout?.once("data", ready));
});

after(() => {
  try {
    wat("stop", "--all");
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
