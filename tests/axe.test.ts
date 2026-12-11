// axe-core as an option: wat runs it only from WAT_HOME, where `wat setup --axe` puts it. The
// lines it prints, from a made-up result; a fake axe-core run through wat on the demo shop;
// and, with WAT_TEST_AXE=1, the real axe-core installed from npm and run.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AXE_VERSION, axeLines, type AxeRule } from "../plugins/web-agent-testers/scripts/axe.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-axe-"));
const EMPTY_HOME = mkdtempSync(join(tmpdir(), "wat-axe-home-"));
const FAKE_HOME = mkdtempSync(join(tmpdir(), "wat-axe-fake-"));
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

test("the rules axe-core finds broken, the worst first, each with its elements by number", () => {
  // A made-up result, shaped as wat keeps it from axe-core's violations
  const rules: AxeRule[] = [
    { id: "region", impact: "moderate", help: "All page content should be contained by landmarks", url: "https://dequeuniversity.com/rules/axe/4.14/region", elements: [{ n: 0, what: '<p id="added" role="status"></p>' }] },
    { id: "label", impact: "critical", help: "Form elements must have labels", url: "https://dequeuniversity.com/rules/axe/4.14/label", elements: [{ n: 21, what: '[21] textbox "you@example.com"' }] },
    {
      id: "color-contrast",
      impact: "serious",
      help: "Elements must meet minimum color contrast ratio thresholds",
      url: "https://dequeuniversity.com/rules/axe/4.14/color-contrast",
      elements: [9, 14, 19].map((n) => ({ n, what: `[${n}] button "Add to cart"` })).concat([1, 2, 3, 4].map((i) => ({ n: 0, what: `<span>${i}</span>` }))),
    },
  ];
  assert.deepEqual(axeLines(AXE_VERSION, rules, "on the whole page"), [
    `axe-core ${AXE_VERSION}, on the whole page: 3 rule(s) broken`,
    '- critical: Form elements must have labels (label): [21] textbox "you@example.com"',
    "  https://dequeuniversity.com/rules/axe/4.14/label",
    '- serious: Elements must meet minimum color contrast ratio thresholds (color-contrast): [9] button "Add to cart"; [14] button "Add to cart"; [19] button "Add to cart"; 4 not in the list: <span>1</span>, <span>2</span>, <span>3</span>, ...',
    "  https://dequeuniversity.com/rules/axe/4.14/color-contrast",
    '- moderate: All page content should be contained by landmarks (region): 1 not in the list: <p id="added" role="status"></p>',
    "  https://dequeuniversity.com/rules/axe/4.14/region",
    "axe-core checks the code of this screen against its rules. Look at the screenshot before you report one, and record what matters to the persona with a check (wat bug name N, size N, contrast N).",
  ]);
  assert.deepEqual(axeLines("4.9.0", [], "in [22] button \"Subscribe\""), [
    `Note: axe-core 4.9.0 is installed, wat expects ${AXE_VERSION}: run "wat setup --axe" again`,
    'axe-core 4.9.0, in [22] button "Subscribe": no rule broken',
  ]);
});

function wat(home: string, ...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", "nadia"], { env: { ...process.env, WAT_OUT: OUT, WAT_HOME: home }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 300000 });
}

test("wat axe runs the axe-core of WAT_HOME on the screen, and says how to install it when it is not there", () => {
  assert.throws(() => wat(EMPTY_HOME, "axe"), (e: { stderr: string }) => e.stderr.includes(`axe-core is not installed: run "wat setup --axe" once. It installs axe-core ${AXE_VERSION} in ${EMPTY_HOME}, not in your project`));
  // A fake axe-core with a saved result: what wat sends it, and how it reads what it answers
  mkdirSync(join(FAKE_HOME, "node_modules", "axe-core"), { recursive: true });
  writeFileSync(
    join(FAKE_HOME, "node_modules", "axe-core", "axe.min.js"),
    `window.axe = { version: "${AXE_VERSION}", run: async () => {
      return { violations: [
        { id: "region", impact: "moderate", help: "All page content should be contained by landmarks", helpUrl: "https://example.com/region", nodes: [{ target: ["#added"], html: '<p id="added" role="status"></p>' }] },
        { id: "label", impact: "critical", help: "Form elements must have labels", helpUrl: "https://example.com/label", nodes: [{ target: ['input[type="email"]'], html: '<input type="email" placeholder="you@example.com">' }] },
      ] };
    } };`,
  );
  wat(FAKE_HOME, "start", url);
  const out = wat(FAKE_HOME, "axe");
  assert.match(out, /^axe-core 4\.14\.1, on the whole page: 2 rule\(s\) broken$/m);
  assert.match(out, /^- critical: Form elements must have labels \(label\): \[21\] textbox "you@example\.com"$/m);
  assert.match(out, /^- moderate: All page content should be contained by landmarks \(region\): 1 not in the list: <p id="added" role="status"><\/p>$/m);
  assert.match(wat(FAKE_HOME, "axe", "22"), /^axe-core 4\.14\.1, in \[22\] button "Subscribe": 2 rule\(s\) broken$/m);
  assert.throws(() => wat(FAKE_HOME, "axe", "99"), /There is no element 99 on the screen/);
  const log = readFileSync(join(OUT, "runs", "nadia", "log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(log.filter((l) => l.command === "axe" && l.ok).map((l) => l.axe), [["moderate: region (1)", "critical: label (1)"], ["moderate: region (1)", "critical: label (1)"]]);
});

test("wat setup --axe takes no value, and installs axe-core with npm in WAT_HOME", () => {
  // A fake npm first on the PATH: it writes the file a real install would, and logs where it ran and with what
  const bin = mkdtempSync(join(tmpdir(), "wat-axe-bin-"));
  const home = mkdtempSync(join(tmpdir(), "wat-axe-setup-"));
  writeFileSync(join(bin, "npm"), '#!/bin/sh\necho "$PWD $*" > npm.log\nmkdir -p node_modules/axe-core && echo "// fake" > node_modules/axe-core/axe.min.js\n', { mode: 0o755 });
  const out = execFileSync(process.execPath, [WAT, "setup", "--axe"], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, WAT_OUT: OUT, WAT_HOME: home }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000 });
  assert.match(out, new RegExp(`axe-core ${AXE_VERSION.replace(/\./g, "\\.")} is in `));
  assert.equal(readFileSync(join(home, "npm.log"), "utf8").trim(), `${home} install --no-audit --no-fund --save-exact axe-core@${AXE_VERSION}`);
});

test("the real axe-core: installed by wat setup --axe in WAT_HOME, then run on the demo shop", { skip: process.env.WAT_TEST_AXE === "1" ? false : "set WAT_TEST_AXE=1 to install axe-core from npm and run it" }, () => {
  const home = mkdtempSync(join(tmpdir(), "wat-axe-real-"));
  assert.match(wat(home, "setup", "--axe"), new RegExp(`axe-core ${AXE_VERSION.replace(/\./g, "\\.")} is in `));
  assert.equal(JSON.parse(readFileSync(join(home, "node_modules", "axe-core", "package.json"), "utf8")).version, AXE_VERSION);
  wat(home, "start", url);
  const out = wat(home, "axe");
  // The white text of the green buttons (3.29:1); axe-core counts the newsletter field's placeholder as its label
  assert.match(out, /^- serious: Elements must meet minimum color contrast ratio thresholds \(color-contrast\): \[9\] button "Add Sencha to cart"; \[14\] button "Add Assam to cart"; \[19\] button "Add Rooibos to cart"; \[22\] button "Subscribe"$/m);
  assert.doesNotMatch(readFileSync(join(ROOT, "package.json"), "utf8"), /axe-core/);
});
