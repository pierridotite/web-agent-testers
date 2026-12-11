// The recorder end to end: real browsers (Chromium, WebKit for an iPhone persona, Firefox for a
// Firefox persona) on the demo shop, driven by the wat commands.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, webkit } from "@playwright/test";
import { Recorder, loadPlaywright } from "../plugins/web-agent-testers/scripts/browser.ts";
import { listElements } from "../plugins/web-agent-testers/scripts/page.js";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-test-"));
// The shop runs in its own process: execFileSync blocks this one while a command runs.
let server: ChildProcess;
const port = 4300 + Math.floor(Math.random() * 500);
const url = `http://127.0.0.1:${port}/`;

function wat(...args: string[]): string {
  return watAs("nadia", ...args);
}

function watAs(as: string, ...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", as], {
    env: { ...process.env, WAT_OUT: OUT, SHOP_PASSWORD: "hunter2-not-in-trace" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
}

interface Result {
  projectName: string;
  results: { status: string }[];
  annotations: { type: string }[];
}

/** Replays a compiled test as written, on one engine, from a folder where it finds @playwright/test. */
function replay(name: string, browser: string): Result {
  if (!existsSync(join(OUT, "node_modules"))) symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  const json = execFileSync(process.execPath, [CLI, "test", name, `--browser=${browser}`, "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  return JSON.parse(json).suites[0].specs[0].tests[0];
}

/** Replays a compiled test of OUT as written, on Chromium and on WebKit: the result on each engine. */
function replayBoth(name: string): { projectName: string; status: string; error?: string }[] {
  let json: string;
  try {
    json = execFileSync(process.execPath, [CLI, "test", name, "--config", join(OUT, "replay.config.mjs"), "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
      cwd: OUT,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 120000,
    });
  } catch (e: any) {
    // A replay that fails exits non-zero, and its JSON report still says which step failed and why
    if (!String(e.stdout ?? "").trimStart().startsWith("{")) throw e;
    json = e.stdout;
  }
  const report = JSON.parse(json);
  const results = report.suites.flatMap((s: any) => s.specs).flatMap((spec: any) => spec.tests).map((t: any) => ({ projectName: t.projectName, status: t.results[0]?.status, error: t.results[0]?.error?.message }));
  // Errors outside a test, such as a browser that does not start, come in report.errors
  if (!results.length) throw new Error(`The replay of ${name} ran no test: ${report.errors?.map((e: any) => e.message).join("\n") || "none matched"}`);
  return results;
}

function assertReplays(name: string): void {
  const results = replayBoth(name);
  assert.deepEqual(results.map((r) => r.projectName).sort(), ["chromium", "webkit"]);
  for (const r of results) assert.equal(r.status, "passed", `${name} on ${r.projectName}: ${r.error}`);
}

before(async () => {
  server = spawn(process.execPath, [join(import.meta.dirname, "serve-demo.ts"), String(port)], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ready) => server.stdout?.once("data", ready));
  // The compiled tests replay from OUT, where they find @playwright/test through this link
  symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  writeFileSync(
    join(OUT, "replay.config.mjs"),
    'export default { testDir: "tests", retries: 0, projects: [{ name: "chromium", use: { browserName: "chromium" } }, { name: "webkit", use: { browserName: "webkit" } }] };\n',
  );
});

after(() => {
  try {
    execFileSync(process.execPath, [WAT, "stop", "--all"], { env: { ...process.env, WAT_OUT: OUT }, stdio: "ignore", timeout: 120000 });
  } finally {
    server.kill();
  }
});

test("a path is recorded with checked locators and compiles to a test", () => {
  const first = wat("start", url);
  assert.match(first, /opened .* on Desktop Chrome/);
  assert.match(first, /\[13\] combobox "Bag size"/);
  assert.match(first, /textbox "you@example.com" \(no label: only a placeholder\)/);

  wat("select", "13", "100 g", "--why", "the bigger bag");
  wat("click", "14");
  assert.match(wat("expect", "visible", "Assam (100 g) is in your cart."), /check recorded/);
  assert.match(wat("bug", "visible", "Cart (1)"), /bug recorded/);
  assert.throws(() => wat("expect", "visible", "Cart (1)"), /false on the page now/);
  assert.throws(() => wat("click", "99"), /no element 99/);
  wat("fill", "22", "--secret", "SHOP_PASSWORD");
  const saved = wat("save", "first-path");
  assert.match(saved, /nadia-first-path\.spec\.ts/);

  const raw = readFileSync(join(OUT, "traces", "nadia-first-path.trace.json"), "utf8");
  assert.ok(!raw.includes("hunter2"), "the secret value is not in the trace");
  const trace = JSON.parse(raw);
  assert.deepEqual(trace.steps[1].action, { kind: "select", target: { role: "combobox", name: "Bag size", nth: 1 }, option: "100 g" });
  assert.deepEqual(trace.steps[2].action, { kind: "click", target: { role: "button", name: "Add Assam to cart" } });
  assert.deepEqual(trace.steps[2].checkpoints[1], { id: "s3-visible-2", check: { kind: "visible", target: { text: "Cart (1)" } }, observed: "failed" });
  assert.deepEqual(trace.steps[3].action, { kind: "fill", target: { placeholder: "you@example.com" }, text: { param: "SHOP_PASSWORD" } });
  assert.deepEqual(trace.params, [{ name: "SHOP_PASSWORD", secret: true }]);

  const spec = readFileSync(join(OUT, "tests", "nadia-first-path.spec.ts"), "utf8");
  assert.ok(!spec.includes("hunter2"));
  assert.match(spec, /fill\(param\("SHOP_PASSWORD"\)\)/);
  assert.ok(readdirSync(join(OUT, "runs", "nadia")).length >= 4, "one screenshot per page command");
});

test("after a save the next path starts fresh on the start page", () => {
  const look = wat("look");
  assert.match(look, /steps in this path: 1/);
  assert.match(look, /link "Cart \(0\)"/);
});

test("goto stays on the site under test", () => {
  assert.throws(() => wat("goto", "https://example.com/"), /pages of the site under test only/);
});

test("a path recorded on WebKit replays on WebKit with no edit", () => {
  // tom's device is an iPhone SE: wat opens it in WebKit, and the compiled test asks for it too
  assert.match(watAs("tom", "start", url), /opened .* on iPhone SE/);
  watAs("tom", "select", "8", "100 g");
  watAs("tom", "click", "9");
  watAs("tom", "expect", "visible", "Sencha (100 g) is in your cart.");
  watAs("tom", "bug", "visible", "Cart (1)");
  watAs("tom", "goto", "/cart.html");
  watAs("tom", "fill", "6", "tom@example.com");
  watAs("tom", "press", "Enter");
  watAs("tom", "expect", "visible", "Thank you! Your order is on its way.");
  watAs("tom", "save", "buy-sencha");
  const spec = readFileSync(join(OUT, "tests", "tom-buy-sencha.spec.ts"), "utf8");
  assert.match(spec, /devices\["iPhone SE"\]/);

  const result = replay("tom-buy-sencha", "webkit");
  assert.equal(result.projectName, "webkit");
  assert.equal(result.results[0]?.status, "passed");
  assert.ok(result.annotations.some((a) => a.type === "known bug"), "the cart counter bug is reported, not failed");
});

test("a path recorded on Firefox replays on Firefox with no edit", () => {
  // ines's device is Desktop Firefox: wat opens it in Firefox, and the compiled test asks for it too
  assert.match(watAs("ines", "start", url), /opened .* on Desktop Firefox in firefox \d+/);
  watAs("ines", "select", "18", "100 g");
  watAs("ines", "click", "19");
  watAs("ines", "expect", "visible", "Rooibos (100 g) is in your cart.");
  watAs("ines", "bug", "visible", "Cart (1)");
  watAs("ines", "click", "2");
  watAs("ines", "expect", "visible", "Rooibos, 100 g");
  watAs("ines", "fill", "6", "ines@example.com");
  watAs("ines", "click", "7");
  watAs("ines", "expect", "visible", "Thank you! Your order is on its way.");
  watAs("ines", "save", "buy-rooibos");
  const spec = readFileSync(join(OUT, "tests", "ines-buy-rooibos.spec.ts"), "utf8");
  assert.match(spec, /devices\["Desktop Firefox"\]/);
  assert.ok(!spec.includes("defaultBrowserType"), "the device's own engine is Firefox: nothing to add");

  const result = replay("ines-buy-rooibos", "firefox");
  assert.equal(result.projectName, "firefox");
  assert.equal(result.results[0]?.status, "passed");
  assert.ok(result.annotations.some((a) => a.type === "known bug"), "the cart counter bug is reported, not failed");
});

test("--browser runs a persona on another engine, and Firefox on a phone is refused", () => {
  // paul's device, Desktop Safari, opens in WebKit; with --browser firefox the running browser says Firefox
  assert.match(watAs("paul", "start", url, "--browser", "firefox"), /opened .* on Desktop Safari in firefox \d+/);
  watAs("paul", "click", "9");
  watAs("paul", "expect", "visible", "Sencha (50 g) is in your cart.");
  watAs("paul", "save", "add-sencha");
  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-add-sencha.trace.json"), "utf8"));
  assert.deepEqual(trace.persona.context, { device: "Desktop Safari", browser: "firefox", theme: "dark" });
  const spec = readFileSync(join(OUT, "tests", "paul-add-sencha.spec.ts"), "utf8");
  assert.ok(spec.includes('  ...devices["Desktop Safari"],\n  defaultBrowserType: "firefox",\n'), "the test asks for Firefox too");

  // Playwright does not support phone emulation in Firefox: tom's iPhone SE is refused before a browser starts
  assert.throws(() => watAs("tom", "start", url, "--browser", "firefox"), /persona "tom": browser "firefox" needs a desktop device/);
});

test("a tab the site opens is followed, and the compiled test follows it too", () => {
  // paul's device is Desktop Safari: recorded on WebKit, replayed on both engines
  assert.match(watAs("paul", "start", `${url}help.html`), /tab 1 of 1/);
  const opened = watAs("paul", "click", "5");
  assert.match(opened, /help\.html "Help - Pebble Tea"  tab 1 of 2/);
  assert.match(opened, /the site opened tab 2 \(\/terms\.html\): "wat tab 2" goes to it/);
  assert.throws(() => watAs("paul", "tab", "3"), /There is no tab 3: 2 tab\(s\) are open/);
  assert.match(watAs("paul", "tab", "2"), /terms\.html "Delivery terms - Pebble Tea"  tab 2 of 2/);
  watAs("paul", "expect", "visible", "Sent within two working days, by post.");
  assert.match(watAs("paul", "tab", "1"), /other tab: \[2\] .*terms\.html/);
  assert.throws(() => watAs("paul", "tab", "1"), /already in tab 1/);
  watAs("paul", "tab", "2");
  assert.match(watAs("paul", "close"), /tab 1 of 1/);
  assert.throws(() => watAs("paul", "close"), /This is the only tab/);

  // The chat is a popup that closes itself once the message is sent: the path goes on in tab 1
  watAs("paul", "click", "8");
  watAs("paul", "tab", "2");
  watAs("paul", "fill", "3", "Do you send to Belgium?");
  const sent = watAs("paul", "click", "4");
  assert.match(sent, /the site closed tab 2, the one you were in: you are back in tab 1/);
  assert.match(sent, /help\.html "Help - Pebble Tea"  tab 1 of 1/);
  watAs("paul", "expect", "visible", "Thanks for your message. We answer by email within a day.");
  watAs("paul", "save", "ask-a-question");

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-ask-a-question.trace.json"), "utf8"));
  const kinds = trace.steps.map((s: { action: { kind: string } }) => s.action.kind);
  assert.deepEqual(kinds, ["goto", "click", "switchTab", "switchTab", "switchTab", "closeTab", "click", "switchTab", "fill", "click", "switchTab"]);
  assert.deepEqual(trace.steps[10].action, { kind: "switchTab", tab: 1, closed: true });
  assert.equal(trace.steps[10].intent, "The site closed tab 2: back to tab 1");
  const spec = readFileSync(join(OUT, "tests", "paul-ask-a-question.spec.ts"), "utf8");
  assert.match(spec, /async \(\{ page, context \}\) => \{/);
  assert.match(spec, /await closesTab\(page, async \(\) => \{\n\s+await page\.getByRole\("button", \{ name: "Send", exact: true \}\)\.click\(\);\n\s+\}\);/);
  assertReplays("paul-ask-a-question");
});

/** An iframe whose page is given inline (same origin as its parent). */
const iframe = (attributes: string, body: string) => `<iframe ${attributes} style="width:300px;height:130px" srcdoc="${body.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"></iframe>`;

test("the elements of a same-origin iframe are listed at their place on the screen", async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 400, height: 600 } });
    await page.goto(`${url}gift.html`);
    await page.evaluate(() => window.scrollBy(0, 100));
    let state = await page.evaluate(listElements);
    const amount = state.elements.find((e: { role: string; name: string }) => e.role === "combobox" && e.name === "Amount");
    const box = await page.frameLocator("iframe[title='Gift card']").getByLabel("Amount").boundingBox();
    assert.ok(box && Math.abs(amount.x - box.x) <= 1 && Math.abs(amount.y - box.y) <= 1, `${engine.name()}: listed at ${amount.x},${amount.y}, on the screen at ${box?.x},${box?.y}`);
    assert.deepEqual(amount.frames, [{ title: "Gift card", name: "", at: 0 }]);
    assert.deepEqual(
      state.frames.map((f: { title: string; readable: boolean }) => [f.title, f.readable]),
      [["Gift card", true], ["Map of our tea gardens", false]],
    );

    // An iframe in an iframe: the place adds up through both
    await page.setContent(`<h1>Frames</h1>${iframe('title="Outer"', iframe('title="Inner"', "<button>Deep</button>"))}`);
    const deep = page.frameLocator("iframe[title='Outer']").frameLocator("iframe[title='Inner']").getByRole("button");
    await deep.waitFor();
    state = await page.evaluate(listElements);
    const button = state.elements.find((e: { name: string }) => e.name === "Deep");
    const at = await deep.boundingBox();
    assert.ok(at && Math.abs(button.x - at.x) <= 1 && Math.abs(button.y - at.y) <= 1, `${engine.name()}: nested button listed at ${button.x},${button.y}, on the screen at ${at?.x},${at?.y}`);
    assert.deepEqual(button.frames.map((f: { title: string }) => f.title), ["Outer", "Inner"]);
    await browser.close();
  }
});

test("an iframe is found by its title, its name or its place, checked on the live page", async () => {
  const rec = new Recorder(loadPlaywright(ROOT), { url, persona: { id: "frames", profile: "p", goal: "g" }, device: "Desktop Chrome", outDir: OUT, port: 0, keyFile: "" });
  await rec.open();
  try {
    await rec.page.setContent(
      iframe('title="Card"', "<button>Pay</button>") +
        iframe('title="Card"', "<button>Pay</button>") +
        iframe('name="news"', "<button>Join</button>") +
        iframe("", "<button>Close</button>") +
        iframe('title="Outer"', iframe('title="Inner"', "<button>Deep</button>")),
    );
    await rec.page.frameLocator("iframe[title='Outer']").frameLocator("iframe[title='Inner']").getByRole("button").waitFor();
    const state = await rec.screen();
    const n = (name: string, i = 0) => (state.elements as { n: number; name: string }[]).filter((e) => e.name === name)[i]?.n ?? 0;
    assert.deepEqual((await rec.targetFor(n("Pay", 1))).target, { role: "button", name: "Pay", frame: [{ title: "Card", nth: 1 }] });
    assert.deepEqual((await rec.targetFor(n("Join"))).target, { role: "button", name: "Join", frame: [{ name: "news" }] });
    assert.deepEqual((await rec.targetFor(n("Close"))).target, { role: "button", name: "Close", frame: [{ nth: 3 }] });
    assert.deepEqual((await rec.targetFor(n("Deep"))).target, { role: "button", name: "Deep", frame: [{ title: "Outer" }, { title: "Inner" }] });
    // The iframe with only a name and the one with nothing are the ones "wat" reports with no title
    assert.equal((state.frames as { title: string }[]).filter((f) => !f.title).length, 2);
  } finally {
    await rec.close();
  }
});

test("an element of a same-origin iframe is used through its frame, and the compiled test replays", () => {
  // arjun's device is a Galaxy S24: recorded on Chromium, replayed on both engines
  const first = watAs("arjun", "start", `${url}gift.html`);
  assert.match(first, /\[6\] combobox "Amount" value "10 EUR" options: 10 EUR \| 25 EUR \| 50 EUR \(in frame "Gift card"\)/);
  assert.match(first, /not listed: the iframe "Map of our tea gardens" \(about:srcdoc\) is from another origin/);
  watAs("arjun", "select", "6", "50 EUR");
  watAs("arjun", "fill", "8", "kai@example.com");
  watAs("arjun", "click", "9");
  // A text that only the iframe has is checked in the iframe
  assert.match(watAs("arjun", "expect", "visible", "A gift card of 50 EUR is in your cart."), /"frame":\[\{"title":"Gift card"\}\]/);
  assert.throws(() => watAs("arjun", "expect", "hidden", "Their email"), /false on the page now/);
  watAs("arjun", "save", "gift-card");

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "arjun-gift-card.trace.json"), "utf8"));
  assert.deepEqual(trace.steps[1].action, { kind: "select", target: { role: "combobox", name: "Amount", frame: [{ title: "Gift card" }] }, option: "50 EUR" });
  const spec = readFileSync(join(OUT, "tests", "arjun-gift-card.spec.ts"), "utf8");
  assert.ok(spec.includes(`page.frameLocator("iframe[title='Gift card']").getByRole("button", { name: "Add the gift card to the cart", exact: true }).click();`));
  assertReplays("arjun-gift-card");
});

test("a keyboard path recorded on WebKit replays on WebKit and on Chromium with no edit", () => {
  // paul's device is Desktop Safari: WebKit. He uses only the keyboard.
  const paul = (...args: string[]) => watAs("paul", ...args);
  assert.match(paul("start", `${url}delivery.html`), /\[6\] field "Delivery day" \(date: fill with YYYY-MM-DD, such as 2026-12-24\)/);
  paul("press", "Tab");
  paul("press", "Tab");
  assert.match(paul("press", "Tab"), /\[6\] field "Delivery day" .*\(focused\)/);
  // The screen shows the date the persona's way; fill takes one format in every engine
  assert.throws(() => paul("fill", "6", "12/24/2026"), /A date field takes YYYY-MM-DD, such as 2026-12-24/);
  paul("fill", "6", "2026-12-24");
  // In a date field Chromium's Tab goes to the next part of the date, WebKit's to the next field
  assert.throws(() => paul("press", "Tab"), /Keys inside a date field differ between browsers/);
  paul("select", "8", "10:00 - 12:00");
  paul("fill", "12", "Please ring twice");
  assert.throws(() => paul("press", "Meta+a"), /Write ControlOrMeta instead of Meta \(ControlOrMeta\+a\)/);
  assert.match(paul("press", "Shift+Tab"), /\[9\] checkbox "Gift wrap \(2 EUR\)" value "not checked" \(focused\)/);
  assert.match(paul("press", "Space"), /\[9\] checkbox "Gift wrap \(2 EUR\)" value "checked" \(focused\)/);
  paul("press", "Tab");
  assert.match(paul("press", "Tab"), /\[13\] button "Confirm delivery" \(focused\)/);
  paul("press", "Enter");
  paul("expect", "visible", "Delivery on Thursday 24 December 2026, 10:00 - 12:00, gift-wrapped.");
  paul("save", "choose-delivery");

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-choose-delivery.trace.json"), "utf8"));
  const keys = trace.steps.filter((s: { action: { kind: string } }) => s.action.kind === "press").map((s: { action: { key: string } }) => s.action.key);
  assert.deepEqual(keys, ["Tab", "Tab", "Tab", "Shift+Tab", "Space", "Tab", "Tab", "Enter"], "the refused keys are not in the path");
  const spec = readFileSync(join(OUT, "tests", "paul-choose-delivery.spec.ts"), "utf8");
  assert.ok(spec.includes('await page.keyboard.press("Shift+Tab");'));

  for (const browser of ["webkit", "chromium"]) {
    const result = replay("paul-choose-delivery", browser);
    assert.equal(result.projectName, browser);
    assert.equal(result.results[0]?.status, "passed", browser);
  }
});

test("a file field hidden behind a styled label gets a fixture, and the compiled test finds it next to itself", () => {
  // lena's device is an iPhone 15 Pro Max: recorded on WebKit, replayed on both engines
  mkdirSync(join(OUT, "fixtures"), { recursive: true });
  copyFileSync(join(ROOT, "examples/fixtures/tea-photo.png"), join(OUT, "fixtures", "my cup.png"));
  // A made-up file next to the folder, and a link to it from inside: neither may be uploaded
  writeFileSync(join(OUT, "outside.txt"), "not a fixture\n");
  symlinkSync(join(OUT, "outside.txt"), join(OUT, "fixtures", "link.png"));
  const first = watAs("lena", "start", `${url}photo.html`);
  assert.match(first, /\[5\] text "Choose a photo" \(file picker: "wat upload 5 <file>"\)/);
  assert.throws(() => watAs("lena", "upload", "5", "/etc/hostname"), /"\/etc\/hostname" is not a path in the fixtures folder/);
  assert.throws(() => watAs("lena", "upload", "5", "../outside.txt"), /leaves the fixtures folder/);
  assert.throws(() => watAs("lena", "upload", "5", "missing.png"), /There is no file "missing.png" in \S+fixtures: put a made-up file there/);
  assert.throws(() => watAs("lena", "upload", "5", "link.png"), /"link.png" is a link to a file outside/);
  assert.throws(() => watAs("lena", "upload", "3", "my cup.png"), /Element 3 is not a file field/);
  assert.throws(() => watAs("lena", "upload", "5", "my cup.png", "my cup.png"), /Element 5 takes one file/);
  // The page read the file itself, not only its name: it knows its size in pixels
  assert.match(watAs("lena", "upload", "5", "my cup.png"), /\[6\] text "Chosen: my cup.png \(24 x 24 pixels\)"/);
  watAs("lena", "expect", "visible", "Chosen: my cup.png (24 x 24 pixels)");
  watAs("lena", "click", "10");
  watAs("lena", "expect", "visible", "Thanks, my cup.png is sent. We may show it here next month.");
  watAs("lena", "save", "share-a-photo");

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "lena-share-a-photo.trace.json"), "utf8"));
  assert.deepEqual(trace.steps.map((s: { action: { kind: string } }) => s.action.kind), ["goto", "upload", "click"]);
  assert.deepEqual(trace.steps[1].action, { kind: "upload", target: { text: "Choose a photo" }, files: ["my cup.png"] });
  const spec = readFileSync(join(OUT, "tests", "lena-share-a-photo.spec.ts"), "utf8");
  assert.ok(spec.includes('await page.getByText("Choose a photo", { exact: true }).setInputFiles(fixture("my cup.png"));'));
  assertReplays("lena-share-a-photo");
});

test("an element is dragged onto another with HTML drag and drop, and the compiled test drags it too", () => {
  // paul's device is Desktop Safari: recorded on WebKit, replayed on both engines
  const first = watAs("paul", "start", `${url}rank.html`);
  assert.match(first, /\[5\] text "Assam" \(draggable: "wat drag 5 <number to drop it on>"\)/);
  assert.doesNotMatch(first, /\[1\] link "Pebble Tea" \(draggable/, "a link can be dragged by default, but the page does not ask for it");
  assert.throws(() => watAs("paul", "drag", "5", "5"), /Drop the element on another one/);
  assert.throws(() => watAs("paul", "drag", "5"), /wat drag <element to drag> <element to drop it on>/);
  // Assam takes the place of Rooibos; Rooibos and Sencha move up by one
  assert.match(watAs("paul", "drag", "5", "7"), /\[5\] text "Sencha".*\n\[6\] text "Rooibos".*\n\[7\] text "Assam"/);
  // The run log names the element dragged, and the arguments say where it went
  const log = readFileSync(join(OUT, "runs", "paul", "log.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
  const drag = log.filter((e) => e.command === "drag" && e.ok)[0];
  assert.deepEqual([drag.target, drag.args], ['[5] text "Assam"', { n: 5, to: 7 }]);
  watAs("paul", "drag", "8", "5");
  watAs("paul", "click", "9");
  watAs("paul", "expect", "visible", "Your ranking is saved: 1. Earl Grey, 2. Sencha, 3. Rooibos, 4. Assam.");
  watAs("paul", "save", "rank-teas");

  const trace = JSON.parse(readFileSync(join(OUT, "traces", "paul-rank-teas.trace.json"), "utf8"));
  assert.deepEqual(trace.steps[1].action, { kind: "drag", target: { text: "Assam" }, to: { text: "Rooibos" } });
  const spec = readFileSync(join(OUT, "tests", "paul-rank-teas.spec.ts"), "utf8");
  assert.ok(spec.includes('await page.getByText("Earl Grey", { exact: true }).dragTo(page.getByText("Sencha", { exact: true }));'));
  assertReplays("paul-rank-teas");
});
