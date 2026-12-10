// The summary the GitHub Action writes on a pull request, from the JSON reports of real
// replays of the demo paths (tests/fixtures/make-reports.ts made them).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compileToPlaywright } from "../plugins/web-agent-testers/scripts/compile.ts";
import { describeLocator, knownBugsIn, plainReason, summarize } from "../action/summary.ts";

const report = (name: string) => JSON.parse(readFileSync(`tests/fixtures/${name}.json`, "utf8"));
const options = { tests: "examples/tests", baseUrl: "http://127.0.0.1:4173" };

test("the demo shop as it is: both paths pass, the cart counter is a known bug", () => {
  const summary = summarize(report("report-demo"), options);
  assert.deepEqual([summary.passed, summary.failed, summary.knownBugs, summary.bugsFixed], [2, 0, 1, 0]);
  const md = summary.markdown;
  assert.match(md, /^### web-agent-testers: 2 paths passed, 1 known bug still there$/m);
  assert.match(md, /^The tests of `examples\/tests` replayed on http:\/\/127\.0\.0\.1:4173, with no model\.$/m);
  assert.ok(md.includes("**Known bugs still there**\n\n- **nadia-buy-assam** (Chromium) at `s3: Adds the Assam to her cart`: `Cart (1)` should be visible (check `s3-visible-2`)."));
  assert.ok(md.includes("- **arjun-subscribe** (Chromium)\n- **nadia-buy-assam** (Chromium)"), "the passed paths, each on its persona's engine");
  assert.doesNotMatch(md, /\*\*Failed\*\*|\*\*Bugs fixed\*\*/);
});

test("a broken shop: the failing step in plain words, and the bug fixed", () => {
  const summary = summarize(report("report-demo-broken"), { ...options, reportUrl: "https://example.com/artifact", runUrl: "https://example.com/run" });
  assert.deepEqual([summary.passed, summary.failed, summary.knownBugs, summary.bugsFixed], [1, 1, 0, 1]);
  const md = summary.markdown;
  assert.match(md, /^### web-agent-testers: 1 of 2 paths failed, 1 bug fixed$/m);
  // one line for both engines, with the step's intent and what went wrong
  assert.ok(md.includes("**Failed**\n\n- **nadia-buy-assam** (Chromium, WebKit) failed at `s6: Places the order`: `Thank you! Your order is on its way.` did not appear."));
  assert.ok(md.includes("**Bugs fixed**\n\n- **nadia-buy-assam** (Chromium, WebKit) at `s3: Adds the Assam to her cart`: `Cart (1)` is visible now (check `s3-visible-2`)."));
  assert.match(md, /For the replay to fail if one comes back, remove `"observed": "failed"` from its check in the trace/);
  assert.ok(md.includes("<summary>Passed</summary>\n\n- **arjun-subscribe** (Chromium, WebKit)\n"));
  assert.ok(md.includes("[HTML report and screenshots](https://example.com/artifact) · [run](https://example.com/run)"));
  assert.doesNotMatch(md, /Known bugs still there|\u001b/);
});

test("a replay that found no test says so", () => {
  const summary = summarize({ suites: [], errors: [{ message: "Error: No tests found" }] }, options);
  assert.match(summary.markdown, /^### web-agent-testers: no path replayed$/m);
  assert.ok(summary.markdown.includes("**The replay could not run every test**\n\n- `No tests found`"));
});

test("what went wrong, in plain words, from Playwright's messages", () => {
  // Messages as Playwright 1.63 writes them, from failing replays of the demo shop
  const cases: [string, string][] = [
    ["Error: locator.click: Test timeout of 30000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Add Matcha to cart', exact: true })\n", "could not click the button `Add Matcha to cart`: `Test timeout of 30000ms exceeded`"],
    ["Error: Set EMAIL to replay this test", "`Set EMAIL to replay this test`"],
    ['Error: page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1:4173/\nCall log:\n  - navigating to "http://127.0.0.1:4173/", waiting until "load"\n', "the page did not open: `net::ERR_CONNECTION_REFUSED at http://127.0.0.1:4173/`"],
    ['Error: expect(page).toHaveURL(expected) failed\n\nExpected pattern: /^[^:]+:\\/\\/[^/]+\\/cart\\.html(#.*)?$/\nReceived string:  "http://127.0.0.1:4173/"\nTimeout: 5000ms', "the page is `http://127.0.0.1:4173/`, not the one recorded"],
    ['Error: expect(page).toHaveTitle(expected) failed\n\nExpected: "Pebble Coffee"\nReceived: "Pebble Tea - loose leaf tea"\nTimeout:  5000ms', "the page title is `Pebble Tea - loose leaf tea`, not `Pebble Coffee`"],
    ["Error: expect(locator).toHaveCount(expected) failed\n\nLocator:  getByText('Pain', { exact: true }).visible()\nExpected: 0\nReceived: 1\nTimeout:  5000ms", "`Pain` is still on the screen"],
    ["Error: \u001b[2mexpect(\u001b[22m\u001b[31mlocator\u001b[39m\u001b[2m).\u001b[22mtoBeVisible\u001b[2m(\u001b[22m\u001b[2m)\u001b[22m failed\n\nLocator: getByLabel('Email for the receipt', { exact: true })\nExpected: visible", "the field `Email for the receipt` did not appear"],
    ["Test timeout of 30000ms exceeded.", "`Test timeout of 30000ms exceeded`"],
    [
      "Error: \u001b[2mexpect(\u001b[22m\u001b[31mlocator\u001b[39m\u001b[2m).\u001b[22mtoBeFocused\u001b[2m(\u001b[22m\u001b[2m)\u001b[22m failed\n\nLocator:  getByRole('link', { name: 'Cart (0)', exact: true })\nExpected: focused\nReceived: inactive\nTimeout:  2000ms\n",
      "the link `Cart (0)` does not have the keyboard focus",
    ],
    // an accessibility check: the problems it measured
    [
      'Error: \u001b[2mexpect(\u001b[22m\u001b[31mreceived\u001b[39m\u001b[2m).\u001b[22mtoEqual\u001b[2m(\u001b[22m\u001b[32mexpected\u001b[39m\u001b[2m) // deep equality\u001b[22m\n\n\u001b[32m- Expected  - 1\u001b[39m\n\u001b[31m+ Received  + 3\u001b[39m\n\n\u001b[32m- Array []\u001b[39m\n\u001b[31m+ Array [\u001b[39m\n\u001b[31m+   "the field has no label, only the placeholder \\"Email for the receipt\\", which disappears when the person types",\u001b[39m\n\u001b[31m+ ]\u001b[39m\n\nCall Log:\n- Timeout 2000ms exceeded while waiting on the predicate',
      '`the field has no label, only the placeholder "Email for the receipt", which disappears when the person types`',
    ],
  ];
  for (const [message, words] of cases) assert.equal(plainReason(message), words);
});

test("elements in plain words, as Playwright prints them and as compiled tests write them", () => {
  assert.equal(describeLocator("getByTestId('todo-item').nth(2)"), "the element `todo-item` (test id) (number 3)");
  assert.equal(describeLocator("getByText('It\\'s \"here\"', { exact: true })"), '`It\'s "here"`');
  assert.equal(describeLocator('page.getByRole("combobox", { name: "Bag size", exact: true }).nth(1)'), "the combobox `Bag size` (number 2)");
  assert.equal(describeLocator("getByRole('dialog')"), "the dialog");
  assert.equal(describeLocator("locator('#cart')"), "`locator('#cart')`");
  assert.equal(describeLocator("getByText('Use `wat`')"), "`` Use `wat` ``");
});

test("every check compile.ts writes as a known bug is described", () => {
  const steps = [
    { id: "s1", intent: "Open the site", action: { kind: "goto", path: "/" } },
    {
      id: "s2",
      action: { kind: "click", target: { role: "button", name: "Pay" } },
      checkpoints: [
        { id: "b1", check: { kind: "visible", target: { text: "Paid" } }, observed: "failed" },
        { id: "b2", check: { kind: "notVisible", target: { role: "dialog" } }, observed: "failed" },
        { id: "b3", check: { kind: "url", path: "/thanks" }, observed: "failed" },
        { id: "b4", check: { kind: "url", path: "/#/done" }, observed: "failed" },
        { id: "b5", check: { kind: "title", text: "Thanks" }, observed: "failed" },
        { id: "b12", check: { kind: "focused", target: { role: "link", name: "Cart (0)" } }, observed: "failed" },
        { id: "b6", check: { kind: "targetSize", target: { role: "button", name: "Subscribe" } }, observed: "failed" },
        { id: "b7", check: { kind: "accessibleName", target: { role: "textbox", name: "Email for the receipt" } }, observed: "failed" },
        { id: "b8", check: { kind: "textContrast", target: { text: "Assam" } }, observed: "failed" },
        { id: "b9", check: { kind: "zoom" }, observed: "failed" },
        { id: "b10", check: { kind: "reducedMotion" }, observed: "failed" },
        { id: "b11", check: { kind: "reducedMotion", target: { text: "Loading" } }, observed: "failed" },
      ],
    },
  ];
  const trace = { schema: "ecr.trace/0", id: "t-1", adapter: { id: "web-playwright" }, persona: { id: "t", profile: "p", goal: "g" }, steps, provenance: { exploredAt: "2026-12-09T12:00:00Z" } };
  const bugs = knownBugsIn(compileToPlaywright(trace).content);
  assert.deepEqual(Object.fromEntries(bugs), {
    b1: { step: "s2", check: ["`Paid`", "visible"] },
    b2: { step: "s2", check: ["the dialog", "hidden"] },
    b3: { step: "s2", check: ["the page", "`/thanks`"] },
    b4: { step: "s2", check: ["the page", "`/#/done`"] },
    b5: { step: "s2", check: ["the page title", "`Thanks`"] },
    b6: { step: "s2", check: ["the button `Subscribe`", "at least 24 x 24 px"] },
    b12: { step: "s2", check: ["the link `Cart (0)`", "focused"] },
    b7: { step: "s2", check: ["the textbox `Email for the receipt`", "named, not only by a placeholder"] },
    b8: { step: "s2", check: ["`Assam`", "readable, with enough contrast"] },
    b9: { step: "s2", check: ["the page at 200% zoom", "free of sideways scrolling and of cut or overlapping content"] },
    b10: { step: "s2", check: ["the page with reduced motion", "still"] },
    b11: { step: "s2", check: ["`Loading` with reduced motion", "still"] },
  });
});

test("text from the site cannot mention people or break the markdown", () => {
  const failing = {
    suites: [{ specs: [{ title: "t", file: "x.spec.ts", tests: [{ projectName: "chromium", status: "unexpected", results: [{ status: "failed", steps: [{ title: "s1: Ask @octocat about #12 <b>now</b>", error: { message: "Error: expect(locator).toBeVisible() failed\n\nLocator: getByText('Hi @octocat *bold* [x](y)')" } }] }] }] }] }],
  };
  const md = summarize(failing, options).markdown;
  assert.ok(md.includes("failed at `s1: Ask @octocat about #12 <b>now</b>`: `Hi @octocat *bold* [x](y)` did not appear."));
  const outsideCode = md.replace(/`[^`]*`/g, "");
  assert.doesNotMatch(outsideCode, /@octocat|#12|<b>/);
});
