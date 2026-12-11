// Boxes that scroll inside a page that does not (an editor form in its pane, a toolbar that
// scrolls sideways on a phone), through the wat commands, on a made-up page
// (tests/fixtures/pages/panes.html), and the compiled tests replayed.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { serveDemo } from "./serve-demo.ts";

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-panes-"));
let server: Server;
let base: string;

/** Runs a wat command as a persona: its output, or the error it ends with. */
async function wat(as: string, ...args: string[]): Promise<string> {
  try {
    const { stdout } = await run(process.execPath, [WAT, ...args, "--as", as], { env: { ...process.env, WAT_OUT: OUT }, timeout: 120000 });
    return stdout;
  } catch (e) {
    throw new Error(String((e as { stderr?: string }).stderr || (e as Error).message));
  }
}

/** The number of the element the screen lists with this name, or undefined. */
const numberOf = (screen: string, name: string): string | undefined => new RegExp(`^\\[(\\d+)\\] \\w+ "${name}"`, "m").exec(screen)?.[1];

/** Replays the compiled tests named, on these engines: the status of each. */
async function replay(names: string[], projects: string[]): Promise<string[]> {
  const { stdout } = await run(process.execPath, [CLI, "test", ...names, "--config", join(OUT, "replay.config.mjs"), ...projects.map((p) => `--project=${p}`), "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "", BASE_URL: base },
    timeout: 180000,
  });
  const tests = JSON.parse(stdout).suites.flatMap((s: any) => s.specs).flatMap((spec: any) => spec.tests);
  return tests.map((t: any) => `${t.projectName} ${t.results[0].status}${t.results[0].error ? `: ${t.results[0].error.message}` : ""}`).sort();
}

before(async () => {
  server = await serveDemo(0, { root: join(ROOT, "tests/fixtures/pages") });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  // The compiled tests replay from OUT, where they find @playwright/test through this link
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

test("a form that scrolls in its pane: the largest box when the page does not scroll, or the box of an element", async () => {
  let screen = await wat("nadia", "start", `${base}/panes.html`);
  assert.match(screen, /^the page does not scroll$/m);
  assert.match(screen, /^a box around \[\d+\] scrolls inside the page \(\d+x\d+\): scrolled 0 of \d+ px \("wat scroll down \d+"\)$/m);
  assert.equal(numberOf(screen, "Publish"), undefined, "Publish is hidden in the pane");
  assert.equal(numberOf(screen, "Last post"), undefined, "the last post is hidden in the list");

  // Over "POSTS", which no test finds (drawn in capitals): the scroll is recorded over another element of the form
  const posts = numberOf(screen, "POSTS") as string;
  assert.match(screen, new RegExp(`^a box around \\[${posts}\\] scrolls inside the page`, "m"));
  screen = await wat("nadia", "scroll", "down", posts, "--why", "she reads the whole post");
  assert.ok(numberOf(screen, "Publish"), `Publish came into view:\n${screen}`);
  assert.equal(numberOf(screen, "Last post"), undefined, "the list of posts did not move");

  // No element given and the page does not scroll: the largest box scrolls, and the screen says so
  screen = await wat("nadia", "scroll", "up");
  assert.match(screen, /the page itself does not scroll up: this scrolled the largest box on the screen that does, the one with ".+" in it/);
  assert.equal(numberOf(screen, "Publish"), undefined);
  screen = await wat("nadia", "scroll", "down");
  assert.ok(numberOf(screen, "Publish"), `Publish came into view again:\n${screen}`);

  // An element given: the box it is in
  screen = await wat("nadia", "scroll", "down", numberOf(screen, "Spring teas") as string);
  assert.ok(numberOf(screen, "Last post"), `the last post came into view:\n${screen}`);
  await assert.rejects(wat("nadia", "scroll", "sideways"), /wat scroll down\|up\|left\|right \[element number/);

  screen = await wat("nadia", "click", numberOf(screen, "Publish") as string);
  await wat("nadia", "expect", "visible", "Post published");
  const saved = await wat("nadia", "save", "publish");
  const trace = JSON.parse(readFileSync(resolve(/^trace: (\S+)$/m.exec(saved)?.[1] ?? ""), "utf8"));
  assert.deepEqual(trace.steps[1].action, { kind: "scroll", direction: "down", target: { role: "heading", name: "Edit a post" } });
  assert.deepEqual(trace.steps.slice(2, 4).map((s: { action: { direction: string } }) => s.action.direction), ["up", "down"]);
  assert.deepEqual(trace.steps[4].action, { kind: "scroll", direction: "down", target: { role: "link", name: "Spring teas" } });
  const spec = readFileSync(join(OUT, "tests/nadia-publish.spec.ts"), "utf8");
  assert.ok(spec.includes('await scrollArea(page.getByRole("heading", { name: "Edit a post", exact: true }), "down");'));

  // Publish stays disabled until the form is scrolled to its end: the replay scrolls the same box
  assert.deepEqual(await replay(["nadia-publish"], ["chromium", "webkit", "firefox"]), ["chromium passed", "firefox passed", "webkit passed"]);
});

test("a toolbar that scrolls sideways on a phone shows its last buttons once scrolled", async () => {
  let screen = await wat("tom", "start", `${base}/panes.html`);
  assert.match(screen, /^a box around \[1\] scrolls sideways \(\d+x\d+\): scrolled 0 of \d+ px \("wat scroll right 1"\)$/m);
  assert.equal(numberOf(screen, "Redo the last change"), undefined);
  for (let i = 0; i < 6 && !numberOf(screen, "Redo the last change"); i++) screen = await wat("tom", "scroll", "right", "1");
  const redo = numberOf(screen, "Redo the last change");
  assert.ok(redo, `the last button came into view:\n${screen}`);
  screen = await wat("tom", "scroll", "left");
  assert.match(screen, /the page itself does not scroll left: this scrolled the largest box on the screen that does/);
  screen = await wat("tom", "scroll", "right");
  screen = await wat("tom", "click", numberOf(screen, "Redo the last change") as string);
  await wat("tom", "expect", "visible", "Change redone");
  await wat("tom", "save", "redo");
  assert.deepEqual(await replay(["tom-redo"], ["webkit"]), ["webkit passed"]);
});
