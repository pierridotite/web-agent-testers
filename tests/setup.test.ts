// wat setup: the browsers start, and when one does not, the message says what to do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cannotStart, type Host } from "../plugins/web-agent-testers/scripts/browser.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const SAFARI = ["paul: Desktop Safari", "tom: iPhone SE", "lena: iPhone 15 Pro Max"];
const linux: Host = { platform: "linux", node: "/usr/bin/node", cli: "/home/me/.web-agent-testers/node_modules/playwright/cli.js", root: false };
const INSTALL_DEPS = 'sudo "/usr/bin/node" "/home/me/.web-agent-testers/node_modules/playwright/cli.js" install-deps webkit';

// Playwright 1.63's own words, copied from real launches on Ubuntu 24.04 with some of WebKit's
// libraries hidden (overlay whiteouts in a private mount namespace), as a user who is not root.
// When one of the libraries is not in Playwright's list of Ubuntu packages, it names the libraries:
const MISSING_LIBRARIES = [
  "browserType.launch: ",
  "╔══════════════════════════════════════════════════════╗",
  "║ Host system is missing dependencies to run browsers. ║",
  "║ Missing libraries:                                   ║",
  "║     libgtk-4.so.1                                    ║",
  "║     libgraphene-1.0.so.0                             ║",
  "║     libevent-2.1.so.7                                ║",
  "║     libopus.so.0                                     ║",
  "║     libharfbuzz-icu.so.0                             ║",
  "║     libmanette-0.2.so.0                              ║",
  "║     libenchant-2.so.2                                ║",
  "║     libhyphen.so.0                                   ║",
  "║     libsecret-1.so.0                                 ║",
  "╚══════════════════════════════════════════════════════╝",
].join("\n");

// When it knows the package of each, it advises "npx playwright install-deps", which runs another
// Playwright than the one wat uses and, under sudo, often finds no npx at all:
const MISSING_PACKAGES = [
  "browserType.launch: ",
  "╔══════════════════════════════════════════════════════╗",
  "║ Host system is missing dependencies to run browsers. ║",
  "║ Please install them with the following command:      ║",
  "║                                                      ║",
  "║     sudo npx playwright install-deps                 ║",
  "║                                                      ║",
  "║ Alternatively, use apt:                              ║",
  "║     sudo apt-get install libgtk-4-1\\                 ║",
  "║         libevent-2.1-7t64\\                           ║",
  "║         libopus0\\                                    ║",
  "║         libharfbuzz-icu0\\                            ║",
  "║         libmanette-0.2-0\\                            ║",
  "║         libenchant-2-2\\                              ║",
  "║         libhyphen0\\                                  ║",
  "║         libsecret-1-0                                ║",
  "║                                                      ║",
  "║ <3 Playwright Team                                   ║",
  "╚══════════════════════════════════════════════════════╝",
].join("\n");

// Playwright checks the libraries once, then not again for 30 days: a library removed since then
// stops the browser itself (browsers folder shortened to the default one).
const LIBRARY_GONE = [
  "browserType.launch: Target page, context or browser has been closed",
  "Browser logs:",
  "",
  "<launching> /home/me/.cache/ms-playwright/webkit-2359/pw_run.sh --inspector-pipe --headless --no-startup-window",
  "<launched> pid=5346",
  "[pid=5346][err] /home/me/.cache/ms-playwright/webkit-2359/minibrowser-wpe/bin/MiniBrowser: error while loading shared libraries: libevent-2.1.so.7: cannot open shared object file: No such file or directory",
  "Call log:",
  "\u001b[2m  - <launching> /home/me/.cache/ms-playwright/webkit-2359/pw_run.sh --inspector-pipe --headless --no-startup-window\u001b[22m",
  "\u001b[2m  - <launched> pid=5346\u001b[22m",
  "\u001b[2m  - [pid=5346][err] /home/me/.cache/ms-playwright/webkit-2359/minibrowser-wpe/bin/MiniBrowser: error while loading shared libraries: libevent-2.1.so.7: cannot open shared object file: No such file or directory\u001b[22m",
  "\u001b[2m  - [pid=5346] <gracefully close start>\u001b[22m",
  "\u001b[2m  - [pid=5346] <kill>\u001b[22m",
  "\u001b[2m  - [pid=5346] <will force kill>\u001b[22m",
  "\u001b[2m  - [pid=5346] exception while trying to kill process: Error: kill ESRCH\u001b[22m",
  "\u001b[2m  - [pid=5346] <process did exit: exitCode=127, signal=null>\u001b[22m",
  "\u001b[2m  - [pid=5346] starting temporary directories cleanup\u001b[22m",
  "\u001b[2m  - [pid=5346] finished temporary directories cleanup\u001b[22m",
  "\u001b[2m  - [pid=5346] <gracefully close end>\u001b[22m",
  "",
].join("\n");

// The browser was never downloaded for this Playwright
const NOT_DOWNLOADED = [
  "browserType.launch: Executable doesn't exist at /home/me/.cache/ms-playwright/webkit-2359/pw_run.sh",
  "╔════════════════════════════════════════════════════════════╗",
  "║ Looks like Playwright was just installed or updated.       ║",
  "║ Please run the following command to download new browsers: ║",
  "║                                                            ║",
  "║     npx playwright install                                 ║",
  "║                                                            ║",
  "║ <3 Playwright Team                                         ║",
  "╚════════════════════════════════════════════════════════════╝",
].join("\n");

// On Windows, from Playwright's validateDependenciesWindows (no box there)
const WINDOWS_RUNTIME = [
  "browserType.launch: Host system is missing dependencies!",
  "",
  "Some of the Universal C Runtime files cannot be found on the system. You can fix",
  "that by installing Microsoft Visual C++ Redistributable for Visual Studio from:",
  "https://support.microsoft.com/en-us/help/2977003/the-latest-supported-visual-c-downloads",
  "",
  "Full list of missing libraries:",
  "    vcruntime140.dll",
  "",
].join("\n");

test("missing Linux libraries: the engine, its personas, the install-deps command with absolute paths", () => {
  const message = cannotStart("webkit", SAFARI, MISSING_LIBRARIES, linux);
  const lines = message.split("\n");
  assert.equal(lines[0], "webkit: does not start (paul: Desktop Safari, tom: iPhone SE, lena: iPhone 15 Pro Max)");
  assert.match(message, /libgtk-4\.so\.1, libgraphene-1\.0\.so\.0, libevent-2\.1\.so\.7, .*, libsecret-1\.so\.0\./);
  assert.match(message, /On Debian or Ubuntu \(WSL included\)/);
  assert.ok(lines.includes(`    ${INSTALL_DEPS}`), message);
  assert.match(message, /On another system, see https:\/\/playwright\.dev\/docs\/browsers#install-system-dependencies/);
  assert.match(message, /wat setup --check/);
  assert.doesNotMatch(message, /[╔║═]|npx/);
});

test("missing Ubuntu packages: the packages, and wat's command instead of npx", () => {
  const message = cannotStart("webkit", SAFARI, MISSING_PACKAGES, linux);
  assert.match(message, /needs: libgtk-4-1, libevent-2\.1-7t64, libopus0, libharfbuzz-icu0, libmanette-0\.2-0, libenchant-2-2, libhyphen0, libsecret-1-0\./);
  assert.ok(message.includes(INSTALL_DEPS));
  assert.doesNotMatch(message, /npx|apt-get/);
});

test("a library removed after Playwright checked them: the same advice", () => {
  const message = cannotStart("webkit", SAFARI, LIBRARY_GONE, linux);
  assert.match(message, /that webkit needs: libevent-2\.1\.so\.7\./);
  assert.ok(message.includes(INSTALL_DEPS));
});

test("as root, no sudo", () => {
  const message = cannotStart("webkit", SAFARI, MISSING_LIBRARIES, { ...linux, root: true });
  assert.ok(message.includes('\n    "/usr/bin/node" "/home/me/.web-agent-testers/node_modules/playwright/cli.js" install-deps webkit'));
});

test("on macOS and Windows there is no install-deps: run wat setup again", () => {
  for (const host of [{ ...linux, platform: "darwin" }, { ...linux, platform: "win32", node: "C:\\Program Files\\nodejs\\node.exe" }]) {
    const message = cannotStart("webkit", SAFARI, MISSING_LIBRARIES, host);
    assert.doesNotMatch(message, /install-deps|sudo/);
    assert.match(message, /Run "wat setup" again\. If webkit still does not start, see https:\/\/playwright\.dev\/docs\/browsers#install-system-dependencies/);
    assert.match(message, /Host system is missing dependencies to run browsers\./);
  }
  const windows = cannotStart("webkit", SAFARI, WINDOWS_RUNTIME, { ...linux, platform: "win32" });
  assert.match(windows, /\n  that by installing Microsoft Visual C\+\+ Redistributable for Visual Studio from:\n/);
  assert.match(windows, /Run "wat setup" again/);
});

test("a browser that is not downloaded: the download command of the Playwright wat uses", () => {
  const message = cannotStart("webkit", SAFARI, NOT_DOWNLOADED, linux);
  assert.match(message, /Its browser is not downloaded \(Executable doesn't exist at \/home\/me\/\.cache\/ms-playwright\/webkit-2359\/pw_run\.sh\)/);
  assert.ok(message.includes('\n    "/usr/bin/node" "/home/me/.web-agent-testers/node_modules/playwright/cli.js" install webkit\n'));
  assert.doesNotMatch(message, /npx|Looks like/);
});

test("any other error: its first useful lines, without colours, call log or stack", () => {
  const error = "browserType.launch: Browser closed.\n==================== Browser output: ====================\nsome output\nCall log:\n\u001b[2m  - <launching> x\u001b[22m\n    at Recorder.open (browser.ts:1:1)";
  const message = cannotStart("chromium", [], error, linux);
  assert.equal(message, [
    "chromium: does not start (no persona uses it)",
    "  Browser closed.",
    "  ==================== Browser output: ====================",
    "  some output",
    '  Run "wat setup" again. If chromium still does not start, see https://playwright.dev/docs/browsers#install-system-dependencies',
  ].join("\n"));
});

test("wat setup --check starts the three engines and says which personas need each", () => {
  // The repo's Playwright (found from the current folder), and an empty WAT_HOME: nothing is installed
  const out = execFileSync(process.execPath, [WAT, "setup", "--check"], {
    cwd: ROOT,
    env: { ...process.env, WAT_HOME: mkdtempSync(join(tmpdir(), "wat-home-")) },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  assert.match(out, /^Checking that the browsers start \(Playwright 1\.63\.0 in .*playwright\):$/m);
  assert.match(out, /^chromium: starts \(nadia: Desktop Chrome, amelie: Pixel 7, arjun: Galaxy S24\)$/m);
  assert.match(out, /^webkit: starts \(paul: Desktop Safari, tom: iPhone SE, lena: iPhone 15 Pro Max\)$/m);
  assert.match(out, /^firefox: starts \(ines: Desktop Firefox\)$/m);
  assert.match(out, /^Ready: Chromium, WebKit and Firefox start\.$/m);
  assert.doesNotMatch(out, /Installing/);
});
