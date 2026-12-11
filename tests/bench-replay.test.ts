// The replay side of the benchmark: bench/replay.ts replays the compiled example paths against
// the demo shop with seeded bugs on (served by tests/serve-demo.ts --bug) and tells which bugs
// they catch. End to end on two bugs (real browsers), and its rule on small made-up outcomes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { catches, outcomes, reason, type Outcome } from "../bench/replay.ts";
import { serveDemo } from "./serve-demo.ts";

const ROOT = join(import.meta.dirname, "..");
const REPLAY = join(ROOT, "bench/replay.ts");

test("bench:replay tells a seeded bug the examples catch from one they miss", async () => {
  // wrong-size: nadia's path checks the size in the message. title-wrong: no path checks the cart page's title.
  const dir = mkdtempSync(join(tmpdir(), "bench-"));
  const json = join(dir, "replay.json");
  const { stdout } = await promisify(execFile)(process.execPath, [REPLAY, "--json", json, "wrong-size", "title-wrong"], { timeout: 240000 });
  const results = JSON.parse(readFileSync(json, "utf8"));
  rmSync(dir, { recursive: true });
  // Every example path, each passing with no flag: the score means nothing otherwise
  const examples = readdirSync(join(ROOT, "examples/tests")).filter((f) => f.endsWith(".spec.ts")).map((f) => f.replace(/\.spec\.ts$/, "")).sort();
  assert.deepEqual(results.baseline.map((o: Outcome) => o.test), examples);
  assert.ok(results.baseline.every((o: Outcome) => o.status === "passed"));
  const [wrongSize, titleWrong] = results.bugs;
  assert.equal(wrongSize.id, "wrong-size");
  assert.equal(wrongSize.caught, true);
  assert.ok(
    wrongSize.by.some((c: { test: string; step: string; how: string }) => c.test === "nadia-buy-assam" && c.step === "s3: Adds the Assam to her cart" && c.how.startsWith("failed: ")),
    JSON.stringify(wrongSize.by),
  );
  assert.equal(titleWrong.id, "title-wrong");
  assert.equal(titleWrong.caught, false, `no example path checks the title of the cart page, yet: ${JSON.stringify(titleWrong.by)}`);
  assert.match(stdout, /^\| `wrong-size` \| functional \| any device \| yes \| .*nadia-buy-assam, s3: Adds the Assam to her cart \(failed: /m);
  assert.match(stdout, /^\| `title-wrong` \| content \| any device \| no \| {2}\|$/m);
  assert.match(stdout, /^Caught 1 of 2 seeded bugs \(any device 1 of 2\), in \d+ s\.$/m);
});

test("bench:replay refuses a bug id the catalogue does not have", async () => {
  await assert.rejects(promisify(execFile)(process.execPath, [REPLAY, "no-such-bug"]), /Unknown seeded bug: no-such-bug\. The ids are in bench\/bugs\.json/);
});

test("a bug is caught by a test that fails, or whose known bugs change", () => {
  const nadia: Outcome = { test: "nadia-buy-assam", status: "passed", annotations: ["known bug: s3-visible-2 is still there"] };
  const arjun: Outcome = { test: "arjun-subscribe", status: "passed", annotations: [] };
  assert.deepEqual(catches([arjun, nadia], [arjun, nadia]), []);
  assert.deepEqual(catches([arjun, nadia], [{ ...arjun, status: "failed", step: "s5", error: "locator.click: Timeout 10000ms exceeded." }, nadia]), [
    { test: "arjun-subscribe", step: "s5", how: "failed: locator.click: Timeout 10000ms exceeded." },
  ]);
  assert.deepEqual(catches([arjun, nadia], [arjun, { ...nadia, annotations: ["bug fixed: s3-visible-2 now holds: record it as held in the trace"] }]), [
    { test: "nadia-buy-assam", how: "passed, reporting bug fixed: s3-visible-2 now holds: record it as held in the trace" },
  ]);
});

test("a replay that fails once and passes on the second try is flaky, not a catch", () => {
  const run = (status: string) => ({ status, steps: status === "passed" ? [] : [{ title: "s2", error: {} }], error: status === "passed" ? undefined : { message: "Error: boom" }, annotations: [] });
  const report = {
    suites: [
      { specs: [{ file: "nadia-read-the-terms.spec.ts", tests: [{ annotations: [], results: [run("failed"), run("passed")] }] }] },
      { specs: [{ file: "tom-gift-card.spec.ts", tests: [{ annotations: [], results: [run("failed"), run("failed")] }] }] },
    ],
  };
  const seen = outcomes(report);
  assert.deepEqual(seen, [
    { test: "nadia-read-the-terms", status: "passed", flaky: true, annotations: [] },
    { test: "tom-gift-card", status: "failed", step: "s2", error: "boom", annotations: [] },
  ]);
  const before = seen.map((o) => ({ test: o.test, status: "passed", annotations: [] }));
  assert.deepEqual(catches(before, seen), [{ test: "tom-gift-card", step: "s2", how: "failed: boom" }]);
});

test("a failure is told in one line: what failed, on which element, and why when Playwright says", () => {
  // Shortened from the messages of real replays, colours included
  const dim = (line: string) => `\u001b[2m${line}\u001b[22m`;
  assert.equal(
    reason("Error: expect(locator).toBeVisible() failed\n\nLocator: getByText('Assam (100 g) is in your cart.', { exact: true })\nExpected: visible\nTimeout: 5000ms\nError: element(s) not found\n\nCall log:\n  - Expect \"toBeVisible\" getByText('Assam (100 g) is in your cart.', { exact: true }) with timeout 5000ms\n"),
    "expect(locator).toBeVisible() failed, getByText('Assam (100 g) is in your cart.', { exact: true }): element(s) not found",
  );
  assert.equal(
    reason("Error: expect(locator).toBeVisible() failed\n\nLocator: getByText('Rooibos, 100 g', { exact: true })\nExpected: visible\nError: strict mode violation: getByText('Rooibos, 100 g', { exact: true }) resolved to 2 elements:\n    1) <li>Rooibos, 100 g</li> aka getByText('Rooibos, 100 g').first()\n"),
    "expect(locator).toBeVisible() failed, getByText('Rooibos, 100 g', { exact: true }): strict mode violation, resolved to 2 elements",
  );
  assert.equal(
    reason(
      [
        "TimeoutError: locator.click: Timeout 10000ms exceeded.",
        "Call log:",
        dim("  - waiting for getByRole('button', { name: 'Subscribe', exact: true })"),
        dim("    - locator resolved to <button type=\"button\" id=\"subscribe\">Subscribe</button>"),
        dim("    2 × waiting for element to be visible, enabled and stable"),
        dim("      - done scrolling"),
        dim("      - <footer>Pebble Tea…</footer> intercepts pointer events"),
        dim("    - retrying click action"),
      ].join("\n"),
    ),
    "locator.click: Timeout 10000ms exceeded, getByRole('button', { name: 'Subscribe', exact: true }): <footer>Pebble Tea…</footer> intercepts pointer events",
  );
  assert.equal(
    reason("TimeoutError: locator.fill: Timeout 10000ms exceeded.\nCall log:\n  - waiting for getByRole('textbox', { name: 'Email for the receipt', exact: true })\n"),
    "locator.fill: Timeout 10000ms exceeded, getByRole('textbox', { name: 'Email for the receipt', exact: true })",
  );
  assert.equal(
    reason(["TimeoutError: locator.click: Timeout 10000ms exceeded.", "Call log:", dim("  - waiting for getByRole('link', { name: 'delivery terms', exact: true })"), dim("    - attempting click action"), dim("      - element is not stable"), dim("    - retrying click action")].join("\n")),
    "locator.click: Timeout 10000ms exceeded, getByRole('link', { name: 'delivery terms', exact: true }): element is not stable",
  );
  assert.equal(reason("Test timeout of 30000ms exceeded."), "Test timeout of 30000ms exceeded");
});

test("the demo server switches seeded bugs on in every page it serves, and only then", async () => {
  const plainShop = await serveDemo(0);
  const seeded = await serveDemo(0, { bugs: ["title-wrong", "wrong-size"] });
  try {
    const get = async (server: typeof seeded, path: string) => (await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`)).text();
    assert.equal(await get(plainShop, "/cart.html"), readFileSync(join(ROOT, "demo-site/cart.html"), "utf8"));
    assert.match(await get(seeded, "/cart.html"), /<meta name="seeded-bugs" content="title-wrong,wrong-size">\n<\/head>/);
    assert.match(await get(seeded, "/"), /<meta name="seeded-bugs" content="title-wrong,wrong-size">/);
    assert.equal(await get(seeded, "/shop.js"), readFileSync(join(ROOT, "demo-site/shop.js"), "utf8"));
  } finally {
    plainShop.close();
    seeded.close();
  }
  await assert.rejects(serveDemo(0, { bugs: ["no-such-bug"] }), /Unknown seeded bug: no-such-bug/);
});
