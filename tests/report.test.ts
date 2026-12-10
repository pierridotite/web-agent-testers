// The HTML report of a run (wat report), on a fixed made-up run: tests/fixtures/run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { describeCheck, writeReport } from "../plugins/web-agent-testers/scripts/report.ts";

const FIXTURE = join(import.meta.dirname, "fixtures", "run");
const WAT = join(import.meta.dirname, "../plugins/web-agent-testers/scripts/wat.ts");
const PERSONAS = ["nadia", "tom", "arjun"];

/** A copy of the fixture run, changed by `change`, so that the report is written outside the repository. */
function copyRun(change?: (dir: string) => void): string {
  const dir = join(mkdtempSync(join(tmpdir(), "wat-report-")), "run");
  cpSync(FIXTURE, dir, { recursive: true });
  change?.(dir);
  return dir;
}

const html = (dir: string, page: string): string => readFileSync(join(dir, "report", page), "utf8");
const pages = (dir: string): string[] => readdirSync(join(dir, "report")).filter((f) => f.endsWith(".html")).sort();
const text = (s: string): string => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** The positions of `needles` in `haystack`, which must all be there, in this order. */
function assertInOrder(haystack: string, needles: string[], what: string): void {
  let from = 0;
  for (const needle of needles) {
    const at = haystack.indexOf(needle, from);
    assert.ok(at >= 0, `${what}: "${needle}" comes after the one before`);
    from = at + needle.length;
  }
}

const run = copyRun();
writeReport(run);

test("wat report writes the overview and one page per persona, and prints the overview's path", () => {
  const dir = copyRun();
  const printed = execFileSync(process.execPath, [WAT, "report", dir], { encoding: "utf8" }).trim();
  assert.equal(printed, join(dir, "report", "index.html"));
  assert.deepEqual(pages(dir), ["arjun.html", "index.html", "nadia.html", "tom.html"]);
  // with no argument, the output folder (WAT_OUT, else web-agent-testers/)
  rmSync(join(dir, "report"), { recursive: true });
  execFileSync(process.execPath, [WAT, "report"], { encoding: "utf8", env: { ...process.env, WAT_OUT: dir } });
  assert.ok(existsSync(join(dir, "report", "index.html")));
  assert.throws(() => execFileSync(process.execPath, [WAT, "report", join(dir, "nothing")], { stdio: "pipe" }), /No run in .*nothing/);
});

test("the same run gives the same pages, byte for byte", () => {
  const again = copyRun();
  writeReport(again);
  for (const page of pages(run)) assert.equal(html(again, page), html(run, page), page);
});

test("every link and image resolves to a file of the run folder, by a relative address", () => {
  for (const page of pages(run)) {
    const source = html(run, page);
    for (const m of source.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
      const url = text(m[1] as string);
      assert.ok(!/^([a-z][a-z0-9+.-]*:|\/)/i.test(url), `${page}: ${url} is relative`);
      const [path, hash] = url.split("#");
      const target = path ? resolve(run, "report", decodeURIComponent(path)) : join(run, "report", page);
      assert.ok(target.startsWith(run + sep), `${page}: ${url} stays in the run folder`);
      assert.ok(existsSync(target), `${page}: ${url} exists`);
      if (hash) assert.ok(readFileSync(target, "utf8").includes(`id="${hash}"`), `${page}: #${hash} is on the page`);
    }
  }
});

test("every text of the run folder is escaped: a finding, a page title, a reason, a console error", () => {
  for (const page of pages(run)) {
    const source = html(run, page);
    assert.ok(!/<script/i.test(source), `${page} has no script`);
    assert.ok(!/<img[^>]*onerror/i.test(source), `${page} has no image from a report`);
    assert.ok(!source.includes("<b>cart</b>") && !source.includes("Contact <us>"), `${page}: no markup from the site`);
  }
  assert.ok(html(run, "index.html").includes("&lt;script&gt;alert(&quot;finding&quot;)&lt;/script&gt;"));
  assert.ok(html(run, "index.html").includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.ok(html(run, "tom.html").includes("&lt;script&gt;alert(&#39;why&#39;)&lt;/script&gt;"));
  assert.ok(html(run, "nadia.html").includes("console error: &lt;b&gt;cart&lt;/b&gt; is undefined"));
  assert.ok(html(run, "nadia.html").includes("Clicks link &quot;Contact &lt;us&gt;&quot;"));
});

test("the overview has the site, the date, the personas with their devices, and links to their pages", () => {
  const index = text(html(run, "index.html"));
  assert.match(index, /<h1 id="title">Pebble Tea<\/h1>/);
  assert.match(index, /http:\/\/shop\.test\/ · 9 December 2026 · 3 personas: nadia \(Desktop Chrome\), tom \(iPhone SE\), arjun \(Galaxy S24\)/);
  assertInOrder(index, ['href="nadia.html">nadia', 'href="tom.html">tom', 'href="arjun.html">arjun'], "personas");
  assert.match(index, /Galaxy S24, en-IN, more contrast/);
});

test("the findings keep the order of REPORT.md, each with its proof: its screenshot and the check that failed", () => {
  const index = text(html(run, "index.html"));
  const titles = [
    'The cart counter stays at "Cart (0)" after "Add to cart"',
    "The contact page has no opening hours",
    'On a phone, "Add to cart" seems to do nothing',
    "The newsletter field has only a placeholder",
  ];
  assertInOrder(index, titles, "findings");
  const first = index.slice(index.indexOf(titles[0] as string), index.indexOf(titles[1] as string));
  assert.match(first, /<img src="\.\.\/runs\/nadia\/004\.png"/);
  assert.match(first, /Check that failed<\/span>"Cart \(1\)" is visible, in arjun's path <code>fast-buy<\/code>, step 2/);
  assert.match(first, /Check that failed<\/span>"Cart \(1\)" is visible, in nadia's path <code>buy-assam<\/code>, step 4/);
  const third = index.slice(index.indexOf(titles[2] as string), index.indexOf(titles[3] as string));
  assert.match(third, /<img src="\.\.\/runs\/arjun\/002\.png"/);
  assert.doesNotMatch(third, /Check that failed/, "the screenshot also shows the cart counter, but this finding does not quote its check");
  // a tester's own report: its problems, a bare screenshot name is the tester's
  const nadia = text(html(run, "nadia.html"));
  assertInOrder(nadia, ['The cart counter stays at "Cart (0)"', "The contact page has no opening hours", "The newsletter field has only a placeholder"], "nadia's findings");
  assert.match(nadia, /<img src="\.\.\/runs\/nadia\/011\.png"[^>]*><\/a><figcaption>nadia, 011\.png/);
  assert.match(nadia, /Check that failed<\/span>"Opening hours" is visible/);
});

test("a persona's page shows each path as its screens in order, with the action under each", () => {
  const nadia = text(html(run, "nadia.html"));
  assertInOrder(nadia, ["Path</span> <code>buy-assam</code>", "Path</span> <code>find-contact</code>"], "paths");
  assertInOrder(nadia, ["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"].map((n) => `runs/nadia/${n}.png`), "screens");
  assertInOrder(
    nadia,
    ["Opens the site", 'Clicks link "Assam"', 'Chooses "100 g" in combobox "Bag size"', 'Clicks button "Add to cart"', "Assam (100 g) is in your cart.", '"Cart (1)" is visible: false when recorded', "Types the value of EMAIL in textbox", "Starts again from the start page", 'Clicks link "Delivery"'],
    "actions",
  );
  assert.match(nadia, /“She reads about the Assam before buying”/);
  assert.match(nadia, /9 December 2026, 10:00 to 10:0\d UTC/);
  assert.ok(!nadia.includes("runs/nadia/013.png"), "a look after the last save is not a path");
  // tom: a failed command, and what he did after his last save
  const tom = text(html(run, "tom.html"));
  assert.match(tom, /Failed<\/span>There is no element 9 on the screen any more/);
  assertInOrder(tom, ["Path</span> <code>quick-look</code>", "Not saved", "runs/tom/005.png", "runs/tom/006.png"], "tom's paths");
  assert.match(tom, /<span class="badge warn">No test file<\/span>/);
  assert.match(tom, /Flagged: 1 control with no name, 1 field with only a placeholder, 2 targets under 24 px, the page scrolls sideways/);
});

test("without the run log, the paths come from the traces: their steps, intents and screens", () => {
  const dir = copyRun((d) => {
    for (const p of PERSONAS) for (const f of ["log.jsonl", "run.json"]) rmSync(join(d, "runs", p, f));
  });
  writeReport(dir);
  const nadia = text(html(dir, "nadia.html"));
  assertInOrder(nadia, ["runs/nadia/001.png", "runs/nadia/004.png", "runs/nadia/008.png", "runs/nadia/009.png", "runs/nadia/012.png", "Other screens", "runs/nadia/013.png"], "screens");
  assertInOrder(nadia, ["Opens the site", 'Clicks link "Assam"', "“She reads about the Assam before buying”", 'Clicks the element with test id "cart-link"', "Types the value of EMAIL"], "steps");
  assert.match(nadia, /no run log/);
  const index = text(html(dir, "index.html"));
  // no page title without the log: the site's address is the heading
  assert.match(index, /<h1 id="title">http:\/\/shop\.test\/<\/h1>\n<p class="lead">9 December 2026 · 3 personas/, "site and date from the traces");
  const tom = text(html(dir, "tom.html"));
  assertInOrder(tom, ["runs/tom/001.png", "runs/tom/002.png", "runs/tom/004.png", "Other screens", "runs/tom/003.png", "runs/tom/005.png"], "tom's screens");
});

test("a dialog the tester saw, the answer and the check on its message are in words", () => {
  const dir = copyRun((d) => {
    const log = join(d, "runs", "tom", "log.jsonl");
    const lines = [
      { command: "click", args: { n: 5 }, target: '[5] button "Checkout"', ok: true, events: [], dialog: { type: "alert", message: "Subtotal: 29.45 EUR" } },
      { command: "dialog", args: { answer: "accept" }, ok: true, events: [], answered: { type: "alert", message: "Subtotal: 29.45 EUR", answer: "accept", step: "s3" } },
      { command: "expect", args: { what: "dialog", value: "Subtotal: 29.45 EUR" }, ok: true, check: { kind: "dialog", message: "Subtotal: 29.45 EUR" }, oracle: "s3-dialog-1", observed: "held" },
      { command: "dialog", args: { answer: "accept", text: "For Ann" }, ok: true, events: [] },
    ];
    writeFileSync(log, readFileSync(log, "utf8") + lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  });
  writeReport(dir);
  const tom = text(html(dir, "tom.html"));
  assertInOrder(tom, ['Clicks button "Checkout": the page shows an alert that says "Subtotal: 29.45 EUR"', "Answers the dialog with OK", 'the last dialog said "Subtotal: 29.45 EUR"', 'Types "For Ann" in the prompt and presses OK'], "dialog");
});

test("a log line cut short, or written by another version, does not stop the report", () => {
  const dir = copyRun((d) => {
    const log = join(d, "runs", "arjun", "log.jsonl");
    writeFileSync(log, `${readFileSync(log, "utf8")}{"command":"drag","target":42,"args":"x","url":["no"],"events":"no","screenshot":"../../secret.png"}\n{"at":"2026-12-09T10:09:00.000Z","command":"cli`);
  });
  writeReport(dir);
  const arjun = text(html(dir, "arjun.html"));
  assert.match(arjun, /Path<\/span> <code>fast-buy<\/code>/);
  assert.match(arjun, /<p class="act"><span class="num">\d+<\/span>drag<\/p>/, "an unknown command is shown by its name");
  assert.ok(!arjun.includes("secret.png"));
});

test("without REPORT.md, the findings come from the testers' reports, the first of each persona first", () => {
  const dir = copyRun((d) => rmSync(join(d, "REPORT.md")));
  writeReport(dir);
  const index = text(html(dir, "index.html"));
  assert.match(index, /there is no merged <code>REPORT\.md<\/code>/);
  assertInOrder(
    index,
    [
      'The cart counter stays at "Cart (0)" after "Add to cart"', // nadia's first
      "The page scrolls sideways on a small phone", // tom's first
      '"Add to cart" seems to do nothing on a phone', // arjun's first
      "The contact page has no opening hours", // nadia's second
      "Two targets are under 24 px",
      "The checkout page has no way back to the cart",
      "The newsletter field has only a placeholder",
    ],
    "findings",
  );
});

test("an accessibility check reads as a sentence: what had to be true on the page", () => {
  const sentences = [
    [{ kind: "focused", target: { role: "link", name: "Cart (0)" } }, 'link "Cart (0)" has the keyboard focus'],
    [{ kind: "targetSize", target: { role: "button", name: "Subscribe" } }, 'button "Subscribe" is at least 24 x 24 px'],
    [{ kind: "accessibleName", target: { role: "textbox", name: "Email for the receipt" } }, 'textbox "Email for the receipt" has a name, not only a placeholder'],
    [{ kind: "textContrast", target: { text: "Assam" } }, 'the text of "Assam" has enough contrast'],
    [{ kind: "zoom" }, "at 200% zoom, the page does not scroll sideways and nothing is cut off or drawn over a text"],
    [{ kind: "reducedMotion" }, "with reduced motion, nothing moves on the page"],
    [{ kind: "reducedMotion", target: { text: "Loading" } }, 'with reduced motion, nothing moves in "Loading"'],
  ] as const;
  for (const [check, words] of sentences) assert.equal(describeCheck(check), words);
});

test("the pages open in Chromium with no console error and no broken image, in light, in dark and on a phone", async () => {
  const browser = await chromium.launch();
  try {
    for (const [mode, viewport] of [["light", { width: 1280, height: 900 }], ["dark", { width: 1280, height: 900 }], ["phone", { width: 375, height: 740 }]] as const) {
      const context = await browser.newContext({ viewport, colorScheme: mode === "dark" ? "dark" : "light" });
      for (const name of pages(run)) {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("requestfailed", (r) => errors.push(`${r.url()} ${r.failure()?.errorText}`));
        await page.goto(pathToFileURL(join(run, "report", name)).href);
        const state = await page.evaluate(() => ({
          broken: [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute("src")),
          noAlt: [...document.images].filter((i) => !i.alt.trim()).length,
          h1: document.querySelectorAll("h1").length,
          sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
          background: getComputedStyle(document.body).backgroundColor,
        }));
        assert.deepEqual(errors, [], `${name} in ${mode}: no console error`);
        assert.deepEqual(state.broken, [], `${name} in ${mode}: no broken image`);
        assert.equal(state.noAlt, 0, `${name}: every image has an alt text`);
        assert.equal(state.h1, 1, `${name}: one h1`);
        assert.equal(state.sideways, false, `${name} in ${mode}: the page does not scroll sideways`);
        assert.equal(state.background, mode === "dark" ? "rgb(14, 16, 19)" : "rgb(245, 246, 248)", `${name} follows the ${mode === "dark" ? "dark" : "light"} setting`);
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
});
