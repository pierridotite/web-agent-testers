// The accessibility checks (a11y.ts): each measure on made-up pages in Chromium, WebKit and
// Firefox; the recorder's ringed screenshot; then a check found, recorded as a bug and
// replayed through the wat commands on the demo shop.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, firefox, webkit, type Page } from "@playwright/test";
import { accessibleName, motion, sourceOf, targetSize, textContrast, zoomLayout, type Measure } from "../plugins/web-agent-testers/scripts/a11y.ts";
import { Recorder, loadPlaywright } from "../plugins/web-agent-testers/scripts/browser.ts";
import { readRun, writeReport } from "../plugins/web-agent-testers/scripts/report.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const CLI = join(ROOT, "node_modules/@playwright/test/cli.js");
const OUT = mkdtempSync(join(tmpdir(), "wat-a11y-"));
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
async function inEachEngine(html: string, use: (page: Page, engine: string) => Promise<void>, options: { colorScheme?: "light" | "dark"; viewport?: { width: number; height: number } } = {}): Promise<void> {
  for (const engine of [chromium, webkit, firefox]) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({ viewport: options.viewport ?? { width: 800, height: 900 }, colorScheme: options.colorScheme ?? "light" });
      await page.setContent(html);
      await use(page, engine.name());
    } finally {
      await browser.close();
    }
  }
}

const on = (page: Page, selector: string, measure: (el: Element) => Measure): Promise<Measure> => page.locator(selector).evaluate(measure);

test("target size: 24 x 24 px at least, as drawn; a link inside a sentence is left out", async () => {
  const html = `<body style="font:16px/1.5 sans-serif">
    <button id="big" style="width:120px;height:44px">Add</button>
    <button id="thin" style="padding:1px 8px;font:12px/16px sans-serif;border:0">Subscribe</button>
    <a id="icon" href="#" style="display:inline-block;width:20px;height:20px"></a>
    <p>Read the <a id="inline" href="#">terms</a> before you buy anything from this shop.</p>`;
  await inEachEngine(html, async (page, engine) => {
    assert.deepEqual((await on(page, "#big", targetSize)).problems, [], engine);
    assert.equal((await on(page, "#big", targetSize)).measured, "120 x 44 px (a target needs 24 x 24 px)", engine);
    assert.match((await on(page, "#thin", targetSize)).problems.join(), /^the target is [\d.]+ x 1\d(\.\d)? px: under 24 px high$/, engine);
    assert.deepEqual((await on(page, "#icon", targetSize)).problems, ["the target is 20 x 20 px: under 24 px wide and high"], engine);
    const inline = await on(page, "#inline", targetSize);
    assert.deepEqual(inline.problems, [], engine);
    assert.match(inline.measured, /a link inside a sentence/, engine);
  });
});

test("name: from a label, a text, an image or aria; none, or only a placeholder, is a problem", async () => {
  const html = `<body>
    <label for="a">Email</label><input id="a">
    <input id="b" placeholder="Email for the receipt">
    <input id="c" placeholder="Search" aria-label="Search the shop">
    <select id="d"><option>50 g</option></select>
    <button id="e"><svg width="16" height="16" aria-hidden="true"></svg></button>
    <button id="f"><img src="data:," alt="Close"></button>
    <a id="g" href="#"><span aria-hidden="true">x</span> <span style="position:absolute;width:1px;height:1px;overflow:hidden">Remove Sencha</span></a>
    <input id="h" type="submit">
    <span id="i" role="button" aria-labelledby="lbl"></span><span id="lbl">Close the chat</span>
    <input id="j" title="Your email" placeholder="you@example.com">`;
  await inEachEngine(html, async (page, engine) => {
    const name = async (id: string) => on(page, `#${id}`, accessibleName);
    assert.deepEqual(await name("a"), { measured: 'name "Email" (from its label)', problems: [], boxes: (await name("a")).boxes }, engine);
    assert.deepEqual((await name("b")).problems, ['the field has no label, only the placeholder "Email for the receipt", which disappears when the person types'], engine);
    assert.equal((await name("c")).measured, 'name "Search the shop" (from its aria-label)', engine);
    assert.match((await name("d")).problems.join(), /^it has no name/, engine);
    assert.match((await name("e")).problems.join(), /^it has no name/, engine);
    assert.equal((await name("f")).measured, 'name "Close" (from its text)', engine);
    assert.equal((await name("g")).measured, 'name "Remove Sencha" (from its text)', engine);
    assert.equal((await name("h")).measured, 'name "Submit" (from its value)', engine);
    assert.equal((await name("i")).measured, 'name "Close the chat" (from its aria-labelledby)', engine);
    // A title names a field, but the person still sees no label: the screen list flags it the same way
    assert.match((await name("j")).problems.join(), /only the placeholder "you@example.com"/, engine);
  });
});

// A page that follows the system's light or dark mode, with the mistakes contrast checks are for
const CONTRAST = `<!doctype html><meta name="color-scheme" content="light dark"><body style="font:16px/1.5 sans-serif">
  <p id="plain">Default colours</p>
  <p id="grey" style="color:#333">Grey that a dark mode forgot</p>
  <div style="background:#18181b;padding:8px"><p id="note" style="color:#52525b;margin:0">Green, fresh, grassy. 8 EUR</p></div>
  <p id="faded" style="color:#000;opacity:.3">Faded text</p>
  <p id="large" style="color:#949494;font-size:24px">Large text</p>
  <div style="background:linear-gradient(90deg,#fff,#777);padding:8px"><p id="gradient" style="color:#18181b;margin:0">On a gradient</p></div>
  <div style="background:url(data:image/gif;base64,R0lGODlhAQABAAAAACw=);padding:8px"><p id="photo" style="color:#000;margin:0">On a picture</p></div>
  <button id="green" style="background:#16a34a;color:#fff;border:0;padding:10px 16px;font:16px sans-serif">Add Sencha to cart</button>
  <div style="background:#000;padding:4px"><iframe id="frame" style="border:0;width:300px;height:40px" srcdoc="<p style='color:#444;margin:0'>In a frame</p>"></iframe></div>`;

test("contrast: measured on the colours the browser drew, layers, opacity and gradients included", async () => {
  await inEachEngine(CONTRAST, async (page, engine) => {
    const contrast = (id: string) => on(page, `#${id}`, textContrast);
    assert.equal((await contrast("plain")).measured, "contrast 21.00:1 (#000000 on #ffffff), 16 px text needs 4.5:1", engine);
    assert.deepEqual((await contrast("grey")).problems, [], engine);
    assert.deepEqual((await contrast("note")).problems, ['the text "Green, fresh, grassy. 8 EUR" has a contrast of 2.29:1 (#52525b on #18181b): under 4.5:1 for 16 px text'], engine);
    assert.match((await contrast("faded")).problems.join(), /contrast of 2\.\d\d:1 \(#b3b3b3 on #ffffff\)/, engine);
    // Large text needs 3:1 only
    assert.equal((await contrast("large")).measured, "contrast 3.03:1 (#949494 on #ffffff), 24 px text needs 3:1", engine);
    assert.match((await contrast("gradient")).problems.join(), /3\.95:1 \(#18181b on #777777, the worst colour of a gradient\)/, engine);
    assert.match((await contrast("green")).problems.join(), /3\.29:1 \(#ffffff on #16a34a\)/, engine);
    // A text in an iframe is measured on what its parent page draws under the iframe
    assert.match((await page.frameLocator("#frame").locator("p").evaluate(textContrast)).problems.join(), /2\.15:1 \(#444444 on #000000\)/, engine);
    // On a picture, colours cannot tell: the check is neither true nor false
    const photo = await contrast("photo");
    assert.deepEqual([photo.problems, photo.unmeasured], [[], "the text is on a background image, so its contrast cannot be measured from colours"], engine);
  });
});

test("contrast in dark mode: the page's own dark background, and a colour the dark mode forgot", async () => {
  await inEachEngine(
    CONTRAST,
    async (page, engine) => {
      const plain = await on(page, "#plain", textContrast);
      assert.deepEqual(plain.problems, [], engine);
      // The browser's dark background (Canvas) differs by engine: #121212, #1e1e1e, #1c1b22
      assert.match(plain.measured, /^contrast 1\d\.\d\d:1 \(#[ef][0-9a-f]{5} on #1[0-9a-f]{5}\)/, engine);
      assert.match((await on(page, "#grey", textContrast)).problems.join(), /^the text "Grey that a dark mode forgot" has a contrast of 1\.\d\d:1 \(#333333 on #1[0-9a-f]{5}\)/, engine);
    },
    { colorScheme: "dark" },
  );
});

test("zoom: sideways scrolling, a text cut by its box, texts drawn over each other", async () => {
  const broken = `<body style="font:16px/1.5 sans-serif;margin:0">
    <header style="min-width:480px;background:#eee">Pebble Tea and a long header</header>
    <button style="width:100px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Add Rooibos to cart</button>
    <div style="height:30px;overflow:hidden;width:200px"><p style="margin:0">Line one of a text that wraps over several lines in a small box</p></div>
    <div style="position:relative;height:24px"><span style="position:absolute">First text</span><span style="position:absolute">Second text</span></div>
    <span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Only for screen readers</span><p>Under the screen reader text</p>`;
  await inEachEngine(
    broken,
    async (page, engine) => {
      const { measured, problems, boxes } = await page.evaluate(zoomLayout);
      assert.equal(measured, "400 x 300 px: 4 problem(s)", engine);
      assert.match(problems[0] as string, /^the page scrolls sideways: its content is 480 px wide, the screen 400 px \(header "Pebble Tea and a long header" is 480 px wide\)$/, engine);
      assert.match(problems[1] as string, /^button "Add Rooibos to cart" is cut: \d+ px wide, its content needs \d+ px$/, engine);
      assert.match(problems[2] as string, /^p "Line one of a text that wraps over seve\.\.\." is cut off by the box around it/, engine);
      assert.equal(problems[3], 'the texts "First text" and "Second text" are drawn over each other', engine);
      assert.equal(boxes.length, 5, engine);
    },
    { viewport: { width: 400, height: 300 } },
  );
  await inEachEngine(
    `<body style="font:16px/1.5 sans-serif"><h1>Loose leaf tea</h1><p>Three teas, picked each season.</p><button>Add Sencha to cart</button>`,
    async (page, engine) => assert.deepEqual(await page.evaluate(zoomLayout), { measured: "200 x 150 px: no sideways scrolling, nothing cut off, no texts over each other", problems: [], boxes: [] }, engine),
    { viewport: { width: 200, height: 150 } },
  );
});

test("motion: what moves goes on with reduced motion; a fade, or an animation the page stops, does not count", async () => {
  const html = `<style>
    .ticker { animation: ticker 10s linear infinite } @keyframes ticker { from { text-indent: 100% } to { text-indent: -100% } }
    .fade { animation: fade 3s linear infinite } @keyframes fade { from { opacity: 1 } to { opacity: .4 } }
    .spin { animation: spin 2s linear infinite } @keyframes spin { to { transform: rotate(360deg) } }
    @media (prefers-reduced-motion: reduce) { .spin { animation: none } }
  </style>
  <p id="ticker" class="ticker">Three teas, picked each season.</p><p id="fade" class="fade">Fading</p><div id="spin" class="spin">Loading</div>`;
  await inEachEngine(html, async (page, engine) => {
    const whole = () => page.locator("html").evaluate(motion, true);
    assert.equal((await whole()).problems.length, 2, `${engine}: the spinner moves while no reduced motion is asked for`);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { measured, problems, boxes } = await whole();
    assert.equal(measured, "1 thing(s) still move with reduced motion on", engine);
    assert.deepEqual(problems, ['the animation "ticker" moves p "Three teas, picked each season." (text-indent, 10 s, repeats forever)'], engine);
    assert.equal(boxes.length, 1, engine);
    assert.deepEqual((await page.locator("#fade").evaluate(motion, false)).problems, [], engine);
    assert.equal((await page.locator("#ticker").evaluate(motion, false)).problems.length, 1, engine);
    // An animation started by script, and smooth scrolling of the page, are motion too
    await page.evaluate(() => {
      document.getElementById("fade")?.animate([{ transform: "translateX(0)" }, { transform: "translateX(40px)" }], { duration: 5000, iterations: Infinity });
      document.documentElement.style.scrollBehavior = "smooth";
    });
    const more = (await whole()).problems;
    assert.ok(more.includes('an animation started by script moves p "Fading" (transform, 5 s, repeats forever)'), `${engine}: ${more.join(" | ")}`);
    assert.ok(more.some((p) => p.startsWith("the page scrolls smoothly")), engine);
  });
});

test("a compiled test carries each measure as typed source, without export", () => {
  for (const name of ["targetSize", "accessibleName", "textContrast", "zoomLayout", "motion"] as const) {
    const source = sourceOf(name);
    assert.match(source, new RegExp(`^/\\*\\*\\n[\\s\\S]*\\*/\\n(async )?function ${name}\\(`), name);
    assert.ok(source.endsWith("\n}"), name);
    assert.ok(!source.includes("export "), name);
  }
  assert.match(sourceOf("Measure"), /^\/\*\* What a measure found[\s\S]*\ninterface Measure \{[\s\S]*\n\}$/);
});

test("the recorder rings what it measured on a screenshot, then puts the page back as it was", async () => {
  const rec = new Recorder(loadPlaywright(ROOT), { url, persona: { id: "rings", profile: "p", goal: "g" }, device: "Desktop Chrome", outDir: OUT, port: 0, keyFile: "" });
  await rec.open();
  try {
    await rec.page.setContent(`<button style="padding:1px 8px;font:12px/16px sans-serif">Subscribe</button>`);
    const clean = await rec.page.screenshot({ scale: "css" });
    const size = await rec.measure({ kind: "targetSize", target: { role: "button", name: "Subscribe" } });
    assert.match(size.problems.join(), /under 24 px high/);
    assert.ok(!readFileSync(size.screenshot).equals(clean), "the screenshot shows the ring");
    assert.equal(await rec.page.evaluate(() => document.getElementById("__wat-ring")), null, "the ring is gone");
    assert.ok((await rec.page.screenshot({ scale: "css" })).equals(clean), "the next screenshot is clean");
    await rec.page.setContent(`<style>@keyframes spin { to { transform: rotate(360deg) } }</style><div style="animation:spin 2s linear infinite;width:40px">Loading</div>`);
    // Zoom measures in a viewport half the size, motion with reduced motion: both put back afterwards
    const zoom = await rec.measure({ kind: "zoom" });
    assert.match(zoom.measured, /^at 200% zoom, the 1280 x 720 px screen laid out as 640 x 360 px: /);
    assert.deepEqual(rec.page.viewportSize(), { width: 1280, height: 720 });
    const moving = await rec.measure({ kind: "reducedMotion" });
    assert.match(moving.problems.join(), /moves div "Loading" \(transform, 2 s, repeats forever\)/);
    assert.equal(await rec.page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), false);
    assert.ok(new Set([size.screenshot, zoom.screenshot, moving.screenshot]).size === 3, "one screenshot each, numbered after the others");
  } finally {
    await rec.close();
  }
});

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args, "--as", "nadia"], { env: { ...process.env, WAT_OUT: OUT }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });
}

/** Replays a compiled test of OUT as written, on one engine. */
function replay(name: string, browser: string): { status: string; annotations: { type: string; description?: string }[] } {
  if (!existsSync(join(OUT, "node_modules"))) symlinkSync(join(ROOT, "node_modules"), join(OUT, "node_modules"), "junction");
  const json = execFileSync(process.execPath, [CLI, "test", name, `--browser=${browser}`, "--reporter=json", "--trace=off", "--output", join(OUT, "test-results")], {
    cwd: OUT,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: "" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
  });
  const result = JSON.parse(json).suites[0].specs[0].tests[0].results[0];
  return { status: result.status, annotations: result.annotations };
}

test("the receipt field with only a placeholder: found by the name check, recorded as a bug, replayed as a known bug", () => {
  // Two seeded bugs of the demo shop: a Subscribe button 18 px high, a receipt field whose label became its placeholder
  const home = wat("start", `${url}?bug=receipt-email-placeholder,small-subscribe-button`);
  assert.match(home, /^\[22\] button "Subscribe" \(small target \d+x18\)$/m);
  assert.match(home, /^accessibility: 1 target\(s\) under 24 px: \[22\]$/m);
  assert.match(home, /^accessibility: to record one, "wat bug name N" or "wat bug size N"/m);
  assert.match(wat("bug", "size", "22"), /^bug recorded on the last step: \{"kind":"targetSize","target":\{"role":"button","name":"Subscribe"\}\}$/m);
  wat("click", "9");
  const cart = wat("goto", "/cart.html");
  assert.match(cart, /^\[5\] textbox "Email for the receipt" \(no label: only a placeholder\)$/m);
  assert.match(cart, /^accessibility: 1 field\(s\) with only a placeholder: \[5\]$/m);
  assert.throws(() => wat("expect", "name", "5"), /This check is false on the page now/);
  assert.throws(() => wat("bug", "name", "4"), /Element 4 is a text: the name check is for a control/);
  const bug = wat("bug", "name", "5");
  assert.match(bug, /^measured: no name but the placeholder "Email for the receipt"$/m);
  assert.match(bug, /^ {2}the field has no label, only the placeholder "Email for the receipt", which disappears when the person types$/m);
  assert.match(bug, /^screenshot: .*\d{3}\.png \(what was measured is ringed: green holds, red fails, amber not measured\)$/m);
  // Found by its role and name, not its placeholder: the test still finds the field once it has a label
  assert.match(bug, /^bug recorded on the last step: \{"kind":"accessibleName","target":\{"role":"textbox","name":"Email for the receipt"\}\}$/m);
  assert.match(wat("expect", "name", "6"), /^measured: name "Place order" \(from its text\)$/m);
  assert.match(wat("expect", "zoom"), /^measured: at 200% zoom, the 1280 x 720 px screen laid out as 640 x 360 px: no sideways scrolling/m);
  wat("save", "receipt-email");

  // The run log keeps what was measured and the ringed screenshot, and the report shows it as the bug's proof
  const log = readFileSync(join(OUT, "runs", "nadia", "log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const line = log.find((l) => l.command === "bug" && l.ok && l.check.kind === "accessibleName");
  assert.equal(line.measured, 'no name but the placeholder "Email for the receipt"');
  assert.deepEqual(line.problems, ['the field has no label, only the placeholder "Email for the receipt", which disappears when the person types']);
  assert.ok(existsSync(join(OUT, "runs", "nadia", line.screenshot)));
  const proof = readRun(OUT).traces.flatMap((t) => t.bugs).find((b) => b.oracleId === line.oracle);
  assert.deepEqual(proof?.screens.slice(-1), [`runs/nadia/${line.screenshot}`]);
  writeReport(OUT);
  const nadia = readFileSync(join(OUT, "report", "nadia.html"), "utf8").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  assert.ok(nadia.includes('textbox "Email for the receipt" has a name, not only a placeholder (measured: no name but the placeholder "Email for the receipt"): false when recorded'));

  const spec = readFileSync(join(OUT, "tests", "nadia-receipt-email.spec.ts"), "utf8");
  assert.ok(spec.includes('await expect.poll(() => problems(page.getByRole("textbox", { name: "Email for the receipt", exact: true }), accessibleName), { timeout: 2000 }).toEqual([]);'));
  const result = replay("nadia-receipt-email", "chromium");
  assert.equal(result.status, "passed");
  assert.deepEqual(
    result.annotations.map((a) => `${a.type}: ${a.description}`),
    ["known bug: s1-targetSize-1 is still there", "known bug: s3-accessibleName-1 is still there"],
  );
});
