// The recorder end to end: a real browser (Chromium) on the demo shop, driven by the wat commands.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WAT = join(import.meta.dirname, "../plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-test-"));
// The shop runs in its own process: execFileSync blocks this one while a command runs.
let server: ChildProcess;
const port = 4300 + Math.floor(Math.random() * 500);
const url = `http://127.0.0.1:${port}/`;

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", "nadia"], {
    env: { ...process.env, WAT_OUT: OUT, SHOP_PASSWORD: "hunter2-not-in-trace" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
}

before(async () => {
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), String(port)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ready) => server.stdout?.once("data", ready));
});

after(() => {
  try {
    wat("stop");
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
