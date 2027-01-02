// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-add-group-background-color
// Trace hash: sha256:244f8c3ff5a81a0dc0b5c3d201fa5e6f5f3de24bf97dd8fd2f59dc53fac84dbb
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type Locator } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8111",
});

/** Scrolls as a mouse wheel or a swipe over the element does: the nearest box around it (itself first) that can still scroll that way, else the page. */
async function scrollArea(target: Locator, direction: "up" | "down" | "left" | "right"): Promise<void> {
  await target.evaluate((el, direction) => {
    const down = direction === "down" || direction === "right";
    const y = direction === "up" || direction === "down";
    const doc = el.ownerDocument;
    for (let box: Element | null = el; box && box !== doc.scrollingElement && box !== doc.body; box = box.parentElement) {
      const s = getComputedStyle(box);
      const room = y ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth;
      const at = y ? box.scrollTop : box.scrollLeft;
      if (!/auto|scroll|overlay/.test(y ? s.overflowY : s.overflowX) || room < 1 || (down ? at >= room - 1 : at <= 0)) continue;
      const step = Math.round((y ? box.clientHeight : box.clientWidth) * 0.6) * (down ? 1 : -1);
      box.scrollBy({ left: y ? 0 : step, top: y ? step : 0, behavior: "instant" });
      return;
    }
    const view = doc.defaultView as Window;
    const step = Math.round((y ? view.innerHeight : view.innerWidth) * 0.6) * (down ? 1 : -1);
    view.scrollBy({ left: y ? 0 : step, top: y ? step : 0, behavior: "instant" });
  }, direction);
}

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/editor/");
  });
  await test.step("s2: I want a thing in the scene", async () => {
    await page.getByText("Add", { exact: true }).click();
  });
  await test.step("s3", async () => {
    await page.getByText("Group", { exact: true }).click();
    await expect(page.getByText("Group", { exact: true }).nth(0)).toBeVisible(); // s3-visible-1
  });
  await test.step("s4", async () => {
    await scrollArea(page.getByText("Camera", { exact: true }).nth(1), "down");
  });
  await test.step("s5: where is Play", async () => {
    await page.getByText("View", { exact: true }).click();
  });
  await test.step("s6", async () => {
    await page.getByText("Render", { exact: true }).click();
  });
  await test.step("s7", async () => {
    await page.getByRole("combobox").nth(2).click();
  });
  await test.step("s8: can't reach an object colour, at least change the background colour", async () => {
    await page.getByRole("combobox").nth(2).selectOption({ label: "Color" });
  });
});
