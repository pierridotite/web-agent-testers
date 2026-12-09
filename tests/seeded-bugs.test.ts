// The seeded bugs of the demo shop (bench/bugs.json): each one is there with its flag and not
// without, in the setting the catalogue gives (phone, dark mode...). With no flag the shop is
// the same as before: same elements, same order, same texts, as nadia and tom see them.
// One Chromium for the bug checks; wat (Chromium and WebKit) for the element lists.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { chromium, devices, type Browser, type Page } from "@playwright/test";
import { serveDemo } from "./serve-demo.ts";

const ROOT = join(import.meta.dirname, "..");
const WAT = join(ROOT, "plugins/web-agent-testers/scripts/wat.ts");
const OUT = mkdtempSync(join(tmpdir(), "wat-bugs-"));

interface Bug {
  id: string;
  kind: string;
  when: string;
  pages: string[];
  personas?: string[];
  planted?: boolean;
  cause?: string;
  sees: string;
  found: { report: string; words: string[][] };
}
const catalogue = JSON.parse(readFileSync(join(ROOT, "bench/bugs.json"), "utf8")) as { bugs: Bug[]; baseline: Bug[] };

interface Setting {
  device?: string;
  dark?: boolean;
  reduce?: boolean;
}
// Where each bug must show (on), and where it must not even with its flag (off)
const SETTINGS: Record<string, { on: Setting; off?: Setting }> = {
  "any device": { on: {} },
  keyboard: { on: {} },
  phone: { on: { device: "Galaxy S24" }, off: { device: "Desktop Chrome" } },
  "dark mode": { on: { dark: true }, off: { dark: false } },
  "reduced motion": { on: { reduce: true } },
};
const KINDS = ["functional", "validation", "navigation", "error handling", "accessibility", "layout", "content"];
const THANKS = "Thank you! Your order is on its way.";

let server: Server;
let base: string;
let browser: Browser;

before(async () => {
  server = await serveDemo(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  browser = await chromium.launch();
});

after(async () => {
  try {
    await wat("nadia", "stop").catch(() => "");
    await wat("tom", "stop").catch(() => "");
    await browser?.close();
  } finally {
    server.close();
  }
});

const add = (page: Page, tea: string) => page.getByRole("button", { name: `Add ${tea} to cart`, exact: true }).click();
const message = (page: Page) => page.locator("#added").textContent();
const toCart = (page: Page) => page.goto(`${base}/cart.html`);

async function placeOrder(page: Page): Promise<void> {
  await add(page, "Sencha");
  await toCart(page);
  await page.locator("#email").fill("bench@example.com");
  await page.getByRole("button", { name: "Place order", exact: true }).click();
}

/** WCAG contrast ratio of the first tea note against its card. */
function noteContrast(page: Page): Promise<number> {
  return page.evaluate(() => {
    const rgb = (css: string) => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const channel = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    const luminance = ([r = 0, g = 0, b = 0]: number[]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    const note = document.querySelector(".note") as HTMLElement;
    const text = luminance(rgb(getComputedStyle(note).color));
    const card = luminance(rgb(getComputedStyle(note.closest(".tea") as HTMLElement).backgroundColor));
    return (Math.max(text, card) + 0.05) / (Math.min(text, card) + 0.05);
  });
}

// For each bug: what a person does, from the home page, and whether the bug shows. The same steps
// run with the flag (it must show) and without (it must not).
const SHOWS: Record<string, (page: Page) => Promise<boolean>> = {
  "wrong-size": async (page) => {
    await page.locator("#size-assam").selectOption("100 g");
    await add(page, "Assam");
    return (await message(page)) === "Assam (50 g) is in your cart.";
  },
  "double-add": async (page) => {
    await add(page, "Sencha");
    await toCart(page);
    return (await page.locator("#items li").count()) === 2;
  },
  "rooibos-adds-assam": async (page) => {
    await add(page, "Rooibos");
    return (await message(page)) === "Assam (50 g) is in your cart.";
  },
  "add-needs-mouse": async (page) => {
    const button = page.getByRole("button", { name: "Add Sencha to cart", exact: true });
    await button.focus();
    await page.keyboard.press("Enter");
    const byKeyboard = await message(page);
    await button.click();
    return byKeyboard === "" && (await message(page)) === "Sencha (50 g) is in your cart.";
  },
  "tab-order-wrong": async (page) => {
    await page.keyboard.press("Tab");
    return page.evaluate(() => document.activeElement?.id === "subscribe");
  },
  "subscribe-error-hidden": async (page) => {
    const request = page.waitForRequest("**/api/subscribe", { timeout: 1000 }).catch(() => undefined);
    await page.getByPlaceholder("you@example.com").fill("bench@example.com");
    await page.getByRole("button", { name: "Subscribe", exact: true }).click();
    const response = await (await request)?.response();
    return response?.status() === 404 && (await page.locator("#subscribe").textContent()) === "Subscribed";
  },
  "rooibos-size-unlabelled": async (page) => (await page.getByRole("combobox", { name: "Bag size", exact: true }).count()) === 2,
  "small-subscribe-button": async (page) => ((await page.locator("#subscribe").boundingBox())?.height ?? Infinity) < 24,
  "button-text-cut": (page) => page.locator(".tea button").evaluateAll((buttons) => buttons.some((b) => b.scrollWidth > b.clientWidth)),
  "no-focus-ring": async (page) => {
    await page.keyboard.press("Tab");
    return page.evaluate(() => document.activeElement !== document.body && getComputedStyle(document.activeElement as Element).outlineStyle === "none");
  },
  "dark-low-contrast": async (page) => (await noteContrast(page)) < 4.5,
  "motion-ignores-reduce": (page) => page.locator("main > h1 + p").evaluate((p) => p.getAnimations().length > 0),
  // Not innerWidth: on an Android phone Chromium widens the layout viewport to the content
  "phone-sideways-scroll": (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
  "phone-buttons-below-fold": (page) =>
    page.getByRole("button", { name: "Add Sencha to cart", exact: true }).evaluate((button) => button.getBoundingClientRect().top >= innerHeight),
  "phone-no-cart-link": async (page) => !(await page.getByTestId("cart-link").isVisible()),
  "phone-footer-covers": async (page) => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    return page.locator("#subscribe").evaluate((button) => {
      const r = button.getBoundingClientRect();
      return !button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
  },
  "title-wrong": async (page) => {
    await toCart(page);
    return (await page.title()) === "Pebble Tea - loose leaf tea";
  },
  "receipt-email-placeholder": async (page) => {
    await add(page, "Sencha");
    await toCart(page);
    return page.locator("#email").evaluate((input: HTMLInputElement) => input.labels?.length === 0 && input.placeholder === "Email for the receipt");
  },
  "cart-page-error": async (page) => {
    await add(page, "Sencha");
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await toCart(page);
    return errors.length > 0 && (await page.getByText("Your cart is empty.", { exact: true }).isVisible());
  },
  "cart-total-wrong": async (page) => {
    await add(page, "Sencha");
    await add(page, "Assam");
    await toCart(page);
    return (await page.getByText("Total: 87 EUR", { exact: true }).count()) === 1;
  },
  "order-empty-cart": async (page) => {
    await toCart(page);
    return page.getByRole("button", { name: "Place order", exact: true }).isVisible();
  },
  "order-fails-silently": async (page) => {
    await placeOrder(page);
    return !(await page.getByText(THANKS, { exact: true }).isVisible()) && (await page.getByRole("button", { name: "Place order", exact: true }).isVisible());
  },
  "order-redirects-home": async (page) => {
    await placeOrder(page);
    await Promise.race([page.waitForURL("**/index.html").catch(() => {}), page.getByText(THANKS, { exact: true }).waitFor().catch(() => {})]);
    return new URL(page.url()).pathname === "/index.html";
  },
  "count-not-reset": async (page) => {
    await placeOrder(page);
    await page.getByText(THANKS, { exact: true }).waitFor();
    return (await page.getByTestId("cart-link").textContent()) === "Cart (1)";
  },
};

/** Opens the home page in a fresh browser context, with the bug's flag or not, and runs its check. */
async function shows(id: string, flag: boolean, setting: Setting): Promise<boolean> {
  const { defaultBrowserType: _, ...device } = devices[setting.device ?? "Desktop Chrome"] as (typeof devices)[string];
  const context = await browser.newContext({ ...device, colorScheme: setting.dark ? "dark" : "light", reducedMotion: setting.reduce ? "reduce" : "no-preference" });
  try {
    const page = await context.newPage();
    await page.goto(`${base}/${flag ? `?bug=${id}` : ""}`);
    return await (SHOWS[id] as (page: Page) => Promise<boolean>)(page);
  } finally {
    await context.close();
  }
}

test("the catalogue lists 20 bugs or more, each with what a tester needs to find it", () => {
  const personas = new Set((JSON.parse(readFileSync(join(ROOT, "plugins/web-agent-testers/personas.json"), "utf8")) as { id: string }[]).map((p) => p.id));
  assert.ok(catalogue.bugs.length >= 20, `${catalogue.bugs.length} bugs`);
  const ids = new Set<string>();
  for (const bug of [...catalogue.bugs, ...catalogue.baseline]) {
    assert.match(bug.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(bug.id), `${bug.id} is listed twice`);
    ids.add(bug.id);
    assert.ok(KINDS.includes(bug.kind), `${bug.id}: kind "${bug.kind}" is not one of ${KINDS.join(", ")}`);
    assert.ok(bug.when in SETTINGS, `${bug.id}: when "${bug.when}" is not one of ${Object.keys(SETTINGS).join(", ")}`);
    assert.ok(bug.pages.length > 0 && bug.pages.every((p) => p.startsWith("/")), `${bug.id}: pages`);
    assert.ok(bug.sees && bug.found.report, `${bug.id}: sees and found.report`);
    assert.ok(bug.found.words.length > 0, `${bug.id}: found.words`);
    for (const group of bug.found.words) assert.ok(group.length > 0 && group.every((w) => w.length > 0 && w === w.toLowerCase()), `${bug.id}: words are lower case, groups not empty`);
  }
  for (const bug of catalogue.bugs) {
    assert.ok(bug.cause, `${bug.id}: cause`);
    assert.ok(bug.personas?.length && bug.personas.every((p) => personas.has(p)), `${bug.id}: personas from personas.json`);
  }
  for (const when of ["phone", "dark mode", "keyboard", "reduced motion"]) assert.ok(catalogue.bugs.some((b) => b.when === when), `no bug seen only with ${when}`);
});

test("shop.js knows exactly the bugs of the catalogue", () => {
  const source = readFileSync(join(ROOT, "demo-site/shop.js"), "utf8");
  const list = /const seeded = \[([^\]]*)\]/.exec(source)?.[1] ?? "";
  const known = [...list.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(known.sort(), catalogue.bugs.map((b) => b.id).sort());
});

for (const bug of catalogue.bugs) {
  test(`${bug.id}: there with ?bug=${bug.id} (${bug.when}), not without`, async () => {
    assert.ok(SHOWS[bug.id], `write the check of ${bug.id} in SHOWS`);
    const { on, off } = SETTINGS[bug.when] as { on: Setting; off?: Setting };
    assert.equal(await shows(bug.id, true, on), true, "with the flag");
    assert.equal(await shows(bug.id, false, on), false, "without the flag");
    if (off) assert.equal(await shows(bug.id, true, off), false, `with the flag, but not in ${bug.when}`);
  });
}

test("an unknown bug id is ignored with a console warning, the known ones still switch on", async () => {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const warnings: string[] = [];
    page.on("console", (m) => void (m.type() === "warning" && warnings.push(m.text())));
    await page.goto(`${base}/?bug=no-such-bug,title-wrong`);
    assert.equal(await page.evaluate(() => document.documentElement.className), "bug-title-wrong");
    assert.ok(warnings.some((w) => w.includes('"no-such-bug"')), warnings.join("\n"));
  } finally {
    await context.close();
  }
});

test("a flag is kept for the visit, and ?bug= with no id switches it off", async () => {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(`${base}/`);
    assert.equal(await page.evaluate(() => document.documentElement.className), "", "no flag, no bug");
    await page.goto(`${base}/?bug=title-wrong`);
    await page.getByTestId("cart-link").click();
    // The click does not wait for the cart page: its script sets the title before "load"
    await page.waitForURL(/\/cart\.html$/);
    assert.equal(await page.title(), "Pebble Tea - loose leaf tea", "kept on the next page");
    await page.goto(`${base}/cart.html?bug=`);
    assert.equal(await page.title(), "Your cart - Pebble Tea");
    await page.reload();
    assert.equal(await page.title(), "Your cart - Pebble Tea", "still off");
  } finally {
    await context.close();
  }
});

async function wat(as: string, ...args: string[]): Promise<string> {
  const { stdout } = await promisify(execFile)(process.execPath, [WAT, ...args, "--as", as], { env: { ...process.env, WAT_OUT: OUT }, timeout: 120000 });
  return stdout;
}

const elements = (screen: string) => screen.split("\n").filter((line) => line.startsWith("["));

// What wat listed on the shop before the seeded bugs were added (empty cart, home page, after
// "Add Sencha to cart", cart with that tea). tom's iPhone SE shows less of the home page.
const HOME = [
  '[1] link "Pebble Tea"',
  '[2] link "Cart (0)"',
  '[3] text "Loose leaf tea, sent in two days"',
  '[4] text "Three teas, picked each season. Free delivery from two bags."',
  '[5] text "Sencha"',
  '[6] text "Green, fresh, grassy. 8 EUR"',
  '[7] text "Bag size"',
  '[8] combobox "Bag size" value "50 g" options: 50 g | 100 g',
  '[9] button "Add Sencha to cart"',
  '[10] text "Assam"',
  '[11] text "Black, malty, strong. 7 EUR"',
  '[12] text "Bag size"',
  '[13] combobox "Bag size" value "50 g" options: 50 g | 100 g',
  '[14] button "Add Assam to cart"',
  '[15] text "Rooibos"',
  '[16] text "Red, sweet, no caffeine. 6 EUR"',
  '[17] text "Bag size"',
  '[18] combobox "Bag size" value "50 g" options: 50 g | 100 g',
  '[19] button "Add Rooibos to cart"',
  '[20] text "News, once a season"',
  '[21] textbox "you@example.com" (no label: only a placeholder)',
  '[22] button "Subscribe"',
];
const ADDED = [
  ...HOME.slice(0, 8),
  '[9] button "Add Sencha to cart" (focused)',
  ...HOME.slice(9, 19),
  '[20] text "Sencha (50 g) is in your cart."',
  '[21] text "News, once a season"',
  '[22] textbox "you@example.com" (no label: only a placeholder)',
  '[23] button "Subscribe"',
];
const EMPTY_CART = ['[1] link "Pebble Tea"', '[2] link "Cart (0)"', '[3] text "Your cart"', '[4] text "Your cart is empty."'];
const CART = [
  '[1] link "Pebble Tea"',
  '[2] link "Cart (1)"',
  '[3] text "Your cart"',
  '[4] text "Sencha, 50 g"',
  '[5] text "Email for the receipt"',
  '[6] textbox "Email for the receipt"',
  '[7] button "Place order"',
];

test("with no flag, nadia and tom see the same elements as before the seeded bugs", async () => {
  // The sign-in link came after the seeded bugs, last in the footer: on nadia's screen below the rest
  const expected = { nadia: [EMPTY_CART, [...HOME, '[23] link "Sign in"'], ADDED, CART], tom: [EMPTY_CART, HOME.slice(0, 10), ADDED.slice(0, 10), CART] };
  for (const as of ["nadia", "tom"] as const) {
    const screens = [await wat(as, "start", `${base}/cart.html`), await wat(as, "goto", "/"), await wat(as, "click", "9"), await wat(as, "goto", "/cart.html")];
    // tom's iPhone SE screen ends at the "Assam" heading: with other fonts, as on the CI machine,
    // it falls just below the screen, so that one line may be missing
    const edge = (list: string[]) => (as === "tom" ? list.filter((line) => line !== '[10] text "Assam"') : list);
    assert.deepEqual(screens.map(elements).map(edge), expected[as].map(edge), `${as}'s screens`);
  }
});
