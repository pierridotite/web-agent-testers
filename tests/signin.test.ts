// The proof for sign-in: three personas sign in on the demo shop with made-up test accounts
// (examples/accounts.json), nadia from a saved sign-in too, tom with a one-time code, arjun after a
// wrong password. Then every file wat wrote is searched for every value they typed, as typed, in
// capitals and as written in an address: screenshots, and the pages of `wat report`, included.
// Last, Playwright alone replays the compiled tests, with the values from the environment and a
// fresh code from the same command.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { filesUnder, forms, maskColour } from "./leaks.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-proof-"));
// Outside the output folder: every code the command printed, to look for it in what wat wrote,
// and a mark that the command failed once, as when the site has not sent the code yet
const CODES = join(mkdtempSync(join(tmpdir(), "wat-codes-")), "codes.txt");
const FAILED_ONCE = `${CODES}.failed-once`;
// The made-up accounts of demo-site/account.js
const VALUES = { SHOP_EMAIL: "sam+tea@example.test", SHOP_PASSWORD: "Plum tea/42", REGULAR_EMAIL: "robin@example.test", REGULAR_PASSWORD: "Rooibos+7 evenings" };
let server: ChildProcess;
let url = "";

function env(): NodeJS.ProcessEnv {
  const { WAT_VIDEO: _, ...rest } = process.env;
  // The demo's command, which fails the first time: wat and the test must run it again
  const read = `node "${join(ROOT, "tests", "demo-mailbox.ts")}" | tee -a "${CODES}"`;
  const command = `if [ -e "${FAILED_ONCE}" ]; then ${read}; else touch "${FAILED_ONCE}"; exit 1; fi`;
  return { ...rest, ...VALUES, REGULAR_CODE_COMMAND: command, WAT_OUT: OUT, BASE_URL: url };
}

function wat(as: string, ...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", as], { env: env(), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });
}

/** The number of an element in the screen list a command printed, such as 'button "Sign out"'. */
function n(screen: string, element: string): string {
  const found = new RegExp(`^\\[(\\d+)\\] ${element.replace(/[()[\]]/g, "\\$&")}`, "m").exec(screen)?.[1];
  assert.ok(found, `${element} is not on the screen:\n${screen}`);
  return found;
}

/** The screenshot a command took, by its path in the output folder. */
function shot(screen: string): string {
  return join(OUT, /^screenshot: \S*?(runs\/\S+\.png)/m.exec(screen)?.[1] as string);
}

before(async () => {
  writeFileSync(join(OUT, "accounts.json"), readFileSync(join(ROOT, "examples", "accounts.json")));
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), "0"], { stdio: ["ignore", "pipe", "inherit"] });
  url = await new Promise((ready) => server.stdout?.once("data", (line) => ready(/http:\S+/.exec(String(line))?.[0] ?? "")));
});

after(() => {
  try {
    execFileSync(process.execPath, [WAT, "stop", "--all"], { env: env(), stdio: "ignore" });
  } finally {
    server.kill();
  }
});

test("nadia signs in, saves the sign-in, and signs out in a path started from it", () => {
  let screen = wat("nadia", "start", url);
  screen = wat("nadia", "scroll", "down", "--why", "Looks for a way to sign in");
  screen = wat("nadia", "click", n(screen, 'link "Sign in"'));
  wat("nadia", "fill", n(screen, 'textbox "Email"'), "--account", "shopper.email");
  wat("nadia", "fill", n(screen, 'field "Password"'), "--account", "shopper.password");
  screen = wat("nadia", "click", n(screen, 'button "Sign in"'));
  wat("nadia", "expect", "visible", n(screen, 'button "Sign out"'));
  wat("nadia", "save-signin");
  wat("nadia", "save", "sign-in");
  wat("nadia", "stop");
  assert.equal(statSync(join(OUT, "signin", "nadia.json")).mode & 0o777, 0o600);

  screen = wat("nadia", "start", `${url}account.html`, "--signed-in");
  screen = wat("nadia", "click", n(screen, 'button "Sign out"'), "--why", "Done for today");
  wat("nadia", "expect", "visible", "You are not signed in.");
  wat("nadia", "save", "sign-out");
  wat("nadia", "stop");
  const trace = JSON.parse(readFileSync(join(OUT, "traces", "nadia-sign-out.trace.json"), "utf8"));
  assert.deepEqual(
    trace.steps.map((s: { action: { kind: string } }) => s.action.kind),
    ["goto", "scroll", "click", "fill", "fill", "click", "goto", "click"],
  );
});

test("tom signs in with a one-time code that a command reads from the test mailbox", async () => {
  let screen = wat("tom", "start", `${url}signin.html`);
  wat("tom", "fill", n(screen, 'textbox "Email"'), "--account", "regular.email");
  wat("tom", "fill", n(screen, 'field "Password"'), "--account", "regular.password");
  const asked = wat("tom", "click", n(screen, 'button "Sign in"'));
  assert.match(asked, /^\[\d+\] text "We sent a code to \[secret REGULAR_EMAIL\]\. It works once\."$/m);
  const { REGULAR_CODE_COMMAND: _, ...noCommand } = env();
  const unset = spawnSync(process.execPath, [WAT, "fill", n(asked, 'textbox "Code"'), "--account", "regular.code", "--as", "tom"], { env: noCommand, encoding: "utf8" });
  assert.match(unset.stderr, /^Set REGULAR_CODE_COMMAND in the environment first: it holds a command that prints the code of the test account regular/);
  const typed = wat("tom", "fill", n(asked, 'textbox "Code"'), "--account", "regular.code");
  assert.match(typed, /^\[\d+\] textbox "Code" value "\[secret REGULAR_CODE_COMMAND\]"/m);
  screen = wat("tom", "click", n(typed, 'button "Check the code"'));
  wat("tom", "expect", "visible", n(screen, 'button "Sign out"'));
  wat("tom", "save", "sign-in-with-a-code");
  wat("tom", "stop");

  // The command failed once, and wat ran it again: it printed one code
  const codes = readFileSync(CODES, "utf8").trim().split("\n");
  assert.ok(existsSync(FAILED_ONCE));
  assert.equal(codes.length, 1);
  assert.match(codes[0] as string, /^\d{6}$/);
  // The code field is masked once typed: the screenshot has a box more than the one before
  const [before, after] = await maskColour([shot(asked), shot(typed)]);
  assert.ok((after?.count ?? 0) > (before?.count ?? 0) + 5000, `masked pixels: ${before?.count} then ${after?.count}`);

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "tom-sign-in-with-a-code.trace.json"), "utf8"));
  assert.deepEqual(trace.params[2], { name: "REGULAR_CODE_COMMAND", secret: true, command: true, description: "the code of the test account regular, printed by the command in REGULAR_CODE_COMMAND" });
  assert.deepEqual(trace.steps[4].action.text, { param: "REGULAR_CODE_COMMAND" });
  const log = readFileSync(join(OUT, "runs", "tom", "log.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
  assert.deepEqual(log[4].args, { n: Number(n(asked, 'textbox "Code"')), text: { param: "REGULAR_CODE_COMMAND" }, account: "regular.code" });
});

test("arjun types a wrong password first, then the account's", () => {
  let screen = wat("arjun", "start", `${url}signin.html`);
  wat("arjun", "fill", n(screen, 'textbox "Email"'), "--account", "shopper.email");
  wat("arjun", "fill", n(screen, 'field "Password"'), "letmein", "--why", "The password he uses everywhere");
  screen = wat("arjun", "click", n(screen, 'button "Sign in"'));
  wat("arjun", "expect", "visible", "Wrong email or password.");
  wat("arjun", "fill", n(screen, 'field "Password"'), "--account", "shopper.password");
  screen = wat("arjun", "click", n(screen, 'button "Sign in"'));
  wat("arjun", "expect", "visible", n(screen, 'button "Sign out"'));
  wat("arjun", "save", "sign-in-after-a-wrong-password");
  wat("arjun", "stop");
});

test("no value typed and no code is in any file wat wrote, screenshots and reports included", () => {
  // The run as HTML pages, as the test-site skill writes them after a run: they are searched too
  execFileSync(process.execPath, [WAT, "report"], { env: env(), stdio: "ignore" });
  const files = filesUnder(OUT);
  const kinds = ["accounts.json", "signin/nadia.json", "log.jsonl", "run.json", ".trace.json", ".spec.ts", ".png", "report/index.html", "report/nadia.html", "report/tom.html", "report/arjun.html"];
  for (const kind of kinds) assert.ok(files.some((f) => f.endsWith(kind)), `a ${kind} file was written`);
  // The report shows each typed field, by the name of its variable
  assert.match(readFileSync(join(OUT, "report", "tom.html"), "utf8"), /the value of REGULAR_CODE_COMMAND/);
  assert.equal(files.filter((f) => f.endsWith(".trace.json")).length, 4);
  const values = [...Object.values(VALUES).flatMap(forms), ...readFileSync(CODES, "utf8").trim().split("\n")];
  for (const file of files) {
    const bytes = readFileSync(file);
    for (const value of values) assert.ok(!bytes.includes(value), `${file.slice(OUT.length + 1)} holds a value typed`);
  }
});

test("Playwright alone replays the four tests, with the values from the environment and a fresh code", () => {
  // No saved sign-in at replay: the test of a path recorded signed in signs in by itself
  rmSync(join(OUT, "signin"), { recursive: true });
  for (const spec of filesUnder(join(OUT, "tests"))) assert.doesNotMatch(readFileSync(spec, "utf8"), /storageState/);
  symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"));
  const cli = join(ROOT, "node_modules", "@playwright", "test", "cli.js");
  const results = mkdtempSync(join(tmpdir(), "wat-proof-results-"));
  rmSync(FAILED_ONCE); // the command fails once more: the test runs it again too
  const replay = spawnSync(process.execPath, [cli, "test", "tests", "--trace", "off", "--reporter", "line", "--output", results], { cwd: OUT, env: env(), encoding: "utf8", timeout: 180000 });
  assert.equal(replay.status, 0, replay.stdout + replay.stderr);
  assert.match(replay.stdout, /4 passed/);
  // The code typed while exploring was used then, and the shop takes a code once: tom's test
  // passed with a new one, from the same command run again
  assert.ok(existsSync(FAILED_ONCE));
  assert.equal(readFileSync(CODES, "utf8").trim().split("\n").length, 2);
});
