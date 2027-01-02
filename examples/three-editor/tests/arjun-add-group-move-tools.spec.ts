// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-add-group-move-tools
// Trace hash: sha256:a43c0e32380498a44b690a846a63d235a4c7c386d9b9e65034680f62341665f0
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type Locator } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8111",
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

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/editor/");
    // Known bug s1-accessibleName-1: this check was false when the path was recorded.
    await knownBug("s1-accessibleName-1", async () => {
      await expect.poll(() => problems(page.getByRole("button").nth(0), accessibleName), { timeout: 2000 }).toEqual([]);
    });
    // Known bug s1-accessibleName-2: this check was false when the path was recorded.
    await knownBug("s1-accessibleName-2", async () => {
      await expect.poll(() => problems(page.getByRole("combobox").nth(1), accessibleName), { timeout: 2000 }).toEqual([]);
    });
    // Known bug s1-textContrast-3: this check was false when the path was recorded.
    await knownBug("s1-textContrast-3", async () => {
      await expect.poll(() => problems(page.getByText("Background", { exact: true }), textContrast), { timeout: 2000 }).toEqual([]);
    });
  });
  await test.step("s2", async () => {
    await page.getByText("Add", { exact: true }).click();
  });
  await test.step("s3", async () => {
    await page.getByText("Group", { exact: true }).click();
  });
  await test.step("s4: where did the move tools go", async () => {
    await page.getByText("Scene", { exact: true }).nth(1).click();
    await expect(page.getByText("Group", { exact: true }).nth(0)).toBeVisible(); // s4-visible-1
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
 * The accessible name of a control (WCAG 4.1.2, and 3.3.2 for a field): what a screen reader
 * says for it. The check fails when it has no name, or when a field's only name is its
 * placeholder, which disappears as soon as the person types.
 */
function accessibleName(el: Element): Measure {
  const doc = el.ownerDocument;
  const view = doc.defaultView as Window;
  const clean = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();
  const r = el.getBoundingClientRect();
  const boxes = [{ x: r.left, y: r.top, w: r.width, h: r.height }];
  const hidden = (e: Element): boolean => {
    if (e.getAttribute("aria-hidden") === "true") return true;
    const s = view.getComputedStyle(e);
    return s.display === "none" || s.visibility === "hidden";
  };
  // The name a control takes from what is inside it: its texts, the alt of its images, the names of its parts
  const content = (node: Node): string => {
    if (node.nodeType === 3) return node.textContent ?? "";
    if (node.nodeType !== 1) return "";
    const e = node as Element;
    if (hidden(e)) return "";
    const label = clean(e.getAttribute("aria-label"));
    if (label) return ` ${label} `;
    if (e.tagName === "IMG") return ` ${clean(e.getAttribute("alt"))} `;
    if (e.localName === "svg") return ` ${clean(e.querySelector("title")?.textContent)} `;
    return Array.from(e.childNodes).map(content).join("");
  };
  const input = el as HTMLInputElement;
  const field = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || (el as HTMLElement).isContentEditable;
  const button = el.tagName === "INPUT" && /^(button|submit|reset|image)$/.test(input.type);
  const sources: [string, string][] = [];
  const by = clean(el.getAttribute("aria-labelledby"));
  if (by) sources.push(["aria-labelledby", by.split(" ").map((id) => clean(doc.getElementById(id)?.textContent)).join(" ")]);
  sources.push(["aria-label", el.getAttribute("aria-label") ?? ""]);
  if (el.tagName === "IMG" || (button && input.type === "image")) sources.push(["alt", el.getAttribute("alt") ?? ""]);
  if (button) sources.push(["value", input.value || ({ submit: "Submit", reset: "Reset", image: "Submit" } as Record<string, string>)[input.type] || ""]);
  if ("labels" in el && (el as HTMLInputElement).labels) {
    sources.push(["label", Array.from((el as HTMLInputElement).labels ?? []).map((l) => (l as HTMLElement).innerText).join(" ")]);
  }
  if (!field && !button) sources.push(["text", content(el)]);
  sources.push(["title", el.getAttribute("title") ?? ""]);
  const found = sources.map(([from, name]) => [from, clean(name)]).find(([, name]) => name);
  const placeholder = field ? clean(el.getAttribute("placeholder") ?? el.getAttribute("aria-placeholder")) : "";
  if (found) {
    // A title is a name, but a field with a placeholder and no label shows the person no name either
    if (field && placeholder && !["aria-labelledby", "aria-label", "label"].includes(found[0] as string)) {
      return {
        measured: `name "${found[1]}" from its ${found[0]}, and the placeholder "${placeholder}": no label`,
        problems: [`the field has no label, only the placeholder "${placeholder}", which disappears when the person types`],
        boxes,
      };
    }
    return { measured: `name "${found[1]}" (from its ${found[0]})`, problems: [], boxes };
  }
  if (placeholder) {
    return {
      measured: `no name but the placeholder "${placeholder}"`,
      problems: [`the field has no label, only the placeholder "${placeholder}", which disappears when the person types`],
      boxes,
    };
  }
  return { measured: "no name", problems: ["it has no name: no text, label, aria-label or title, so a screen reader says only what it is, not what it is for"], boxes };
}

/**
 * The contrast of a text with what is drawn behind it (WCAG 1.4.3): at least 4.5:1, or 3:1 for
 * large text (24 px, or 18.66 px bold). The colours are the ones the browser computed for the
 * page as it is shown (dark mode included). Behind the text are the elements under it on the
 * screen, from the text down to the page's own background, their colours laid over each other
 * with their transparency and opacity. A gradient counts with its worst colour. A text on an
 * image, a video or a canvas cannot be measured from colours: the measure says so (unmeasured).
 */
function textContrast(el: Element): Measure {
  const doc = el.ownerDocument;
  const view = doc.defaultView as Window;
  const style = (e: Element): CSSStyleDeclaration => (e.ownerDocument.defaultView as Window).getComputedStyle(e);
  const clean = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();
  const quote = (s: string): string => `"${s.length > 50 ? `${s.slice(0, 49)}...` : s}"`;
  type RGBA = [number, number, number, number];
  // Any computed colour as sRGB from 0 to 255 and an alpha from 0 to 1: rgb() is read as it is,
  // another form (oklch(), color(display-p3 ...)) is drawn on a canvas and read back
  const paint = doc.createElement("canvas").getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  const rgba = (css: string): RGBA => {
    const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(css);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    paint.clearRect(0, 0, 1, 1);
    paint.fillStyle = "rgba(0, 0, 0, 0)";
    paint.fillStyle = css;
    paint.fillRect(0, 0, 1, 1);
    const d = paint.getImageData(0, 0, 1, 1).data;
    return [d[0] as number, d[1] as number, d[2] as number, (d[3] as number) / 255];
  };
  const over = (top: RGBA, below: RGBA): RGBA => {
    const a = top[3] + below[3] * (1 - top[3]);
    if (a === 0) return [0, 0, 0, 0];
    const mix = (i: number): number => ((top[i] as number) * top[3] + (below[i] as number) * below[3] * (1 - top[3])) / a;
    return [mix(0), mix(1), mix(2), a];
  };
  const luminance = (c: RGBA): number => {
    const channel = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
  };
  const ratio = (a: RGBA, b: RGBA): number => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
  const hex = (c: RGBA): string => `#${[c[0], c[1], c[2]].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  // The colours a gradient goes through: its stops, and three points between each two
  const gradient = (css: string): RGBA[] => {
    const stops = (css.match(/(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/gi) ?? []).map(rgba);
    return stops.flatMap((c, i) => {
      const next = stops[i + 1];
      return next ? [c, ...[0.25, 0.5, 0.75].map((t) => c.map((v, k) => v + ((next[k] as number) - v) * t) as RGBA)] : [c];
    });
  };
  const opacity = (e: Element): number => {
    let o = 1;
    for (let up: Element | null = e; up; up = up.parentElement) o *= Number(style(up).opacity);
    return o;
  };
  const replaced = /^(IMG|VIDEO|CANVAS|PICTURE|OBJECT|EMBED|IFRAME)$/;
  const paints = (e: Element): boolean => replaced.test(e.tagName) || e.localName === "svg" || style(e).backgroundImage !== "none" || rgba(style(e).backgroundColor)[3] > 0;
  const r0 = el.getBoundingClientRect();
  const box = { x: r0.left, y: r0.top, w: r0.width, h: r0.height };
  const unmeasured = (why: string): Measure => ({ measured: `not measured: ${why}`, problems: [], boxes: [box], unmeasured: why });

  // The texts to measure, each at a point of the screen: the text nodes of the element, or what a field shows
  const inView = (r: DOMRect): boolean => r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < view.innerHeight && r.left < view.innerWidth;
  if (!inView(r0)) el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  const at = (r: DOMRect): { x: number; y: number } => ({
    x: (Math.max(r.left, 0) + Math.min(r.right, view.innerWidth)) / 2,
    y: (Math.max(r.top, 0) + Math.min(r.bottom, view.innerHeight)) / 2,
  });
  const samples: { host: Element; x: number; y: number; text: string; color: string }[] = [];
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
    const field = el as HTMLInputElement;
    const r = el.getBoundingClientRect();
    // An empty field shows its placeholder: that is the text the person reads
    const empty = el.tagName !== "SELECT" && !field.value;
    const text = clean(empty ? field.placeholder : el.tagName === "SELECT" ? (el as HTMLSelectElement).selectedOptions[0]?.text : field.value);
    const color = empty ? view.getComputedStyle(el, "::placeholder").color : style(el).color;
    if (text && inView(r)) samples.push({ host: el, ...at(r), text, color });
  } else {
    const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node && samples.length < 60; node = walker.nextNode()) {
      const host = node.parentElement;
      const text = clean(node.textContent);
      if (!host || !text) continue;
      const range = doc.createRange();
      range.selectNodeContents(node);
      for (const r of Array.from(range.getClientRects()).filter(inView).slice(0, 3)) samples.push({ host, ...at(r), text, color: "" });
    }
  }
  if (!samples.length) return unmeasured("no text of this element is on the screen");

  let worst: { score: number; text: string; fg: RGBA; bg: RGBA; ratio: number; need: number; size: string; gradient: boolean; shadow: boolean } | undefined;
  let covered = 0;
  for (const s of samples) {
    const hs = style(s.host);
    if (s.host.namespaceURI === "http://www.w3.org/2000/svg") return unmeasured("the text is drawn in an SVG image, in its fill colour");
    for (let up: Element | null = s.host; up; up = up.parentElement) {
      const us = style(up);
      if (/invert|hue-rotate|brightness|contrast|grayscale|sepia|saturate/.test(us.filter) || us.mixBlendMode !== "normal") {
        return unmeasured(`a CSS ${us.mixBlendMode !== "normal" ? `blend mode (${us.mixBlendMode})` : `filter (${us.filter})`} changes the colours of the text`);
      }
    }
    const fill = s.color || hs.getPropertyValue("-webkit-text-fill-color") || hs.color;
    let fg = rgba(fill);
    if (fg[3] === 0) {
      if (/text/.test(hs.getPropertyValue("background-clip") + hs.getPropertyValue("-webkit-background-clip"))) return unmeasured("the text is painted with its background (background-clip: text)");
      continue; // a transparent text: nothing to read
    }
    fg = [fg[0], fg[1], fg[2], fg[3] * opacity(s.host)];
    // What is under the text, from the text down: each layer is the colours it may show there
    const layers: RGBA[][] = [];
    let isGradient = false;
    let why = "";
    let d: Document = doc;
    let x = s.x;
    let y = s.y;
    let from: Element = s.host;
    let throughFrame = false;
    for (;;) {
      const stack = d.elementsFromPoint(x, y);
      let i = stack.indexOf(from);
      if (i < 0) i = stack.findIndex((e) => e.contains(from));
      if (i < 0 || stack.slice(0, i).some((e) => !from.contains(e) && paints(e))) {
        why = "covered";
        break;
      }
      const root = d.documentElement;
      const rootTransparent = style(root).backgroundImage === "none" && rgba(style(root).backgroundColor)[3] === 0;
      let opaque = false;
      for (const e of stack.slice(i)) {
        // The root's background (or the body's, which the root takes when it has none) is the canvas, below
        if (e === root || (e === d.body && rootTransparent)) continue;
        const es = style(e);
        if (!(throughFrame && e === from) && (replaced.test(e.tagName) || e.localName === "svg")) {
          why = `the text is on ${e.localName === "svg" ? "an SVG image" : `a ${e.localName} element`}`;
          break;
        }
        const colour = rgba(es.backgroundColor);
        let colours = [colour];
        if (es.backgroundImage !== "none") {
          if (!/gradient\(/.test(es.backgroundImage) || /url\(|image-set\(|element\(|cross-fade\(/.test(es.backgroundImage)) {
            why = "the text is on a background image";
            break;
          }
          isGradient = true;
          colours = gradient(es.backgroundImage).map((g) => over(g, colour));
        }
        const o = opacity(e);
        colours = colours.map((c) => [c[0], c[1], c[2], c[3] * o] as RGBA);
        if (colours.every((c) => c[3] === 0)) continue;
        layers.push(colours);
        if (colours.every((c) => c[3] >= 1)) {
          opaque = true;
          break;
        }
      }
      if (why || opaque) break;
      // The canvas of this document: the root's background, or the body's
      const canvasOf = rootTransparent && d.body ? d.body : root;
      if (style(canvasOf).backgroundImage !== "none") {
        why = "the text is on a background image";
        break;
      }
      const canvas = rgba(style(canvasOf).backgroundColor);
      if (canvas[3] > 0) layers.push([canvas]);
      if (canvas[3] >= 1) break;
      // An iframe shows its parent page where its own page paints nothing
      const frame = (d.defaultView as Window).frameElement;
      if (!frame) {
        // Under everything, the browser paints the system colour Canvas: white, or dark in a dark color-scheme
        const probe = d.createElement("div");
        probe.style.cssText = "position:absolute;width:0;height:0;background-color:Canvas";
        root.append(probe);
        layers.push([rgba(style(probe).backgroundColor)]);
        probe.remove();
        break;
      }
      const fr = frame.getBoundingClientRect();
      const fs = style(frame);
      x += fr.left + frame.clientLeft + parseFloat(fs.paddingLeft);
      y += fr.top + frame.clientTop + parseFloat(fs.paddingTop);
      d = frame.ownerDocument;
      from = frame;
      throughFrame = true;
    }
    if (why === "covered") {
      covered++;
      continue;
    }
    if (why) return unmeasured(`${why}, so its contrast cannot be measured from colours`);
    // Lay the layers over each other from the bottom up; a gradient gives several colours
    let backs: RGBA[] = [[255, 255, 255, 1]];
    for (const layer of layers.reverse()) backs = layer.flatMap((c) => backs.map((b) => over(c, b))).slice(0, 400);
    const size = parseFloat(hs.fontSize);
    const bold = Number(hs.fontWeight) >= 700;
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    for (const bg of backs) {
      const shown = over(fg, bg);
      const value = ratio(shown, bg);
      if (!worst || value / need < worst.score) {
        const px = `${Math.round(size * 10) / 10} px${bold ? " bold" : ""}`;
        worst = { score: value / need, text: s.text, fg: shown, bg, ratio: value, need, size: px, gradient: isGradient, shadow: hs.textShadow !== "none" };
      }
    }
  }
  if (!worst) return unmeasured(covered ? "another element covers the text on the screen" : "the text is transparent");
  // WCAG compares the ratio as it is: 4.499 is under 4.5. Shown cut, not rounded, so that it never reads 4.50 then
  const shownRatio = `${(Math.floor(worst.ratio * 100) / 100).toFixed(2)}:1`;
  const colours = `${hex(worst.fg)} on ${hex(worst.bg)}${worst.gradient ? ", the worst colour of a gradient" : ""}`;
  const more = samples.length > 1 ? `, the lowest of ${samples.length} places measured` : "";
  const shadow = worst.shadow ? ", its text shadow not counted" : "";
  return {
    measured: `contrast ${shownRatio} (${colours}), ${worst.size} text needs ${worst.need}:1${more}${shadow}`,
    problems: worst.score < 1 ? [`the text ${quote(worst.text)} has a contrast of ${shownRatio} (${colours}): under ${worst.need}:1 for ${worst.size} text`] : [],
    boxes: [box],
  };
}
