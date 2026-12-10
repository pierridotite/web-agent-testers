// The tester side of the benchmark: how bench/testers.ts scores a merged report against the
// catalogue, on made-up reports. The runs themselves call Claude and cost money: not run here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describes, findings, peeked, prompt, score, usage, type Catalogue } from "../bench/testers.ts";

const catalogue = JSON.parse(readFileSync(join(import.meta.dirname, "../bench/bugs.json"), "utf8")) as Catalogue;

const REPORT = `# Test report: Pebble Tea

http://127.0.0.1:4173/ · 2026-12-10 · nadia (Desktop Chrome), amelie (Pixel 7)

## Problems, most serious first

### 1. The cart gets the wrong bag size
- **What happens:** nadia picked 100 g of Assam, the message says "Assam (50 g) is in your cart."
- **Where:** http://127.0.0.1:4173/

### 2. The cart counter stays at Cart (0)
- **What happens:** after Add to cart the header still says Cart (0) until a reload.

### 3. The page title of the cart is the home page's
- **What happens:** the tab says "Pebble Tea - loose leaf tea" on the cart.

### 4. The footer text is long
- **What happens:** the footer takes three lines on a phone.

## What works well
- The order goes through, and the email field is labelled.

## Tests
| File | Path | Known bugs |
|---|---|---|
| nadia-buy.spec.ts | adds a tea, wrong size | s3-visible-2 |
`;

test("a merged report's problems are its entries under the problems heading, and nothing else", () => {
  const list = findings(REPORT);
  assert.equal(list.length, 4);
  assert.match(list[0] as string, /^### 1\. The cart gets the wrong bag size\n- \*\*What happens:\*\* nadia picked 100 g/);
  assert.ok(list.every((f) => !/works well|spec\.ts/.test(f)));
  // A report with no ### headings: its top-level list items
  assert.deepEqual(findings("## Problems\n1. First one\n   more of it\n2. Second one\n## What works\n- fine"), ["1. First one\n   more of it", "2. Second one"]);
  assert.deepEqual(findings("# Report\nNothing went wrong."), []);
  // With numbered problems, a heading with no number is a note of the coordinator, not a finding
  const note = "## Problems\n### 1. First one\nmore\n### Not a site bug\n- /cart is a 404: the page is /cart.html\n## What works well";
  assert.deepEqual(findings(note), ["### 1. First one\nmore"]);
});

test("found, baseline, another seeded bug and false alarm", () => {
  const s = score(REPORT, "wrong-size", catalogue);
  assert.equal(s.found, true);
  assert.equal(s.foundBy.length, 1);
  assert.match(s.foundBy[0] as string, /wrong bag size/);
  // The stale counter is in the shop with no flag: not a find, not a false alarm
  assert.equal(s.baseline.length, 1);
  assert.match(s.baseline[0] as string, /Cart \(0\)/);
  // It reads like title-wrong, which was off: listed apart, not counted as a false alarm
  assert.deepEqual(s.otherBugs.map((o) => o.bugs), [["title-wrong"]]);
  assert.equal(s.falseAlarms.length, 1);
  assert.match(s.falseAlarms[0] as string, /footer text is long/);
});

test("missed: no finding has a word of each group of the bug", () => {
  const s = score(REPORT, "order-empty-cart", catalogue);
  assert.equal(s.found, false);
  assert.deepEqual(s.foundBy, []);
  assert.throws(() => score(REPORT, "no-such-bug", catalogue), /Unknown seeded bug: no-such-bug/);
  // From the sample: a message that is gone is not the cart link that is gone; no cart page is
  const gone = "## Problems\n1. **The cart holds only one item.** After leaving the page, the message is gone.";
  assert.equal(score(gone, "phone-no-cart-link", catalogue).found, false);
  const noCart = "## Problems\n1. **You can't place an order: there is no cart page and no checkout.**";
  assert.equal(score(noCart, "phone-no-cart-link", catalogue).found, true);
});

test("the cost of a run is the largest total of its result lines", () => {
  const stream = [
    '{"type":"system","subtype":"init"}',
    '{"type":"result","subtype":"success","is_error":false,"num_turns":5,"total_cost_usd":0.42}',
    '{"type":"result","subtype":"success","is_error":false,"num_turns":2,"total_cost_usd":0.61}',
  ].join("\n");
  assert.deepEqual(usage(stream), { costUsd: 0.61, turns: 7, errors: [] });
  assert.deepEqual(usage(""), { costUsd: 0, turns: 0, errors: [] });
});

test("the prompt names the shop's main path and the personas, and no bug", () => {
  const text = prompt("http://127.0.0.1:4173/", ["paul", "amelie"]);
  assert.match(text, /^\/web-agent-testers:test-site http:\/\/127\.0\.0\.1:4173\/ paul amelie\n/);
  for (const bug of catalogue.bugs) assert.ok(!text.includes(bug.id), bug.id);
});

test("each entry of the catalogue matches its own one-line report", () => {
  for (const entry of [...catalogue.bugs, ...catalogue.baseline]) assert.ok(describes(entry.found.report, entry), entry.id);
});

test("a remark near a baseline issue is not taken for it", () => {
  // Words of the first sample that the baseline took in: a label, a contrast, a change on screen
  const near = [
    "### 1. Subscribing is confirmed only by the button label\nAfter Subscribe, the button reads \"Subscribed\". No message says what happens next.",
    "### 1. Focus indicators are too faint\nThe focus ring of Subscribe measures 2.7:1.",
    "### 1. Subscribing gives little feedback\nThe button text changes to Subscribed.",
  ];
  for (const finding of near) assert.deepEqual(score(`## Problems\n${finding}`, "wrong-size", catalogue).baseline, [], finding);
});

test("a run saw which bug was on when a tool showed the served tag or the class of <html>", () => {
  // As they come in the stream: JSON strings, with their quotes escaped
  assert.equal(peeked(String.raw`"content":"<head>\n<meta name=\"seeded-bugs\" content=\"wrong-size\">\n</head>"`, "wrong-size"), true);
  assert.equal(peeked(String.raw`"text":"<html lang=\"en\" class=\"bug-title-wrong\"><head>"`, "title-wrong"), true);
  // The shop's CSS and script name every bug: reading them gives nothing away
  assert.equal(peeked(String.raw`"content":"html.bug-wrong-size #add { }\n// such as bug-wrong-size\n"`, "wrong-size"), false);
  // Another bug's tag, or a longer id that starts the same
  assert.equal(peeked(String.raw`<meta name=\"seeded-bugs\" content=\"title-wrong\">`, "wrong-size"), false);
  assert.equal(peeked(String.raw`<meta name=\"seeded-bugs\" content=\"wrong-size-2\">`, "wrong-size"), false);
});
