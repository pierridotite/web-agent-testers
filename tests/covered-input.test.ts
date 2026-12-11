// Checkboxes and radios drawn by their label over a hidden input (the size filters of many shops),
// through the wat commands, on a made-up page (tests/fixtures/pages/sizes.html): a click goes to
// the label, as for a person, and the compiled test does the same on the three engines.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { chromium } from "@playwright/test";
import { serveDemo } from "./serve-demo.ts";

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-covered-"));
let server: Server;
let base: string;

async function wat(...args: string[]): Promise<string> {
  try {
    const { stdout } = await run(process.execPath, [WAT, ...args, "--as", "nadia"], { env: { ...process.env, WAT_OUT: OUT }, timeout: 120000 });
    return stdout;
  } catch (e) {
    throw new Error(String((e as { stderr?: string }).stderr || (e as Error).message));
  }
}

/** The line of the screen list for this element, and its number. */
function line(screen: string, role: string, name: string): { n: string; text: string } {
  const found = new RegExp(`^\\[(\\d+)\\] ${role} "${name}".*$`, "m").exec(screen);
  assert.ok(found, `${role} "${name}" is not listed:\n${screen}`);
  return { n: found[1] as string, text: found[0] };
}

before(async () => {
  server = await serveDemo(0, { root: join(ROOT, "tests/fixtures/pages") });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  const projects = ["chromium", "webkit", "firefox"].map((name) => `{ name: "${name}", use: { browserName: "${name}" } }`).join(", ");
  writeFileSync(join(OUT, "replay.config.mjs"), `export default { testDir: "tests", retries: 0, projects: [${projects}] };\n`);
});

after(async () => {
  try {
    await run(process.execPath, [WAT, "stop", "--all"], { env: { ...process.env, WAT_OUT: OUT }, timeout: 120000 }).catch(() => undefined);
  } finally {
    server.close();
  }
});

test("Playwright will not click an input its label is drawn over: the label takes the click", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${base}/sizes.html`);
    const box = page.getByRole("checkbox", { name: "S", exact: true });
    await assert.rejects(box.click({ timeout: 1000 }), /<span>S<\/span> intercepts pointer events/);
    await assert.rejects(box.check({ timeout: 1000 }), /<span>S<\/span> intercepts pointer events/);
    await page.getByText("S", { exact: true }).check();
    assert.equal(await box.isChecked(), true);
  } finally {
    await browser.close();
  }
});

test("a checkbox or a radio drawn by its label is clicked through the label, and the test does the same", async () => {
  let screen = await wat("start", `${base}/sizes.html`);
  const s = line(screen, "checkbox", "S");
  assert.match(s.text, /value "not checked" \(its label is drawn over it: a click goes to the label\)$/, "the 40 px label is the target, not the 13 px input");
  assert.doesNotMatch(line(screen, "checkbox", "Gift wrap").text, /drawn over it/);

  screen = await wat("click", s.n);
  assert.match(line(screen, "checkbox", "S").text, /value "checked"/);
  assert.match(screen, /text "2 shirts found"/);
  screen = await wat("check", line(screen, "checkbox", "M").n);
  assert.match(screen, /text "4 shirts found"/);
  screen = await wat("uncheck", line(screen, "checkbox", "S").n);
  assert.match(screen, /text "2 shirts found"/);
  await wat("expect", "visible", "2 shirts found");
  screen = await wat("click", line(screen, "radio", "Fast").n);
  assert.match(line(screen, "radio", "Fast").text, /value "checked"/);
  await wat("expect", "visible", "Express delivery");
  screen = await wat("check", line(screen, "checkbox", "Gift wrap").n);
  assert.match(line(screen, "checkbox", "Gift wrap").text, /value "checked"/);

  const saved = await wat("save", "sizes");
  const trace = JSON.parse(readFileSync(resolve(/^trace: (\S+)$/m.exec(saved)?.[1] ?? ""), "utf8"));
  assert.deepEqual(
    trace.steps.slice(1).map((step: { action: unknown }) => step.action),
    [
      { kind: "click", target: { text: "S" } },
      { kind: "check", target: { text: "M" } },
      { kind: "uncheck", target: { text: "S" } },
      { kind: "click", target: { text: "Fast" } },
      { kind: "check", target: { role: "checkbox", name: "Gift wrap" } },
    ],
  );
  const { stdout } = await run(process.execPath, [CLI, "test", "--config", join(OUT, "replay.config.mjs"), "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "", BASE_URL: base },
    timeout: 180000,
  });
  const results = JSON.parse(stdout).suites.flatMap((x: any) => x.specs).flatMap((spec: any) => spec.tests);
  assert.deepEqual(results.map((t: any) => `${t.projectName} ${t.results[0].status}`).sort(), ["chromium passed", "firefox passed", "webkit passed"]);
});
