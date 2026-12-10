// Chromium and WebKit side by side, on the demo shop and on small made-up pages: what a tester
// meets differently in each engine, how wat deals with it, and what is the same in both.
// docs/browsers.md says the same in words: change both together.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, devices, webkit, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { fillProblem, keyInsideProblem, takes } from "../plugins/web-agent-testers/scripts/browser.ts";
import { listElements } from "../plugins/web-agent-testers/scripts/page.js";
import { serveDemo } from "./serve-demo.ts";

const DESKTOP = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const engines: Record<string, Browser> = {};
let server: Server;
let origin = "";

before(async () => {
  server = await serveDemo(0);
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  engines.chromium = await chromium.launch();
  engines.webkit = await webkit.launch();
});

after(async () => {
  for (const browser of Object.values(engines)) await browser.close();
  server.close();
});

/** Runs the same thing in a fresh page of each engine, on the same screen, and returns what each saw. */
async function inBoth<T>(options: BrowserContextOptions, run: (page: Page) => Promise<T>): Promise<{ chromium: T; webkit: T }> {
  const seen: Record<string, T> = {};
  for (const [name, browser] of Object.entries(engines)) {
    const context = await browser.newContext(options);
    try {
      seen[name] = await run(await context.newPage());
    } finally {
      await context.close();
    }
  }
  return seen as { chromium: T; webkit: T };
}

const focused = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "");

/** What fill does with a value: the value the field holds after it, or "refused". */
async function fill(page: Page, selector: string, value: string): Promise<string> {
  try {
    await page.fill(selector, value, { timeout: 2000 });
    return await page.inputValue(selector);
  } catch (e) {
    if (/Malformed value|Cannot type text/.test((e as Error).message)) return "refused";
    throw e;
  }
}

test("date, time and colour fields take one format in both engines, in any language", async () => {
  const seen = await inBoth({ ...DESKTOP, locale: "en-GB" }, async (page) => {
    await page.setContent("<input id=day type=date><input id=time type=time><input id=colour type=color><input id=slider type=range min=0 max=100 step=5><input id=count type=number>");
    return [
      await fill(page, "#day", "2026-12-24"),
      await fill(page, "#day", "24/12/2026"), // the way the screen shows it in en-GB
      await fill(page, "#day", "2026-02-30"),
      await fill(page, "#time", "14:30"),
      await fill(page, "#time", "2:30 PM"),
      await fill(page, "#colour", "#1E90FF"),
      await fill(page, "#slider", "50"),
      await fill(page, "#slider", "52"),
      await fill(page, "#count", "abc"),
    ];
  });
  assert.deepEqual(seen.chromium, ["2026-12-24", "refused", "refused", "14:30", "refused", "#1e90ff", "50", "refused", "refused"]);
  assert.deepEqual(seen.webkit, seen.chromium);

  // wat says which format before trying, and why a well-formed value is still refused
  assert.equal(fillProblem({ type: "date" }, "24/12/2026"), "A date field takes YYYY-MM-DD, such as 2026-12-24 (the screen shows it in the persona's format, fill takes this one)");
  assert.equal(fillProblem({ type: "date" }, "2026-12-24"), "");
  assert.equal(fillProblem({ type: "time" }, "2:30 PM"), "A time field takes HH:MM on 24 hours, such as 14:30 (the screen shows it in the persona's format, fill takes this one)");
  assert.equal(fillProblem({ type: "text" }, "24/12/2026"), "");
  assert.equal(takes({ type: "range", range: ["0", "100", "5"] }), "a number from 0 to 100, in steps of 5");
});

test("WebKit has no month or week field, so wat checks their format itself", async () => {
  const seen = await inBoth(DESKTOP, async (page) => {
    await page.setContent("<input id=month type=month><input id=week type=week>");
    const types = await page.evaluate(() => [...document.querySelectorAll("input")].map((input) => input.type));
    return { types, month: await fill(page, "#month", "December 2026"), week: await fill(page, "#week", "2026-52") };
  });
  assert.deepEqual(seen.chromium, { types: ["month", "week"], month: "refused", week: "refused" });
  assert.deepEqual(seen.webkit, { types: ["text", "text"], month: "December 2026", week: "2026-52" });
  // A path recorded on WebKit with "December 2026" would fail on Chromium: wat refuses it on both
  assert.match(fillProblem({ type: "month" }, "December 2026"), /^A month field takes YYYY-MM, such as 2026-12 /);
  assert.match(fillProblem({ type: "week" }, "2026-52"), /^A week field takes YYYY-Www, such as 2026-W52 /);
});

test("keys inside a date field: Chromium moves between its parts, WebKit leaves the field", async () => {
  const seen = await inBoth(DESKTOP, async (page) => {
    await page.setContent(`<form onsubmit="event.preventDefault(); document.title = 'sent'"><input id=day type=date><input id=next><button>Send</button></form>`);
    await page.fill("#day", "2026-12-24");
    await page.keyboard.press("ArrowUp");
    const afterArrow = await page.inputValue("#day");
    await page.keyboard.press("Tab");
    const afterTab = await focused(page);
    await page.fill("#day", "2026-12-24");
    await page.keyboard.press("Enter");
    return { afterArrow, afterTab, enter: await page.title() };
  });
  assert.notEqual(seen.chromium.afterArrow, "2026-12-24", "the arrow changed a part of the date");
  assert.equal(seen.chromium.afterTab, "day", "Tab went to the next part of the date");
  assert.deepEqual(seen.webkit, { afterArrow: "2026-12-24", afterTab: "next", enter: "sent" });
  assert.equal(seen.chromium.enter, "sent", "Enter sends the form in both");

  // So wat refuses a key there, but Enter
  assert.match(keyInsideProblem("date", "Tab"), /^Keys inside a date field differ between browsers: .* Type the value with "wat fill" \(YYYY-MM-DD, such as 2026-12-24\)/);
  assert.match(keyInsideProblem("month", "ArrowUp"), /WebKit and Firefox have no month field/);
  assert.equal(keyInsideProblem("date", "Enter"), "");
  assert.equal(keyInsideProblem("text", "Tab"), "");
});

test("Tab goes through links, buttons and fields in the same order in both engines, but for colour fields", async () => {
  const seen = await inBoth(DESKTOP, async (page) => {
    await page.setContent(
      '<a id=link href="#a">Link</a><button id=button>Button</button><input id=text><input id=box type=checkbox><input id=radio type=radio name=r>' +
        "<select id=select><option>A</option></select><textarea id=area></textarea><input id=colour type=color><input id=slider type=range><input id=last>",
    );
    const order: string[] = [];
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press("Tab");
      order.push(await focused(page));
    }
    return order;
  });
  assert.deepEqual(seen.chromium, ["link", "button", "text", "box", "radio", "select", "area", "colour", "slider"]);
  assert.deepEqual(seen.webkit, ["link", "button", "text", "box", "radio", "select", "area", "slider", "last"]);
});

test("the demo pages list the same elements in both engines", async () => {
  // Screens tall enough for the whole page: the bottom edge would fall at another place in each
  // engine, as WebKit draws some controls taller (the next test)
  const tallDesktop = { viewport: { width: 1280, height: 1600 } };
  const tallPhone = { ...PHONE, viewport: { width: 375, height: 2000 } };
  for (const [path, screen] of [["/delivery.html", tallDesktop], ["/delivery.html", tallPhone], ["/", tallDesktop], ["/", tallPhone], ["/cart.html", tallDesktop], ["/cart.html", tallPhone]] as const) {
    const seen = await inBoth(screen, async (page) => {
      await page.goto(origin + path);
      const state = await page.evaluate(listElements);
      const elements = state.elements.map((e: any) => `${e.kind} ${e.role} "${e.name}" value "${e.value}" ${e.type}${e.small ? " small" : ""}${e.placeholderOnly ? " placeholder only" : ""}`);
      return { elements, sideways: state.sideways };
    });
    assert.ok(seen.chromium.elements.length > 3, path);
    assert.deepEqual(seen.webkit, seen.chromium, `${path} on ${screen.viewport.width} px`);
  }
});

test("WebKit draws some controls taller, so the screen ends at another place", async () => {
  const seen = await inBoth(DESKTOP, async (page) => {
    await page.goto(origin + "/delivery.html");
    const slot = await page.evaluate(() => document.getElementById("slot")!.getBoundingClientRect().height);
    // Controls with no style of their own, as many sites leave a button or a checkbox
    await page.setContent("<button id=button>OK</button> <select id=select><option>One</option></select>");
    const plain = await page.evaluate(() => ["button", "select"].map((id) => document.getElementById(id)!.getBoundingClientRect().height));
    return { slot, button: plain[0]!, select: plain[1]! };
  });
  // The same CSS (padding 8px, font 16px): 40 px in Chromium and 48 px in WebKit, on Ubuntu 24.04
  assert.ok(seen.webkit.slot > seen.chromium.slot, JSON.stringify(seen));
  assert.ok(seen.webkit.button > seen.chromium.button, JSON.stringify(seen));
  assert.ok(seen.webkit.select > seen.chromium.select, JSON.stringify(seen));
});

test("a phone page wider than the screen: wat warns and lists only what the screen shows, in both engines", async () => {
  const wide =
    '<meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><div style="width:600px;height:2000px;position:relative">' +
    '<button style="position:absolute;left:10px;top:10px">Left</button><button style="position:absolute;left:500px;top:10px">Far right</button></div>';
  const seen = await inBoth(PHONE, async (page) => {
    await page.setContent(wide);
    const state = await page.evaluate(listElements);
    return { innerWidth: await page.evaluate(() => innerWidth), names: state.elements.map((e: any) => e.name), sideways: state.sideways, page: state.pageWidth, screen: state.screenWidth };
  });
  // Chromium widens the window to the page, where WebKit keeps it to the screen
  assert.equal(seen.chromium.innerWidth, 600);
  assert.equal(seen.webkit.innerWidth, 375);
  for (const engine of ["chromium", "webkit"] as const) {
    assert.deepEqual({ ...seen[engine], innerWidth: 0 }, { innerWidth: 0, names: ["Left"], sideways: true, page: 600, screen: 375 }, engine);
  }
});

test("scroll down moves the page by the same amount in both engines", async () => {
  for (const [path, screen, step] of [["/delivery.html", DESKTOP, 432], ["/", PHONE, 400]] as const) {
    const seen = await inBoth(screen, async (page) => {
      await page.goto(origin + path);
      // What wat scroll down does, and the compiled test too
      await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
      return page.evaluate(() => Math.round(document.scrollingElement!.scrollTop));
    });
    assert.deepEqual(seen, { chromium: step, webkit: step }, path);
  }
});

test("a select shows the same options and takes the same choice on the four personas' devices", async () => {
  const seen: Record<string, unknown> = {};
  for (const device of ["Desktop Chrome", "Desktop Safari", "iPhone SE", "Pixel 7"]) {
    const { defaultBrowserType, ...options } = devices[device]!;
    const context = await engines[defaultBrowserType]!.newContext(options);
    const page = await context.newPage();
    await page.goto(origin + "/delivery.html");
    const slot = (await page.evaluate(listElements)).elements.find((e: any) => e.role === "combobox" && e.name === "Time slot");
    await page.getByRole("combobox", { name: "Time slot", exact: true }).selectOption({ label: "10:00 - 12:00" });
    seen[device] = { options: slot?.options, value: await page.inputValue("#slot"), focused: await focused(page) };
    await context.close();
  }
  for (const device of Object.keys(seen)) {
    // The focus stays where it was: a keyboard path goes on from there, in both engines
    assert.deepEqual(seen[device], { options: ["Choose a slot", "8:00 - 10:00", "10:00 - 12:00", "14:00 - 16:00", "18:00 - 20:00"], value: "10:00 - 12:00", focused: "" }, device);
  }
});

test("Shift+Tab, Space, the arrows in a select, ControlOrMeta+a and Enter do the same in both engines", async () => {
  const seen = await inBoth(DESKTOP, async (page) => {
    await page.goto(origin + "/delivery.html");
    await page.fill("#day", "2026-12-24");
    await page.focus("#slot");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    const slot = await page.inputValue("#slot");
    await page.fill("#note", "Ring twice");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Leave it at the door");
    await page.keyboard.press("Shift+Tab");
    const back = await focused(page);
    await page.keyboard.press("Space"); // on the gift-wrap box, drawn by its label over a hidden checkbox
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    return { slot, back, gift: await page.isChecked("#gift"), note: await page.inputValue("#note"), summary: await page.textContent("#summary") };
  });
  assert.deepEqual(seen.chromium, { slot: "10:00 - 12:00", back: "gift", gift: true, note: "Leave it at the door", summary: "Delivery on Thursday 24 December 2026, 10:00 - 12:00, gift-wrapped." });
  assert.deepEqual(seen.webkit, seen.chromium);
});

test("keys that scroll the page move it by other amounts in each engine; wat scroll does not use them", async () => {
  const seen = await inBoth(DESKTOP, async (page) => {
    await page.setContent('<div style="height:5000px">Long page</div>');
    const scrolled = async (key: string) => {
      const before = await page.evaluate(() => scrollY);
      await page.keyboard.press(key);
      await page.waitForFunction((from) => scrollY !== from, before);
      await page.waitForTimeout(300); // let a smooth scroll end
      return page.evaluate((from) => Math.round(scrollY - from), before);
    };
    return { space: await scrolled("Space"), arrow: await scrolled("ArrowDown") };
  });
  assert.deepEqual(seen, { chromium: { space: 630, arrow: 40 }, webkit: { space: 576, arrow: 80 } });
});

test("an iPhone persona is WebKit with an iPhone's screen: not iOS, not Safari", async () => {
  const { defaultBrowserType, ...iPhone } = devices["iPhone SE"]!;
  assert.equal(defaultBrowserType, "webkit");
  const context = await engines.webkit!.newContext(iPhone);
  const page = await context.newPage();
  await page.goto(origin + "/delivery.html");
  const screen = () => page.evaluate(() => [innerWidth, innerHeight, visualViewport!.width, visualViewport!.height]);
  // The screen keeps its size: no on-screen keyboard when a field takes focus, no toolbar that hides on scroll
  assert.deepEqual(await screen(), [320, 568, 320, 568]);
  await page.focus("#note");
  assert.deepEqual(await screen(), [320, 568, 320, 568]);
  await page.evaluate(() => window.scrollBy(0, 300));
  assert.deepEqual(await screen(), [320, 568, 320, 568]);

  // wat clicks (as the compiled tests do): a mouse click, no touch events
  await page.evaluate(() => {
    const seen: string[] = ((window as any).seen = []);
    for (const type of ["touchstart", "pointerdown", "click"]) document.getElementById("gift")!.addEventListener(type, (e) => seen.push(`${type} ${(e as PointerEvent).pointerType ?? ""}`.trim()));
  });
  await page.locator("#gift").click();
  assert.deepEqual(await page.evaluate(() => (window as any).seen), ["pointerdown mouse", "click mouse"]);

  const facts = await page.evaluate(() => ({ userAgent: navigator.userAgent, platform: navigator.platform, applePay: typeof (window as any).ApplePaySession, coarse: matchMedia("(pointer: coarse)").matches, touchPoints: navigator.maxTouchPoints }));
  assert.match(facts.userAgent, /iPhone OS 10_3_1/, "Playwright's iPhone SE is the first one, of 2016");
  assert.doesNotMatch(facts.platform, /iPhone/, "the platform is the machine's own");
  assert.equal(facts.applePay, "undefined", "no Apple Pay");
  assert.equal(facts.coarse, true, "it says it has a touch screen");
  if (process.platform === "linux") assert.equal(facts.touchPoints, 0, "but not with maxTouchPoints, on Linux");
  await context.close();
});

test("on Linux, text in no named font is serif in Chromium and sans-serif in WebKit", { skip: process.platform !== "linux" }, async () => {
  const seen = await inBoth(DESKTOP, (page) =>
    page.evaluate(() => {
      const width = (font: string) => {
        const span = document.createElement("span");
        span.style.fontFamily = font;
        span.textContent = "Choose your delivery";
        document.body.append(span);
        const found = span.getBoundingClientRect().width;
        span.remove();
        return found;
      };
      return { none: width(""), serif: width("serif"), sans: width("sans-serif") };
    }),
  );
  assert.equal(seen.chromium.none, seen.chromium.serif, JSON.stringify(seen));
  assert.equal(seen.webkit.none, seen.webkit.sans, JSON.stringify(seen));
});
