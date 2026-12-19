// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-navigate-and-overview
// Trace hash: sha256:6ff48d4a32725927e3899be8e18762e8b9d72b7e1410865873a40d8cb9f7e29a
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8107",
});

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/demo.html");
  });
  await test.step("s2", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s4", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s5: use on-screen arrow", async () => {
    await page.getByRole("button", { name: "next slide", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/demo\.html#\/4$/); // s5-url-1
  });
  await test.step("s6", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s7", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s8", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s9", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s10", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s11", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s12: open overview to jump", async () => {
    await page.keyboard.press("Escape");
  });
  await test.step("s13", async () => {
    await page.keyboard.press("ArrowLeft");
  });
  await test.step("s14", async () => {
    await page.keyboard.press("ArrowLeft");
  });
  await test.step("s15", async () => {
    await page.keyboard.press("Enter");
  });
});
