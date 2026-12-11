// The site map of the report (wat report) and the view of which findings have a test: on the
// fixed made-up run of tests/fixtures/run, and on a made-up map of 20 screens and 7 personas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readRun, writeReport } from "../plugins/web-agent-testers/scripts/report.ts";
import { buildMap, CARD_H, CARD_W, layoutMap, screenKey, type SiteMap } from "../plugins/web-agent-testers/scripts/sitemap.ts";

const FIXTURE = join(import.meta.dirname, "fixtures", "run");

/** The overview of a copy of the fixture run, changed by `change` first. */
function overview(change?: (dir: string) => void): string {
  const dir = join(mkdtempSync(join(tmpdir(), "wat-map-")), "run");
  cpSync(FIXTURE, dir, { recursive: true });
  change?.(dir);
  return readFileSync(writeReport(dir), "utf8");
}

const text = (s: string): string => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const section = (html: string, id: string): string => html.slice(html.indexOf(`<h2 id="${id}">`), html.indexOf("</section>", html.indexOf(`<h2 id="${id}">`)));

test("a screen is a page address without its query, index.html or last slash; a hash route is a screen", () => {
  assert.equal(screenKey("http://shop.test/checkout.html?step=2&utm_source=receipt"), "http://shop.test/checkout.html");
  assert.equal(screenKey("http://shop.test/index.html?utm_source=nav"), "http://shop.test/");
  assert.equal(screenKey("http://shop.test/teas/"), "http://shop.test/teas");
  assert.equal(screenKey("http://shop.test/#reviews"), "http://shop.test/");
  assert.equal(screenKey("http://todo.test/#/active"), "http://todo.test/#/active");
  assert.equal(screenKey("about:blank"), undefined);
  assert.equal(screenKey("not an address"), undefined);
});

test("the map of the fixture run: one card per screen, and each persona's route through them", () => {
  const map = buildMap(readRun(FIXTURE));
  const label = new Map(map.screens.map((s) => [s.key, s.label]));
  assert.deepEqual(
    map.screens.map((s) => s.label),
    ["/", "/teas/assam.html", "/cart.html", "/checkout.html", "/delivery.html", "/contact.html"],
  );
  assert.deepEqual(
    map.routes.map((r) => [r.persona, r.label, r.screens.map((k) => label.get(k)).join(" ")]),
    [
      ["nadia", "buy-assam", "/ /teas/assam.html /cart.html /checkout.html"],
      ["nadia", "find-contact", "/ /delivery.html /contact.html /"],
      ["tom", "quick-look", "/ /contact.html"],
      ["tom", "Not saved", "/ /teas/assam.html"],
      ["arjun", "fast-buy", "/ /cart.html /checkout.html /cart.html"],
    ],
  );
  assert.deepEqual(map.left, []);

  const html = section(overview(), "map");
  assert.deepEqual(
    [...html.matchAll(/data-screen="([^"]*)"/g)].map((m) => m[1]),
    map.screens.map((s) => s.label),
  );
  // every move of every route is drawn, once per persona, and nothing else
  const drawn = [...html.matchAll(/<g class="move" data-from="([^"]*)" data-to="([^"]*)">(.*?)<\/g>/g)].flatMap((m) =>
    [...(m[3] as string).matchAll(/data-persona="([^"]*)"/g)].map((p) => `${p[1]}: ${m[1]} > ${m[2]}`),
  );
  assert.deepEqual(drawn.sort(), [
    "arjun: / > /cart.html",
    "arjun: /cart.html > /checkout.html",
    "arjun: /checkout.html > /cart.html",
    "nadia: / > /delivery.html",
    "nadia: / > /teas/assam.html",
    "nadia: /cart.html > /checkout.html",
    "nadia: /contact.html > /",
    "nadia: /delivery.html > /contact.html",
    "nadia: /teas/assam.html > /cart.html",
    "tom: / > /contact.html",
    "tom: / > /teas/assam.html",
  ]);
  // a card shows a screenshot of its screen, taken on the first visit
  assert.match(html, /data-screen="\/"><title>[^<]*<\/title><rect class="screen-card"[^>]*><clipPath[^>]*><rect[^>]*><\/clipPath><image href="\.\.\/runs\/nadia\/001\.png"/);
  // the legend: each persona's colour and dash, also said in words
  const legend = /<ul class="legend"[^>]*>(.*?)<\/ul>/.exec(html)?.[1] ?? "";
  assert.deepEqual(
    [...legend.matchAll(/<li>.*?<a href="(\w+)\.html">\w+<\/a> <span class="muted">([^<]*)<\/span>/g)].map((m) => `${m[1]}: ${m[2]}`),
    ["nadia: Desktop Chrome, solid line", "tom: iPhone SE, dashes", "arjun: Galaxy S24, dots"],
  );
  const dashes = [...legend.matchAll(/<path class="line" d="[^"]*" stroke-width="[^"]*"(?: stroke-dasharray="([^"]*)")?/g)].map((m) => m[1] ?? "none");
  assert.equal(new Set(dashes).size, 3, `three different dashes: ${dashes.join(", ")}`);
  // and the routes in words, for those who do not see the map
  assert.match(text(html), /<td><code>find-contact<\/code><\/td><td>\/ → \/delivery\.html → \/contact\.html → \/<\/td>/);
  assert.match(text(html), /<td>Not saved<\/td><td>\/ → \/teas\/assam\.html<\/td>/);
});

test("with no run log there is no map, and the page says why; a persona with no log is left off", () => {
  const page = overview((dir) => {
    for (const p of ["nadia", "tom", "arjun"]) rmSync(join(dir, "runs", p, "log.jsonl"));
  });
  const none = section(page, "map");
  assert.doesNotMatch(none, /class="sitemap"/);
  assert.match(none, /No site map: it is drawn from the run log/);
  assert.doesNotMatch(page, /<div class="stat"><dt>screens<\/dt>/);

  const some = section(overview((dir) => rmSync(join(dir, "runs", "tom", "log.jsonl"))), "map");
  assert.match(some, /class="sitemap"/);
  assert.doesNotMatch(some, /data-persona="tom"/);
  assert.match(some, /Not on the map: tom \(no run log\)\./);
});

/** A made-up shop of 20 screens and the routes of `personas` personas through it, the same each time. */
function madeUpMap(personas: number): SiteMap {
  const pages = ["/", "/teas", "/teas/black", "/teas/green", "/teas/herbal", "/teas/assam", "/teas/darjeeling", "/teas/sencha", "/teas/matcha", "/teas/chamomile", "/teas/rooibos", "/cart", "/checkout", "/checkout/delivery", "/checkout/pay", "/about", "/contact", "/faq", "/delivery", "/account"];
  const links: Record<string, string[]> = {
    "/": ["/teas", "/about", "/contact", "/faq", "/account", "/cart", "/teas/black", "/teas/green"],
    "/teas": ["/teas/black", "/teas/green", "/teas/herbal"],
    "/teas/black": ["/teas/assam", "/teas/darjeeling", "/"],
    "/teas/green": ["/teas/sencha", "/teas/matcha", "/"],
    "/teas/herbal": ["/teas/chamomile", "/teas/rooibos"],
    "/cart": ["/checkout", "/"],
    "/checkout": ["/checkout/delivery", "/cart"],
    "/checkout/delivery": ["/checkout/pay"],
    "/checkout/pay": ["/"],
    "/about": ["/contact", "/"],
    "/contact": ["/"],
    "/faq": ["/delivery", "/contact"],
    "/delivery": ["/faq", "/"],
    "/account": ["/"],
  };
  for (const tea of pages.slice(5, 11)) links[tea] = ["/cart", "/teas"];
  let seed = 9;
  const next = (n: number): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % n;
  };
  const ids = ["nadia", "paul", "tom", "amelie", "lena", "arjun", "kofi"].slice(0, personas);
  const routes = ids.flatMap((persona, p) =>
    [0, 1].map((path) => {
      const screens = ["/"];
      // the first route goes through every page, so that all 20 screens are on the map
      const walk = p === 0 && path === 0 ? pages.slice(1) : [];
      for (let step = 0; step < 8; step++) {
        const here = screens[screens.length - 1] as string;
        const options = links[here] ?? ["/"];
        screens.push(walk[step * 3] ?? (options[next(options.length)] as string));
      }
      return { persona, label: `path-${path + 1}`, saved: true, screens: screens.filter((s, i) => s !== screens[i - 1]).map((s) => `http://shop.test${s}`) };
    }),
  );
  const seen = [...new Set(routes.flatMap((r) => r.screens))];
  return {
    screens: seen.map((key) => ({ key, label: key.slice("http://shop.test".length), personas: ids.filter((id) => routes.some((r) => r.persona === id && r.screens.includes(key))) })),
    routes,
    personas: ids.map((id, slot) => ({ id, slot })),
    left: [],
  };
}

test("20 screens and 7 personas: no card on another, no line through a card, each line from card to card", () => {
  const map = madeUpMap(7);
  assert.ok(map.screens.length >= 12, `${map.screens.length} screens`);
  const layout = layoutMap(map);
  const cards = new Map(layout.cards.map((c) => [c.key, c]));
  for (const a of layout.cards) {
    for (const b of layout.cards) {
      if (a !== b) assert.ok(a.x + CARD_W <= b.x || b.x + CARD_W <= a.x || a.y + CARD_H <= b.y || b.y + CARD_H <= a.y, `${a.key} and ${b.key} overlap`);
    }
  }
  const moves = new Set(map.routes.flatMap((r) => r.screens.slice(1).map((to, i) => `${r.persona} ${r.screens[i]} ${to}`)));
  assert.equal(layout.lines.length, moves.size, "one line per move and persona");
  for (const line of layout.lines) {
    assert.ok(moves.has(`${line.persona} ${line.from} ${line.to}`));
    const pairs = line.points.slice(1).map((p, i) => [line.points[i] as [number, number], p] as const);
    for (const [a, b] of pairs) {
      assert.ok(a[0] === b[0] || a[1] === b[1], "lines go across or up and down");
      for (const c of layout.cards) {
        const inside = Math.min(a[0], b[0]) < c.x + CARD_W - 0.5 && Math.max(a[0], b[0]) > c.x + 0.5 && Math.min(a[1], b[1]) < c.y + CARD_H - 0.5 && Math.max(a[1], b[1]) > c.y + 0.5;
        assert.ok(!inside, `${line.persona}'s line ${line.from} > ${line.to} crosses the card of ${c.key}`);
      }
    }
    // it starts on a side of the first card and ends on a side of the second
    const from = cards.get(line.from);
    const to = cards.get(line.to);
    const start = line.points[0] as [number, number];
    const end = line.points[line.points.length - 1] as [number, number];
    assert.ok(from && (start[0] === from.x || start[0] === from.x + CARD_W) && start[1] > from.y && start[1] < from.y + CARD_H);
    assert.ok(to && (end[0] === to.x || end[0] === to.x + CARD_W) && end[1] > to.y && end[1] < to.y + CARD_H);
  }
  assert.ok(layout.width < 2600 && layout.height < 2200, `${layout.width} x ${layout.height}`);
  // the same map, the same picture
  assert.deepEqual(layoutMap(madeUpMap(7)), layout);
});

test("lines of different personas on one move never meet", () => {
  for (const personas of [3, 5, 7]) {
    const layout = layoutMap(madeUpMap(personas));
    const byMove = new Map<string, typeof layout.lines>();
    for (const l of layout.lines) byMove.set(`${l.from} ${l.to}`, [...(byMove.get(`${l.from} ${l.to}`) ?? []), l]);
    for (const lines of byMove.values()) {
      for (const a of lines) {
        for (const b of lines) {
          if (a === b) continue;
          const shared = a.points.filter((p) => b.points.some((q) => Math.abs(p[0] - q[0]) < 1 && Math.abs(p[1] - q[1]) < 1));
          assert.deepEqual(shared, [], `${a.persona} and ${b.persona} on ${a.from} > ${a.to}`);
        }
      }
    }
  }
});

test("which findings have a test: a bug recorded on a saved path has one, a finding only in a report has none yet", () => {
  const html = overview();
  assert.match(html, /<div class="stat"><dt>findings with a test<\/dt><dd>2<\/dd><\/div>/);
  const view = text(section(html, "coverage"));
  assert.match(view, /2 of 4 findings have a test\./);
  const rows = [...view.matchAll(/<tr><td>(\d)<\/td><td><a href="#finding-\d">([^<]*)<\/a><\/td><td>.*?<\/td><td>(.*?)<\/td><\/tr>/g)].map((m) => ({
    n: m[1],
    status: /badge \w+">([^<]*)/.exec(m[3] as string)?.[1],
    tests: [...(m[3] as string).matchAll(/<code>(tests\/[^<]*)<\/code><\/a> <span class="muted">\(([^)]*)\)/g)].map((t) => `${t[1]} ${t[2]}`),
  }));
  assert.deepEqual(rows, [
    { n: "1", status: "Has a test", tests: ["tests/arjun-fast-buy.spec.ts s2-visible-1", "tests/nadia-buy-assam.spec.ts s4-visible-2"] },
    { n: "2", status: "Has a test", tests: ["tests/nadia-find-contact.spec.ts s3-visible-1"] },
    { n: "3", status: "No test yet", tests: [] },
    { n: "4", status: "No test yet", tests: [] },
  ]);
  // a bug of a trace that no finding describes is listed too: tom's test file is missing
  assert.match(view, /Known bugs that no finding names<\/h3>\n<ul class="list"><li>"Call us" is visible, in tom's path <code>quick-look<\/code>, step 3: <span class="badge warn">No test file<\/span>run <code>wat compile traces\/tom-quick-look\.trace\.json<\/code>/);
  // each finding says it too, on the overview and on the persona's page
  assert.deepEqual(
    [...section(html, "findings").matchAll(/class="meta status"><span class="badge \w+">([^<]*)/g)].map((m) => m[1]),
    ["Has a test", "Has a test", "No test yet", "No test yet"],
  );
  // a test that does not report the bug does not count
  const without = text(
    section(
      overview((dir) => {
        const file = join(dir, "tests", "nadia-find-contact.spec.ts");
        cpSync(join(dir, "tests", "arjun-fast-buy.spec.ts"), file);
      }),
      "coverage",
    ),
  );
  assert.match(without, /1 of 4 findings has a test\./);
  assert.match(without, /<td>2<\/td>.*?Bug recorded, no test file.*?run <code>wat compile traces\/nadia-find-contact\.trace\.json<\/code>/);
});
