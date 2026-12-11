// A saved sign-in: wat save-signin keeps the browser's state where only its owner can read it, in
// a folder git ignores, and wat start --signed-in starts from it. A path recorded signed in begins
// with the steps that signed in, so its test signs in the same way and needs no saved state.
// Real browsers on the demo shop, driven by the wat commands; the test is replayed by Playwright.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { filesUnder, forms, maskColour } from "./leaks.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-signin-"));
const SAVED = join(OUT, "signin", "nadia.json");
// Sam's made-up account in demo-site/account.js, typed with --secret. There is no accounts.json
// here: once the browser starts signed in, only the saved sign-in says which values to hide.
const EMAIL = "sam+tea@example.test";
const PASSWORD = "Plum tea/42";
let server: ChildProcess;
let url = "";

function env(extra: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  const { WAT_VIDEO: _, ...rest } = process.env;
  return { ...rest, WAT_OUT: OUT, SAM_EMAIL: EMAIL, SAM_PASSWORD: PASSWORD, ...extra };
}

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args], { env: env(), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });
}

/** What wat says when it refuses to start, with the environment changed (undefined unsets a variable). */
function refused(extra: Record<string, string | undefined>, ...args: string[]): string {
  const run = spawnSync(process.execPath, [WAT, ...args], { env: env(extra), encoding: "utf8", timeout: 60000 });
  assert.equal(run.status, 1, run.stdout);
  return run.stderr;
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

test("wat save-signin keeps the sign-in where only its owner can read it, in a folder git ignores", () => {
  wat("start", `${url}signin.html`, "--as", "nadia");
  assert.throws(() => wat("save-signin"), /Sign in first: this path has no step after opening the site/);
  wat("fill", "5", "--secret", "SAM_EMAIL");
  wat("fill", "7", "--secret", "SAM_PASSWORD");
  assert.match(wat("click", "8"), /^\[4\] text "Signed in as \[secret SAM_EMAIL\]"$/m);
  const said = wat("save-signin");
  assert.match(said, /^sign-in saved: .*signin\/nadia\.json$/m);
  assert.match(said, /^Start signed in with: wat start <url> --as nadia --signed-in$/m);

  assert.equal(statSync(SAVED).mode & 0o777, 0o600);
  assert.equal(statSync(join(OUT, "signin")).mode & 0o777, 0o700);
  // git, in a repository around the folder wat wrote, sees the other files but not the sign-in
  execFileSync("git", ["-c", "init.defaultBranch=main", "init", "-q", OUT]);
  const status = execFileSync("git", ["-C", OUT, "status", "--porcelain", "--untracked-files=all"], { encoding: "utf8" });
  assert.match(status, /runs\/nadia\/log\.jsonl/);
  assert.doesNotMatch(status, /signin/);

  const saved = JSON.parse(readFileSync(SAVED, "utf8"));
  assert.equal(saved.origin, new URL(url).origin);
  assert.deepEqual(
    saved.steps.map((s: { action: { kind: string } }) => s.action.kind),
    ["goto", "fill", "fill", "click"],
  );
  assert.deepEqual(saved.params, [
    { name: "SAM_EMAIL", secret: true },
    { name: "SAM_PASSWORD", secret: true },
  ]);
  assert.deepEqual(
    saved.state.cookies.map((c: { name: string; value: string }) => `${c.name}=${c.value}`),
    ["session=demo-sam"],
  );
});

test("wat start --signed-in says what to do when it cannot start signed in", () => {
  const origin = new URL(url).origin;
  assert.match(refused({}, "start", url, "--as", "tom", "--signed-in"), /^No saved sign-in for tom \(.*signin\/tom\.json\): start without --signed-in, sign in, then run "wat save-signin --as tom"$/m);
  assert.ok(refused({}, "start", "http://127.0.0.1:9/", "--as", "nadia", "--signed-in").startsWith(`The saved sign-in of nadia is for ${origin}, not http://127.0.0.1:9: start without --signed-in`));
  assert.match(refused({ SAM_PASSWORD: undefined }, "start", url, "--as", "nadia", "--signed-in"), /^Set SAM_PASSWORD in the environment first: the saved sign-in of nadia needs every variable it was typed with/);
  assert.match(refused({ WAT_VIDEO: "1" }, "start", url, "--as", "nadia", "--signed-in"), /^WAT_VIDEO=1 films the screen, and a video cannot hide a secret: start signed in without filming$/m);
  // A broken file is never quoted: it holds credentials
  writeFileSync(join(OUT, "signin", "tom.json"), '{ "origin": "x", "state": { "token": hunter2 } }');
  const broken = refused({}, "start", url, "--as", "tom", "--signed-in");
  assert.match(broken, /signin\/tom\.json is not a saved sign-in: delete it, start without --signed-in/);
  assert.doesNotMatch(broken, /hunter2/);
});

test("a path started signed in begins with the steps that signed in, and its test replays them", async () => {
  const start = wat("start", `${url}account.html`, "--as", "nadia", "--signed-in");
  assert.match(start, /^nadia opened \S+ on Desktop Chrome in chromium [\d.]+, en-GB, signed in$/m);
  // The page shows Sam's address before anything is typed: hidden from the first screen
  assert.match(start, /^\[4\] text "Signed in as \[secret SAM_EMAIL\]"$/m);
  const [first] = await maskColour([resolve(/^screenshot: (\S+)/m.exec(start)?.[1] as string)]);
  assert.ok((first?.count ?? 0) > 1000, "the address is hidden on the screenshot");

  const signOut = /^\[(\d+)\] button "Sign out"$/m.exec(start)?.[1] as string;
  wat("click", signOut, "--why", "Done for today");
  wat("expect", "visible", "You are not signed in.");
  const saved = wat("save", "sign-out");
  assert.match(saved, /with a fresh session, signed in again from the saved sign-in, for the next path/);
  assert.match(saved, /^\[4\] text "Signed in as \[secret SAM_EMAIL\]"$/m);

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "nadia-sign-out.trace.json"), "utf8"));
  assert.deepEqual(trace.params, [
    { name: "SAM_EMAIL", secret: true },
    { name: "SAM_PASSWORD", secret: true },
  ]);
  assert.deepEqual(
    trace.steps.map((s: { id: string; action: { kind: string }; intent?: string }) => `${s.id} ${s.action.kind} ${s.intent ?? ""}`.trim()),
    ["s1 goto Open the site", "s2 fill", "s3 fill", "s4 click", "s5 goto Open the site, signed in", "s6 click Done for today"],
  );
  const spec = readFileSync(join(OUT, "tests", "nadia-sign-out.spec.ts"), "utf8");
  assert.doesNotMatch(spec, /storageState|signin\//, "the test needs no saved state");

  // Playwright alone, in a new browser: the test signs in with the values from the environment
  symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"));
  const cli = join(ROOT, "node_modules", "@playwright", "test", "cli.js");
  const replay = spawnSync(process.execPath, [cli, "test", "tests/nadia-sign-out.spec.ts", "--trace", "off", "--reporter", "line"], { cwd: OUT, env: env({ BASE_URL: url }), encoding: "utf8", timeout: 120000 });
  assert.equal(replay.status, 0, replay.stdout + replay.stderr);
  assert.match(replay.stdout, /1 passed/);
});

test("no value typed is in any file wat wrote, the saved sign-in and the screenshots included", () => {
  // The demo's session cookie is not a value typed; a real site's cookies are credentials
  // themselves, which is why the file is for its owner only and out of git.
  const files = filesUnder(OUT).filter((f) => !f.includes(`${sep}.git${sep}`));
  for (const kind of ["signin/nadia.json", "log.jsonl", "run.json", ".trace.json", ".spec.ts", ".png"]) assert.ok(files.some((f) => f.endsWith(kind)), `a ${kind} file was written`);
  for (const file of files) {
    const bytes = readFileSync(file);
    for (const value of [...forms(EMAIL), ...forms(PASSWORD)]) assert.ok(!bytes.includes(value), `${file} holds a value`);
  }
});
