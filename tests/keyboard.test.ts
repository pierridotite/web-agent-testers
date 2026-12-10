// The keyboard only: where the focus is after a key and whether a person can see it, measured
// on made-up pages in Chromium, WebKit and Firefox; then a path recorded with the keys as paul
// through the wat commands on the demo shop, and its compiled test replayed.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, firefox, webkit, type Page } from "@playwright/test";
import { focusSeen } from "../plugins/web-agent-testers/scripts/browser.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-keyboard-"));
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

/** Runs `use` on a made-up page in each engine. */
async function inEachEngine(html: string, use: (page: Page, engine: string) => Promise<void>): Promise<void> {
  for (const engine of [chromium, webkit, firefox]) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
      await page.setContent(html);
      await use(page, engine.name());
    } finally {
      await browser.close();
    }
  }
}

test("a focus is shown when the screen around the element changes with it, whatever draws it", async () => {
  const html = `<body style="font:16px sans-serif;background:#fff;margin:20px">
    <style>
      button { font:16px sans-serif; margin:12px; padding:8px 12px; border:1px solid #888; background:#eee; color:#111 }
      #none:focus, #shadow:focus, #white:focus, #faint:focus, #inner:focus { outline:none }
      #shadow:focus { box-shadow:0 0 0 3px #1d4ed8 }
      #white:focus { outline:3px solid #fff }
      #faint:focus { background:#e6e6e6 }
      .card { display:inline-block; padding:4px; border:2px solid #ddd }
      .card:focus-within { border-color:#1d4ed8 }
      #inner { border:0; padding:4px; font:16px sans-serif }
    </style>
    <a id="link" href="#">Delivery</a>
    <button id="none">No ring</button>
    <button id="shadow">Shadow</button>
    <button id="white">White ring</button>
    <button id="faint">Faint</button>
    <span class="card"><input id="inner" aria-label="Code"></span>
    <script>
      window.heard = 0;
      for (const type of ["focus", "blur", "focusin", "focusout"]) document.addEventListener(type, () => window.heard++, true);
    </script>`;
  await inEachEngine(html, async (page, engine) => {
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      const heard = await page.evaluate(() => (window as any).heard);
      seen.push((await focusSeen(page)).seen);
      // The measure takes the focus off and gives it back without the page hearing of it, shown as before
      assert.equal(await page.evaluate(() => (window as any).heard), heard, engine);
      assert.equal(await page.evaluate(() => document.activeElement?.matches(":focus-visible")), true, engine);
    }
    // a link's own ring; none; a box-shadow; an outline in the colour of the page; a lighter grey; the card around the field
    assert.deepEqual(seen, ["shown", "not shown", "shown", "not shown", "faint", "shown"], engine);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "inner", engine);
    await page.keyboard.press("Shift+Tab");
    assert.match((await focusSeen(page)).text, /^button "Faint", barely shown: \d+ px around it change with the focus, by 1\.\d:1 at most/, engine);
  });
});

test("a focus a person cannot see: off the screen, under a fixed footer, or lost", async () => {
  const html = `<body style="font:16px sans-serif;margin:0;height:2000px">
    <a id="skip" href="#main" style="position:absolute;left:-9999px">Skip to the content</a>
    <button id="under" style="position:absolute;top:560px;left:20px">Subscribe</button>
    <footer style="position:fixed;bottom:0;left:0;right:0;height:80px;background:#222;color:#fff">Made-up shop, nothing is sold</footer>
    <button id="gone" onclick="this.remove()" style="position:absolute;top:20px;left:200px">Close</button>`;
  await inEachEngine(html, async (page, engine) => {
    await page.keyboard.press("Tab");
    assert.deepEqual(await focusSeen(page), { text: 'on link "Skip to the content", but a person cannot see it: it is off the screen', seen: "hidden" }, engine);
    await page.keyboard.press("Tab");
    assert.deepEqual(await focusSeen(page), { text: 'on button "Subscribe", but a person cannot see it: footer "Made-up shop, nothing is sold" covers it', seen: "hidden" }, engine);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.deepEqual(await focusSeen(page), { text: "LOST: no element of the page has it", seen: "lost" }, engine);
  });
});

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", "paul"], { env: { ...process.env, WAT_OUT: OUT }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });
}

test("paul adds a tea with the keyboard only: the focus after each key, then the path replayed", () => {
  assert.match(wat("start", url), /on Desktop Safari in webkit/);
  assert.match(wat("press", "Tab"), /^focus: \[1\] link "Pebble Tea", shown: \d+ px around it change with the focus/m);
  for (let i = 0; i < 6; i++) wat("press", "Tab");
  const back = wat("press", "Shift+Tab");
  assert.match(back, /^\[14\] button "Add Assam to cart" \(focused\)$/m);
  assert.match(back, /^focus: \[14\] button "Add Assam to cart", shown/m);
  assert.match(wat("expect", "focused", "14"), /^check recorded on the last step: \{"kind":"focused","target":\{"role":"button","name":"Add Assam to cart"\}\}$/m);
  assert.throws(() => wat("expect", "focused", "9"), /This check is false on the page now/);
  wat("press", "Enter");
  wat("expect", "visible", "Assam (50 g) is in your cart.");
  wat("save", "add-assam-with-keys");

  const log = readFileSync(join(OUT, "runs", "paul", "log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.match(log.find((l) => l.command === "press" && l.args.key === "Shift+Tab").focus, /^\[14\] button "Add Assam to cart", shown/);
  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-add-assam-with-keys.trace.json"), "utf8"));
  assert.deepEqual(trace.steps.map((s: { action: { key?: string } }) => s.action.key ?? "goto"), ["goto", "Tab", "Tab", "Tab", "Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Enter"]);

  // With the seeded bug that removes every focus ring, the same key says the focus does not show
  wat("goto", "/?bug=no-focus-ring");
  assert.match(wat("press", "Tab"), /^focus: \[1\] link "Pebble Tea", NOT SHOWN: nothing around it changes with the focus$/m);

  if (!existsSync(join(OUT, "node_modules"))) symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  const json = execFileSync(process.execPath, [CLI, "test", "paul-add-assam-with-keys", "--browser=webkit", "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  assert.equal(JSON.parse(json).suites[0].specs[0].tests[0].results[0].status, "passed");
});
