// The report reads the run log as wat writes it: a real browser on the demo shop, driven by
// the wat commands, then `wat report` on the folder they leave: the strip of screens, the
// site map, and the finding with its test.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WAT = join(import.meta.dirname, "../plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-report-log-"));
let server: ChildProcess;
let url = "";

function wat(...args: string[]): string {
  return execFileSync(process.execPath, [WAT, ...args], { env: { ...process.env, WAT_OUT: OUT }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });
}

const text = (s: string): string => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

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

test("wat report shows a path from the run log wat writes: each command under its screen, the bug, the failed command", () => {
  wat("start", url, "--as", "nadia");
  wat("select", "13", "100 g", "--why", "the bigger bag", "--as", "nadia");
  wat("click", "14", "--as", "nadia");
  wat("bug", "visible", "Cart (1)", "--as", "nadia");
  assert.throws(() => wat("click", "99", "--as", "nadia"), /no element 99/);
  wat("goto", "/cart.html", "--as", "nadia");
  wat("save", "buy-assam", "--as", "nadia");
  wat("stop", "--as", "nadia");
  writeFileSync(join(OUT, "REPORT.md"), '# Report\n\n## Problems, most serious first\n\n1. **The cart counter stays at "Cart (0)" after "Add to cart"**: it should say "Cart (1)". Seen by nadia.\n');

  assert.equal(wat("report", OUT).trim(), join(OUT, "report", "index.html"));
  const page = text(readFileSync(join(OUT, "report", "nadia.html"), "utf8"));
  assert.match(page, /<dt>Device<\/dt><dd>Desktop Chrome \(chromium\)<\/dd>/);
  assert.match(page, /<dt>Commands<\/dt><dd>9 commands, 5 screenshots, 1 failed<\/dd>/);
  const strip = page.slice(page.indexOf("<code>buy-assam</code>"), page.indexOf("</ol>", page.indexOf("<code>buy-assam</code>")));
  const frames = [...strip.matchAll(/<li class="frame[^"]*">\n(.*?)\n<\/li>/gs)].map((m) => m[1] as string);
  assert.deepEqual(
    frames.map((f) => [/<img src="\.\.\/runs\/nadia\/(\d+\.png)"/.exec(f)?.[1] ?? "no screen", /<\/span>([^<]*)<\/p>/.exec(f)?.[1]]),
    [
      ["001.png", "Opens the site"],
      ["002.png", 'Chooses "100 g" in combobox "Bag size"'],
      ["003.png", 'Clicks button "Add Assam to cart"'],
      ["no screen", "Clicks element 99"],
      ["004.png", "Goes to /cart.html"],
    ],
  );
  assert.match(frames[1] as string, /<p class="why">“the bigger bag”<\/p>/);
  assert.match(frames[2] as string, /<span class="badge bad">Bug<\/span>"Cart \(1\)" is visible: false when recorded/);
  assert.match(frames[3] as string, /<span class="badge bad">Failed<\/span>There is no element 99 on the screen any more/);
  for (const n of ["001", "002", "003", "004"]) assert.ok(existsSync(join(OUT, "runs", "nadia", `${n}.png`)));
  assert.match(page, /<a href="\.\.\/tests\/nadia-buy-assam\.spec\.ts"><code>tests\/nadia-buy-assam\.spec\.ts<\/code><\/a>/);

  // the finding gets the check that failed, and the screen of that step as its proof
  const overview = text(readFileSync(join(OUT, "report", "index.html"), "utf8"));
  assert.match(overview, /"Cart \(1\)" is visible, in nadia's path <code>buy-assam<\/code>, step 3 \(<code>s3-visible-1<\/code>\)/);
  assert.match(overview, /<figure><a class="shot" href="\.\.\/runs\/nadia\/003\.png">/);
  // the site map: the two screens, and nadia's move from one to the other
  assert.deepEqual([...overview.matchAll(/data-screen="([^"]*)"/g)].map((m) => m[1]), ["/", "/cart.html"]);
  assert.match(overview, /<g class="move" data-from="\/" data-to="\/cart\.html">.*?data-persona="nadia"/);
  // and the finding has a test: the test of the path reports the bug as a known bug
  assert.match(overview, /1 of 1 finding has a test\./);
});
