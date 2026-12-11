// The proof on a seeded bug of the demo shop: with ?bug=dark-low-contrast, the dark theme keeps
// the grey of the tea notes (#52525b on #18181b). paul, in dark mode, measures it with the
// contrast check and records it as a bug; nadia, in light mode, measures the same note as fine.
// The compiled test reports the known bug, and "bug fixed" on the shop without the flag.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compileToPlaywright } from "../plugins/web-agent-testers/scripts/compile.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-contrast-"));
let server: ChildProcess;
let url = "";

before(async () => {
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), "0"], { stdio: ["ignore", "pipe", "inherit"] });
  url = await new Promise((ready) => server.stdout?.once("data", (line) => ready(/http:\S+/.exec(String(line))?.[0] ?? "")));
});

after(() => {
  try {
    execFileSync(process.execPath, [WAT, "stop", "--all"], { env: { ...process.env, WAT_OUT: OUT }, stdio: "ignore", timeout: 120000 });
  } finally {
    server.kill();
  }
});

const wat = (as: string, ...args: string[]): string =>
  execFileSync(process.execPath, [WAT, ...args, "--as", as], { env: { ...process.env, WAT_OUT: OUT }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });

/** Replays a test of OUT on WebKit (paul's engine), and gives its known bug and bug fixed annotations. */
function replay(name: string): string[] {
  if (!existsSync(join(OUT, "node_modules"))) symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  const json = execFileSync(process.execPath, [CLI, "test", name, "--browser=webkit", "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  const result = JSON.parse(json).suites[0].specs[0].tests[0].results[0];
  assert.equal(result.status, "passed");
  return result.annotations.map((a: { type: string; description: string }) => `${a.type}: ${a.description}`);
}

test("dark-low-contrast: measured at 2.29:1 in dark mode, recorded as a bug, a known bug at replay, fixed without the flag", () => {
  const dark = wat("paul", "start", `${url}?bug=dark-low-contrast`);
  assert.match(dark, /^\[6\] text "Green, fresh, grassy\. 8 EUR"$/m);
  const bug = wat("paul", "bug", "contrast", "6");
  assert.match(bug, /^measured: contrast 2\.29:1 \(#52525b on #18181b\), 14\.4 px text needs 4\.5:1$/m);
  assert.match(bug, /^ {2}the text "Green, fresh, grassy\. 8 EUR" has a contrast of 2\.29:1 \(#52525b on #18181b\): under 4\.5:1 for 14\.4 px text$/m);
  assert.match(bug, /^bug recorded on the last step: \{"kind":"textContrast","target":\{"text":"Green, fresh, grassy\. 8 EUR"\}\}$/m);
  // The tea's name on the same dark card is light grey: it holds
  assert.match(wat("paul", "expect", "contrast", "5"), /^measured: contrast 1\d\.\d\d:1 \(#f4f4f5 on #18181b\)/m);
  wat("paul", "press", "Tab");
  wat("paul", "save", "dark-tea-notes");

  // In light mode, the seeded bug draws nothing: the same note holds, and bug is refused
  wat("nadia", "start", `${url}?bug=dark-low-contrast`);
  assert.match(wat("nadia", "expect", "contrast", "6"), /^measured: contrast 7\.72:1 \(#52525b on #ffffff\)/m);
  assert.throws(() => wat("nadia", "bug", "contrast", "6"), /This check is true on the page now, so it is not a bug/);

  assert.deepEqual(replay("paul-dark-tea-notes"), ["known bug: s1-textContrast-1 is still there"]);
  // The same path on the shop without the flag: the note is readable, and the test says so
  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-dark-tea-notes.trace.json"), "utf8"));
  trace.id = "paul-dark-tea-notes-fixed";
  trace.steps[0].action.path = "/";
  const compiled = compileToPlaywright(trace);
  writeFileSync(join(OUT, "tests", compiled.path), compiled.content);
  assert.deepEqual(replay("paul-dark-tea-notes-fixed"), ["bug fixed: s1-textContrast-1 now holds: record it as held in the trace"]);
});
