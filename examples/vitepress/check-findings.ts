/**
 * Checks by hand what the testers reported on the VitePress docs (docs/runs/vitepress.md), on the
 * device, engine and language of the persona who reported it. Prints what the run doc quotes and
 * writes its screenshots into docs/runs/vitepress/. No model: plain Playwright.
 *
 *   BASE_URL=http://127.0.0.1:8104 node examples/vitepress/check-findings.ts
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { devices, firefox, webkit, type Locator, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8104";
const SHOTS = join(import.meta.dirname, "../../docs/runs/vitepress");
mkdirSync(SHOTS, { recursive: true });

/** The text with every character outside printable ASCII written as <U+XXXX>, so that a zero-width space shows. */
function codes(text: string | null): string {
  return [...(text ?? "")].map((c) => (c >= " " && c <= "~" ? c : `<U+${(c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}>`)).join("");
}

/** What `wat expect visible "text"` runs: getByText(text, { exact: true }).isVisible(), and what each match is. */
async function textCheck(page: Page, text: string): Promise<void> {
  const matches: Locator = page.getByText(text, { exact: true });
  // Visible as Playwright means it: a box that is not empty, and no visibility: hidden
  const found = await matches.evaluateAll((els) =>
    els.map((e) => {
      const box = e.getBoundingClientRect();
      return `${e.tagName.toLowerCase()} ${box.width > 0 && box.height > 0 && getComputedStyle(e).visibility !== "hidden" ? "visible" : "hidden"}`;
    }),
  );
  const answer = await matches.isVisible().then(String, (e: Error) => `throws "${e.message.split("\n")[0]}"`);
  console.log(`getByText("${text}", { exact: true }): ${found.length} matches (${found.join(", ")}); isVisible() ${answer}`);
}

/**
 * The controls on the screen under 24 by 24 CSS px, and whether each passes WCAG 2.2 success
 * criterion 2.5.8 through its spacing exception: a 24 px circle centred on it meets no other
 * control and no circle of another undersized control. "margin" is how far it is from failing.
 */
async function smallTargets(page: Page): Promise<void> {
  const rows = await page.evaluate(() => {
    const controls = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=switch],[role=checkbox],[role=menuitem],[role=tab]';
    const targets: { el: Element; r: DOMRect; x: number; y: number; name: string }[] = [];
    for (const el of document.querySelectorAll(controls)) {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (r.width < 1 || r.height < 1 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      if (!top || !(top === el || el.contains(top))) continue; // covered, or off the screen
      targets.push({ el, r, x, y, name: (el.getAttribute("aria-label") || (el as HTMLElement).innerText || "").replace(/\s+/g, " ").trim() });
    }
    const small = (t: { r: DOMRect }): boolean => t.r.width < 24 || t.r.height < 24;
    const toBox = (x: number, y: number, r: DOMRect): number => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    return targets.filter(small).map((a) => {
      let margin = Infinity;
      let nearest = "";
      for (const b of targets) {
        if (b === a || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const toControl = toBox(a.x, a.y, b.r) - 12; // the circle has a 12 px radius
        const toCircle = small(b) ? Math.hypot(a.x - b.x, a.y - b.y) - 24 : Infinity;
        if (Math.min(toControl, toCircle) < margin) [margin, nearest] = [Math.min(toControl, toCircle), b.name];
      }
      return `"${a.name}" ${Math.round(a.r.width)}x${Math.round(a.r.height)}: ${margin >= 0 ? "passes" : "fails"} 2.5.8 by spacing (margin ${margin.toFixed(1)} px, nearest "${nearest}")`;
    });
  });
  console.log(rows.length ? rows.map((row) => `  ${row}`).join("\n") : "  none");
}

async function ines(): Promise<void> {
  const browser = await firefox.launch();
  const page = await browser.newPage({ ...devices["Desktop Firefox"], locale: "es-ES" });
  console.log(`\n# ines: Desktop Firefox, es-ES (firefox ${browser.version()})`);

  await page.goto(`${BASE}/es/guide/getting-started`);
  console.log(`${page.url()}\nsidebar, first link: ${codes(await page.locator(".VPSidebar").getByRole("link").first().textContent())}`);
  console.log(await page.locator(".VPDocAsideOutline").ariaSnapshot());
  console.log(`list item: ${await page.getByRole("listitem").filter({ hasText: "acessar" }).textContent()}`);
  await page.screenshot({ path: join(SHOTS, "ines-firefox-es-getting-started.png"), clip: { x: 0, y: 64, width: 1280, height: 576 } });
  console.log("undersized controls:");
  await smallTargets(page);

  await page.goto(`${BASE}/es/`);
  console.log(`${page.url()}\n${await page.locator(".VPHero .actions").ariaSnapshot()}`);
  await page.locator(".VPHero .main").screenshot({ path: join(SHOTS, "ines-firefox-es-home.png") });

  await page.goto(`${BASE}/es/guide/deploy`);
  console.log(`${page.url()}\nheading #github-pages: ${codes(await page.locator("#github-pages").textContent())}`);
  await textCheck(page, "GitHub Pages");
  await browser.close();
}

async function tom(): Promise<void> {
  const browser = await webkit.launch();
  const page = await browser.newPage({ ...devices["iPhone SE"], locale: "en-GB" });
  console.log(`\n# tom: iPhone SE, en-GB (webkit ${browser.version()})`);

  await page.goto(`${BASE}/guide/routing`);
  const menus = page.getByRole("button", { name: "Menu", exact: true });
  console.log(`${page.url()}\nbuttons named "Menu": ${await menus.count()}`);
  for (const menu of await menus.all()) {
    const box = await menu.boundingBox();
    console.log(`  ${await menu.evaluate((e) => `class="${e.className}" aria-label=${e.getAttribute("aria-label")} aria-controls=${e.getAttribute("aria-controls")}`)} at ${box?.x},${box?.y} ${box?.width}x${box?.height}`);
  }
  console.log(`${await page.locator(".VPNav").ariaSnapshot()}\n${await page.locator(".VPLocalNav").ariaSnapshot()}`);
  await page.screenshot({ path: join(SHOTS, "tom-iphone-se-two-menu-buttons.png"), clip: { x: 0, y: 0, width: 320, height: 112 } });

  await page.getByRole("button", { name: "On this page" }).click();
  await page.getByRole("link", { name: "Route Rewrites", exact: true }).click();
  // The jump ends with the heading focused and the "On this page" list closed, as tom's screen showed it
  await page.waitForFunction(() => document.activeElement?.id === "route-rewrites");
  await page.locator(".VPLocalNavOutlineDropdown .outline-link").first().waitFor({ state: "detached" });
  console.log(`${page.url()}\nheading #route-rewrites: ${codes(await page.locator("#route-rewrites").textContent())}`);
  await textCheck(page, "Route Rewrites");

  await page.goto(`${BASE}/`);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "English", exact: true }).waitFor();
  console.log(`${page.url()}, menu open, undersized controls:`);
  await smallTargets(page);
  await browser.close();
}

async function lena(): Promise<void> {
  const browser = await webkit.launch();
  const page = await browser.newPage({ ...devices["iPhone 15 Pro Max"], locale: "de-DE", reducedMotion: "reduce" });
  console.log(`\n# lena: iPhone 15 Pro Max, de-DE, reduced motion (webkit ${browser.version()})`);

  await page.goto(`${BASE}/`);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("link", { name: "日本語", exact: true }).waitFor();
  console.log(`${page.url()}, menu and languages open:\n${await page.locator(".VPNavScreenTranslations").ariaSnapshot()}`);
  console.log(`"Deutsch" on the page: ${await page.getByText("Deutsch").count()}`);
  await textCheck(page, "Español");
  console.log("undersized controls:");
  await smallTargets(page);
  await page.screenshot({ path: join(SHOTS, "lena-iphone-15-language-menu.png"), clip: { x: 0, y: 0, width: 430, height: 640 }, scale: "css" });
  await browser.close();
}

// One browser at a time
await ines();
await tom();
await lena();
