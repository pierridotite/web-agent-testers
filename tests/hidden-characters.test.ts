// Text checks on a made-up docs page like VitePress's (tests/fixtures/pages/headings.html): a
// heading whose anchor is a zero-width space, a text that is on the page twice, a heading below
// the screen. Each is checked as a person sees it, "expect" and "bug" agree, and the compiled
// test checks exactly what the recorder checked.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { serveDemo } from "./serve-demo.ts";

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-texts-"));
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

test("a text is checked as a person sees it, once even when it is on the page twice", async () => {
  const screen = await wat("start", `${base}/headings.html`);
  // The list shows the heading as Playwright compares it: no zero-width space at its end
  assert.match(screen, /^\[\d+\] text "Netlify"$/m);
  assert.doesNotMatch(screen, /[​­]/);

  // A zero-width space in the heading's anchor, alone: the check holds, so it is not a bug
  assert.match(await wat("expect", "visible", "Netlify"), /check recorded on the last step: \{"kind":"visible","target":\{"text":"Netlify"\}\}/);
  await assert.rejects(wat("bug", "visible", "Netlify"), /true on the page now, so it is not a bug/);
  // Below the screen, alone: visible for Playwright too (it scrolls to check)
  assert.match(await wat("expect", "visible", "Contact"), /check recorded/);

  // On the page twice: one of them is checked, the one on the screen, and bug agrees with expect
  const twice = await wat("expect", "visible", "Pricing");
  assert.match(twice, /\{"kind":"visible","target":\{"text":"Pricing","nth":0\}\}/);
  assert.match(twice, /"Pricing" is on the page 2 times: the check is on match 1, the one on your screen/);
  await assert.rejects(wat("bug", "visible", "Pricing"), /true on the page now, so it is not a bug/);
  // As on VitePress: the heading (zero-width space, below the screen) and its link in the sidebar
  assert.match(await wat("expect", "visible", "GitHub Pages"), /\{"text":"GitHub Pages","nth":0\}.*\n"GitHub Pages" is on the page 2 times: the check is on match 1, the one on your screen/);
  await wat("scroll", "down");
  // A title with other spaces than the page's holds, as toHaveTitle compares it
  assert.match(await wat("expect", "title", "Deploy  your site"), /check recorded/);
  assert.match(await wat("bug", "visible", "Netlify pricing"), /bug recorded/);

  await wat("save", "deploy");
  const spec = readFileSync(join(OUT, "tests/nadia-deploy.spec.ts"), "utf8");
  assert.ok(spec.includes('await expect(page.getByText("Pricing", { exact: true }).nth(0)).toBeVisible();'));
  const { stdout } = await run(process.execPath, [CLI, "test", "--config", join(OUT, "replay.config.mjs"), "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "", BASE_URL: base },
    timeout: 180000,
  });
  const results = JSON.parse(stdout).suites.flatMap((x: any) => x.specs).flatMap((spec: any) => spec.tests);
  assert.deepEqual(results.map((t: any) => `${t.projectName} ${t.results[0].status}`).sort(), ["chromium passed", "firefox passed", "webkit passed"]);
  assert.ok(results.every((t: any) => t.annotations.some((a: { type: string }) => a.type === "known bug")), "the bug is reported as a known bug");
});
