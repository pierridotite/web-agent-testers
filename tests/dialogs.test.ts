// Browser dialogs (alert, confirm, prompt) through the wat commands, on a made-up order page
// (tests/fixtures/pages/dialogs.html): the tester sees each one and answers it, and the compiled
// test answers the same way on Chromium, WebKit and Firefox.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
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
const OUT = mkdtempSync(join(tmpdir(), "wat-dialogs-"));
let server: Server;
let base: string;

/** Runs a wat command as a persona: its output, or the error it ends with. */
async function wat(as: string, ...args: string[]): Promise<string> {
  try {
    const { stdout } = await run(process.execPath, [WAT, ...args, "--as", as], { env: { ...process.env, WAT_OUT: OUT, NOTE: "For Ann" }, timeout: 120000 });
    return stdout;
  } catch (e) {
    throw new Error(String((e as { stderr?: string }).stderr || (e as Error).message));
  }
}

/** The number of the element the screen lists with this text. */
function numberOf(screen: string, text: string): string {
  const n = new RegExp(`^\\[(\\d+)\\] \\w+ "${text}"`, "m").exec(screen)?.[1];
  assert.ok(n, `"${text}" is not listed:\n${screen}`);
  return n;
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

test("the tester sees each dialog, answers it as a person does, and the test answers the same", async () => {
  let screen = await wat("nadia", "start", `${base}/dialogs.html`);

  // An alert: its message in the output and on the screenshot, and nothing else can be done until OK
  screen = await wat("nadia", "click", numberOf(screen, "Checkout"));
  assert.match(screen, /^DIALOG \(alert\): "Checkout - Subtotal: 29\.45 EUR"$/m);
  assert.match(screen, /wat dialog accept/);
  assert.match(screen, /^page: .* "Your order"/m);
  assert.ok(existsSync(resolve(/^screenshot: (\S+)/m.exec(screen)?.[1] ?? "")), "the dialog is drawn on a screenshot");
  await assert.rejects(wat("nadia", "click", "1"), /The page shows an alert and waits for your answer/);
  await assert.rejects(wat("nadia", "expect", "visible", "Order sent"), /waits for your answer/);
  await assert.rejects(wat("nadia", "dialog", "dismiss"), /An alert has only OK/);
  screen = await wat("nadia", "dialog", "accept");
  assert.match(screen, /text "Order sent"/);
  assert.match(await wat("nadia", "expect", "dialog", "Checkout - Subtotal: 29.45 EUR"), /check recorded/);
  await assert.rejects(wat("nadia", "expect", "dialog", "Checkout"), /the last dialog said "Checkout - Subtotal: 29\.45 EUR"/);
  await assert.rejects(wat("nadia", "dialog", "accept"), /No dialog is open/);

  // A confirmation answered Cancel
  screen = await wat("nadia", "click", numberOf(screen, "Remove the teapot"));
  assert.match(screen, /^DIALOG \(confirm\): "Remove the teapot from your order\?"$/m);
  await assert.rejects(wat("nadia", "dialog", "accept", "yes"), /Only a prompt takes a text/);
  screen = await wat("nadia", "dialog", "dismiss");
  assert.match(screen, /text "The teapot stays"/);

  // A prompt: what its field holds, then a text typed before OK, read from the environment
  screen = await wat("nadia", "click", numberOf(screen, "Add a gift note"));
  assert.match(screen, /^DIALOG \(prompt\): "Write a gift note"$/m);
  assert.match(screen, /^its field holds: "Happy birthday"$/m);
  screen = await wat("nadia", "dialog", "accept", "--param", "NOTE");
  assert.match(screen, /text "Gift note: For Ann"/);

  // Two dialogs from one click: OK on the confirmation, then on the alert that follows
  screen = await wat("nadia", "click", numberOf(screen, "Remove the teapot"));
  screen = await wat("nadia", "dialog", "accept");
  assert.match(screen, /^DIALOG \(alert\): "The teapot is removed"$/m);
  screen = await wat("nadia", "dialog", "accept");
  assert.match(screen, /text "Teapot removed"/);
  assert.doesNotMatch(screen, /Blue teapot/);

  // An alert that opens after the click has ended: its answer still goes before the click
  screen = await wat("nadia", "click", numberOf(screen, "Save for later"));
  assert.match(screen, /^DIALOG \(alert\): "Saved for later"$/m);
  await wat("nadia", "dialog", "accept", "--why", "she reads it and goes on");
  await wat("nadia", "expect", "visible", "Saved");

  const saved = await wat("nadia", "save", "dialogs");
  const trace = JSON.parse(readFileSync(resolve(/^trace: (\S+)$/m.exec(saved)?.[1] ?? ""), "utf8"));
  const steps = trace.steps.map((s: { action: { kind: string; answer?: string; text?: unknown; target?: { name?: string } } }) =>
    s.action.kind === "dialog" ? `${s.action.answer}${s.action.text === undefined ? "" : ` ${JSON.stringify(s.action.text)}`}` : `${s.action.kind} ${s.action.target?.name ?? ""}`.trim(),
  );
  assert.deepEqual(steps, [
    "goto",
    "accept",
    "click Checkout",
    "dismiss",
    "click Remove the teapot",
    'accept {"param":"NOTE"}',
    "click Add a gift note",
    "accept",
    "accept",
    "click Remove the teapot",
    "accept",
    "click Save for later",
  ]);
  assert.deepEqual(trace.steps[2].checkpoints[0].check, { kind: "dialog", message: "Checkout - Subtotal: 29.45 EUR" });
  assert.equal(trace.steps[10].intent, "she reads it and goes on");
  assert.deepEqual(trace.steps[1].evidence.dialog, { type: "alert", message: "Checkout - Subtotal: 29.45 EUR" });

  // The run log keeps each dialog the tester saw and each answer
  const log = readFileSync(join(OUT, "runs/nadia/log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(log.find((l) => l.command === "click" && l.dialog)?.dialog, { type: "alert", message: "Checkout - Subtotal: 29.45 EUR" });
  assert.deepEqual(log.find((l) => l.command === "dialog" && l.answered?.type === "prompt")?.answered, { type: "prompt", message: "Write a gift note", answer: "accept", step: "s6" });

  // The compiled test answers each dialog the same way, on the three engines
  const { stdout } = await run(process.execPath, [CLI, "test", "--config", join(OUT, "replay.config.mjs"), "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "", BASE_URL: base, NOTE: "For Ann" },
    timeout: 180000,
  });
  const results = JSON.parse(stdout).suites.flatMap((s: any) => s.specs).flatMap((spec: any) => spec.tests);
  assert.deepEqual(results.map((t: any) => t.projectName).sort(), ["chromium", "firefox", "webkit"]);
  for (const t of results) assert.equal(t.results[0].status, "passed", `${t.projectName}: ${t.results[0].error?.message}`);
});

test("OK on a prompt with nothing typed keeps what it holds, in the test too", async () => {
  // WebKit (tom's iPhone) sends what the field holds; the trace writes it, as Chromium would send ""
  let screen = await wat("tom", "start", `${base}/dialogs.html`);
  screen = await wat("tom", "click", numberOf(screen, "Add a gift note"));
  assert.match(screen, /^DIALOG \(prompt\): "Write a gift note"$/m);
  screen = await wat("tom", "dialog", "accept");
  assert.match(screen, /text "Gift note: Happy birthday"/);
  const saved = await wat("tom", "save", "gift-note");
  const trace = JSON.parse(readFileSync(resolve(/^trace: (\S+)$/m.exec(saved)?.[1] ?? ""), "utf8"));
  assert.deepEqual(trace.steps[1].action, { kind: "dialog", answer: "accept", text: "Happy birthday" });
  const test = readFileSync(join(OUT, "tests/tom-gift-note.spec.ts"), "utf8");
  assert.ok(test.includes('answerNextDialog(page, (dialog) => dialog.accept("Happy birthday"));'));
});
