// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: amelie-dessiner-deux-formes
// Trace hash: sha256:5e2029e93fee25aaf2d49e928ede31e9d7247048e90e56fd06e8bf30e4894897
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type Locator } from "@playwright/test";

test.use({
  ...devices["Pixel 7"],
  locale: "fr-FR",
  colorScheme: "dark",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8110",
});

/** A bug written as a test: reported while it is there, without stopping the path; reported again once fixed. */
async function knownBug(id: string, check: () => Promise<void>): Promise<void> {
  try {
    await check();
  } catch {
    test.info().annotations.push({ type: "known bug", description: `${id} is still there` });
    return;
  }
  test.info().annotations.push({ type: "bug fixed", description: `${id} now holds: record it as held in the trace` });
}

/** The problems an accessibility measure finds on an element now: none when its check holds. */
async function problems(element: Locator, measure: (el: Element) => Measure): Promise<string[]> {
  // Said as a problem rather than waited for, so that expect.poll measures again until the element is there
  if ((await element.count()) === 0) return ["the element is not on the page"];
  return (await element.evaluate(measure)).problems;
}

test("amelie: Understand the main offer and compare the options before deciding.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/?offline=1&stealth=1");
  });
  await test.step("s2", async () => {
    await page.goto("/?offline=1&stealth=1&lang=fr");
  });
  await test.step("s3", async () => {
    await page.getByRole("button", { name: "Formes", exact: true }).click();
  });
  await test.step("s4", async () => {
    await page.getByRole("button", { name: "Rectangle", exact: true }).nth(0).click();
  });
  await test.step("s5", async () => {
    await page.keyboard.press("D");
  });
  await test.step("s6", async () => {
    await page.getByText("D", { exact: true }).fill("Début de garde");
  });
  await test.step("s7", async () => {
    await page.keyboard.press("ControlOrMeta+Enter");
  });
  await test.step("s8: Créer une deuxième forme reliée par une flèche", async () => {
    await page.keyboard.press("Alt+Shift+ArrowDown");
  });
  await test.step("s9", async () => {
    await page.keyboard.press("P");
  });
  await test.step("s10", async () => {
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(page.getByText("Début de garde", { exact: true })).toBeVisible(); // s10-visible-1
  });
  await test.step("s11", async () => {
    await page.keyboard.press("P");
  });
  await test.step("s12", async () => {
    await page.getByText("P", { exact: true }).nth(1).fill("Pause");
  });
  await test.step("s13", async () => {
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(page.getByText("Pause", { exact: true })).toBeVisible(); // s13-visible-1
    // Known bug s13-targetSize-2: this check was false when the path was recorded.
    await knownBug("s13-targetSize-2", async () => {
      await expect.poll(() => problems(page.getByRole("button", { name: "Modifications non enregistrées. Cliquez ici pour enregistrer.", exact: true }), targetSize), { timeout: 2000 }).toEqual([]);
    });
  });
});

// The measures of the accessibility checks above, run in the page. They are copied from
// web-agent-testers (scripts/a11y.ts), so that this test needs nothing but Playwright.

/** What a measure found: the values in words, and the problems (none when the check holds). */
interface Measure {
  /** What was measured, in words: sizes, colours, ratios. */
  measured: string;
  /** Why the check does not hold, one sentence each; empty when it holds. */
  problems: string[];
  /** Where the measured elements are, in CSS px in their document's viewport, to ring them on a screenshot. */
  boxes: { x: number; y: number; w: number; h: number }[];
  /** Why the measure cannot decide, such as a text on a photo: then a check is neither true nor false. */
  unmeasured?: string;
}

/**
 * The size of a target (WCAG 2.5.8): at least 24 by 24 CSS px, as drawn. A link inside a
 * sentence is left out, as the rule does. The rule's spacing exception (a smaller target with
 * nothing else within 24 px) is not applied: a small target is hard to hit wherever it is.
 */
function targetSize(el: Element): Measure {
  const r = el.getBoundingClientRect();
  const px = (n: number): string => String(Math.round(n * 10) / 10);
  const size = `${px(r.width)} x ${px(r.height)} px`;
  const boxes = [{ x: r.left, y: r.top, w: r.width, h: r.height }];
  const text = (e: Element): string => ((e as HTMLElement).innerText ?? e.textContent ?? "").replace(/\s+/g, " ").trim();
  const block = el.closest("p,li,dd,td,blockquote,figcaption");
  const inline = (el.ownerDocument.defaultView as Window).getComputedStyle(el).display === "inline";
  if (el.tagName === "A" && inline && block && text(block).length > text(el).length + 10) {
    return { measured: `${size}, a link inside a sentence: the 24 px rule leaves it out`, problems: [], boxes };
  }
  const short = [r.width < 24 ? "wide" : "", r.height < 24 ? "high" : ""].filter(Boolean).join(" and ");
  return { measured: `${size} (a target needs 24 x 24 px)`, problems: short ? [`the target is ${size}: under 24 px ${short}`] : [], boxes };
}
