/**
 * Makes the JSON reports that tests/summary.test.ts reads, from real replays of two demo
 * paths (arjun-subscribe, nadia-buy-assam) with the GitHub Action's config:
 *   report-demo.json         the demo shop as it is, each path on its persona's engine:
 *                            both pass, the cart counter is a known bug
 *   report-demo-broken.json  a broken copy of the shop, on Chromium and WebKit: the cart
 *                            counter fixed (a bug fixed), the order confirmation reworded
 *                            (a failing step)
 * The reports are cut down to what the summary reads, with paths made relative.
 *
 *   node tests/fixtures/make-reports.ts [port]
 */
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serveDemo } from "../serve-demo.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const port = Number(process.argv[2] ?? 4174);
const work = mkdtempSync(join(tmpdir(), "wat-reports-"));

/** The broken copy of the shop: what a pull request could do to it. */
function breakShop(dir: string): void {
  cpSync(join(ROOT, "demo-site"), dir, { recursive: true });
  const shop = join(dir, "shop.js");
  writeFileSync(shop, readFileSync(shop, "utf8").replace(/\n\s*\/\/ Seeded bug for the demo: the header still says.*\n/, "\n    count();\n"));
  const cart = join(dir, "cart.html");
  writeFileSync(cart, readFileSync(cart, "utf8").replace("Thank you! Your order is on its way.", "Thanks, your order is on its way."));
}

/** The paths the summary tests are about: examples/tests has more, which would change the counts. */
const PATHS = ["arjun-subscribe", "nadia-buy-assam"];

/** Replays the two paths on a copy of the shop with the action's config, and returns the JSON report. */
async function replay(site: string, browsers: string): Promise<string> {
  const server = await serveDemo(port, { root: site });
  const output = mkdtempSync(join(work, "out-"));
  try {
    const cli = join(ROOT, "node_modules/@playwright/test/cli.js");
    const child = spawn(process.execPath, [cli, "test", "--config", join(ROOT, "action/playwright.config.ts"), ...PATHS], {
      cwd: ROOT,
      env: { ...process.env, BASE_URL: `http://127.0.0.1:${port}`, EMAIL: "ci@example.com", WAT_TESTS: "examples/tests", WAT_BROWSERS: browsers, WAT_OUTPUT: output },
      stdio: "inherit",
    });
    await new Promise((done) => child.on("close", done));
    return readFileSync(join(output, "report.json"), "utf8").replaceAll(`${ROOT}/`, "").replaceAll(output, "<output>");
  } finally {
    server.close();
  }
}

/** Keeps the fields the summary reads, and a few that say what the test was. */
function cut(json: string): unknown {
  const keep = (value: any, keys: string[]): any => Object.fromEntries(keys.filter((k) => value?.[k] !== undefined).map((k) => [k, value[k]]));
  const error = (e: any) => keep(e, ["message"]);
  const suite = (s: any): any => ({
    ...keep(s, ["title", "file"]),
    specs: (s.specs ?? []).map((spec: any) => ({
      ...keep(spec, ["title", "file", "line"]),
      tests: spec.tests.map((t: any) => ({
        ...keep(t, ["projectName", "status", "annotations"]),
        results: t.results.map((r: any) => ({
          ...keep(r, ["status", "annotations"]),
          errors: (r.errors ?? []).map(error),
          steps: (r.steps ?? []).map((step: any) => ({ title: step.title, ...(step.error ? { error: error(step.error) } : {}) })),
          attachments: (r.attachments ?? []).map((a: any) => keep(a, ["name", "path"])),
        })),
      })),
    })),
    ...(s.suites ? { suites: s.suites.map(suite) } : {}),
  });
  const report = JSON.parse(json);
  return { suites: report.suites.map(suite), errors: report.errors.map(error), stats: keep(report.stats, ["expected", "unexpected", "flaky", "skipped"]) };
}

try {
  const fixtures = join(import.meta.dirname);
  writeFileSync(join(fixtures, "report-demo.json"), JSON.stringify(cut(await replay(join(ROOT, "demo-site"), "")), null, 2) + "\n");
  const broken = join(work, "broken-shop");
  breakShop(broken);
  writeFileSync(join(fixtures, "report-demo-broken.json"), JSON.stringify(cut(await replay(broken, "chromium, webkit")), null, 2) + "\n");
  console.log(`wrote ${join("tests", "fixtures", "report-demo.json")} and report-demo-broken.json`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
