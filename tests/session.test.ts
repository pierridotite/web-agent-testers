// The key of a wat session: a file of its own for each start, gone once the browser stops, and a
// message that says what to do when the browser on the port refuses the key.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const WAT = join(import.meta.dirname, "../plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-session-"));
let server: ChildProcess;
let url = "";

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", "nadia"], {
    env: { ...process.env, WAT_OUT: OUT },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
}

/** What `wat start` keeps of the running browser: its port and the file of its key. */
function session(): { port: number; keyFile: string; pid: number } {
  return JSON.parse(readFileSync(join(OUT, "run", "nadia.json"), "utf8"));
}

/** The browser process ends a moment after it answers "stop". */
async function gone(file: string): Promise<boolean> {
  for (let i = 0; i < 100 && existsSync(file); i++) await new Promise((r) => setTimeout(r, 100));
  return !existsSync(file);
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

test("each start has a key file of its own, and the file goes with the browser", async () => {
  wat("start", url);
  const first = session();
  assert.ok(existsSync(first.keyFile));
  // Its name holds the port and a random part: a key left on the same port by an earlier browser
  // has another name, and start does not take it for the new browser's
  assert.match(basename(first.keyFile), new RegExp(`^wat-[^-]+-${first.port}-[0-9a-f]{12}\\.key$`));

  // A new start of the same persona stops the browser it had
  wat("start", url);
  const second = session();
  assert.notEqual(second.keyFile, first.keyFile);
  assert.ok(await gone(first.keyFile), "the first browser's key file is removed when it stops");

  wat("stop");
  assert.ok(await gone(second.keyFile), "wat stop removes the key file");
});

test("a key the browser refuses gets a message that says to start again", () => {
  wat("start", url);
  const { keyFile, port } = session();
  const key = readFileSync(keyFile, "utf8");
  // As when the port now belongs to another browser: the key does not match
  writeFileSync(keyFile, "0".repeat(32));
  try {
    assert.throws(
      () => wat("look"),
      (e: { stderr: string }) => e.stderr.includes(`The browser on port ${port} refused the key of nadia (HTTP 403): start it again with "wat start"`),
    );
  } finally {
    writeFileSync(keyFile, key);
  }
  wat("stop");
});

test("a browser that died does not stop the persona from starting again, or from stopping", async () => {
  wat("start", url);
  const { keyFile, pid } = session();
  // A crash, or a restart of the machine: the browser ends without "wat stop"
  process.kill(pid, "SIGKILL");
  for (let i = 0; i < 100; i++) {
    try {
      process.kill(pid, 0);
      await new Promise((r) => setTimeout(r, 100));
    } catch {
      break; // the process is gone
    }
  }
  assert.ok(existsSync(keyFile), "killed, it could not remove its key file");
  assert.throws(() => wat("look"), (e: { stderr: string }) => e.stderr.includes('The browser of nadia does not answer (TypeError): start it again with "wat start"'));
  // What the message says to do works
  assert.match(wat("start", url), /^nadia opened /m);
  wat("stop");

  // The same with a browser whose key file is gone too: wat stop forgets it
  wat("start", url);
  const dead = session();
  process.kill(dead.pid, "SIGKILL");
  rmSync(dead.keyFile, { force: true });
  assert.throws(() => wat("look"), (e: { stderr: string }) => e.stderr.includes('The browser of nadia has ended: start it again with "wat start"'));
  assert.equal(wat("stop").trim(), "stopped nadia");
  assert.throws(() => wat("look"), (e: { stderr: string }) => e.stderr.includes('No browser runs for nadia: start it with "wat start <url> --as nadia"'));
});
