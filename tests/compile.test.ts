import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { devices } from "@playwright/test";
import { compileToPlaywright, deviceEngine, hashInTest } from "../plugins/web-agent-testers/scripts/compile.ts";
import { hashTrace, parseTrace } from "../plugins/web-agent-testers/scripts/trace.ts";

const examples = readdirSync("examples/traces").map((f) => JSON.parse(readFileSync(`examples/traces/${f}`, "utf8")));

const minimal = (steps: unknown[], extra: Record<string, unknown> = {}) => ({
  schema: "ecr.trace/0",
  id: "t-1",
  adapter: { id: "web-playwright" },
  persona: { id: "t", profile: "p", goal: "g" },
  steps,
  provenance: { exploredAt: "2026-12-09T12:00:00Z" },
  ...extra,
});

test("L1: the same trace compiles to the same bytes", () => {
  for (const trace of examples) {
    assert.equal(compileToPlaywright(trace).content, compileToPlaywright(structuredClone(trace)).content);
  }
});

test("the examples match their checked-in tests", () => {
  for (const trace of examples) {
    const compiled = compileToPlaywright(trace);
    assert.equal(readFileSync(`examples/tests/${compiled.path}`, "utf8"), compiled.content);
    assert.equal(hashInTest(compiled.content), hashTrace(parseTrace(trace)));
  }
});

test("L3: each step maps to its own range of the test, in order", () => {
  for (const trace of examples) {
    const compiled = compileToPlaywright(trace);
    const lines = compiled.content.split("\n");
    assert.deepEqual(compiled.sourceMap.map((r) => r.stepId), trace.steps.map((s: { id: string }) => s.id));
    let previous = 0;
    for (const range of compiled.sourceMap) {
      assert.ok(range.startLine > previous && range.endLine >= range.startLine && range.endLine <= lines.length);
      assert.match(lines[range.startLine - 1] as string, new RegExp(`test\\.step\\("${range.stepId}`));
      previous = range.endLine;
    }
  }
});

test("L7: a secret is written by name and read from the environment", () => {
  const trace = minimal(
    [
      { id: "s1", action: { kind: "goto", path: "/login" } },
      { id: "s2", action: { kind: "fill", target: { label: "Password" }, text: { param: "PASSWORD" } } },
    ],
    { params: [{ name: "PASSWORD", secret: true }] },
  );
  const content = compileToPlaywright(trace).content;
  assert.match(content, /fill\(param\("PASSWORD"\)\)/);
  assert.match(content, /process\.env\[name\]/);
});

test("a known bug is checked without stopping the path", () => {
  const content = compileToPlaywright(examples.find((t) => t.id === "nadia-buy-assam")).content;
  assert.match(content, /await knownBug\("s3-visible-2", async \(\) => \{\n\s+await expect\(page\.getByText\("Cart \(1\)", \{ exact: true \}\)\)\.toBeVisible\(\{ timeout: 2000 \}\);/);
  assert.match(content, /type: "known bug"/);
});

test("every check compiles to a Playwright assertion", () => {
  const content = compileToPlaywright(
    minimal([
      {
        id: "s1",
        action: { kind: "goto", path: "/a?b=1" },
        checkpoints: [
          { id: "o1", check: { kind: "url", path: "/a?b=1" } },
          { id: "o2", check: { kind: "title", text: "A" } },
          { id: "o3", check: { kind: "notVisible", target: { role: "dialog" } } },
          { id: "o4", check: { kind: "visible", target: { testId: "x", nth: 2 } } },
        ],
      },
    ]),
  ).content;
  assert.ok(content.includes(String.raw`await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/a\?b=1(#.*)?$/);`));
  assert.ok(content.includes('await expect(page).toHaveTitle("A");'));
  assert.ok(content.includes('await expect(page.getByRole("dialog").filter({ visible: true })).toHaveCount(0);'));
  assert.ok(content.includes('await expect(page.getByTestId("x").nth(2)).toBeVisible();'));
});

test("a bad trace is refused with the place and the reason", () => {
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "click", target: { text: "A" } } }])), /first step opens a page/);
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "https://x.dev/" } }])), /a path starts with "\/"/);
  assert.throws(
    () => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "fill", target: { label: "A" }, text: { param: "X" } } }])),
    /parameter X is used but not declared/,
  );
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s1", action: { kind: "back" } }])), /used twice/);
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }], { invariants: [{ id: "i", check: { kind: "title", text: "A" }, observed: "failed" }] })), /invariant cannot be recorded as a bug/);
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/", extra: 1 } }])), /unknown field "extra"/);
});

test("the persona's engine is written only when it is not the device's own", () => {
  const use = (context: Record<string, unknown>) =>
    compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }], { persona: { id: "t", profile: "p", goal: "g", context } })).content;
  assert.ok(use({ device: "Desktop Chrome", browser: "firefox" }).includes('  ...devices["Desktop Chrome"],\n  defaultBrowserType: "firefox",\n'));
  assert.ok(use({ device: "iPhone SE", browser: "chromium" }).includes('  ...devices["iPhone SE"],\n  defaultBrowserType: "chromium",\n'));
  for (const context of [{ device: "Desktop Firefox", browser: "firefox" }, { device: "Desktop Firefox" }, { device: "iPhone SE", browser: "webkit" }]) {
    assert.ok(!use(context).includes("defaultBrowserType"), JSON.stringify(context));
  }
  assert.throws(() => use({ device: "Desktop Chrome", browser: "opera" }), /trace\.persona\.context: browser is "chromium", "webkit" or "firefox"/);
});

test("the compiler knows the engine Playwright opens each of its devices in", () => {
  for (const [name, device] of Object.entries(devices)) assert.equal(deviceEngine(name), device.defaultBrowserType, name);
});

test("a text cannot break out of its string", () => {
  const content = compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "click", target: { text: '"); process.exit(1); ("' } } }])).content;
  assert.ok(content.includes(String.raw`page.getByText("\"); process.exit(1); (\"", { exact: true })`));
});
