// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-space-through-vertical
// Trace hash: sha256:e7beebfd20f74251abc195e9980a85d188ef0554992b5676aabe074d32ba0db8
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
    await page.keyboard.press("ArrowDown");
  });
  await test.step("s5", async () => {
    await page.keyboard.press("ArrowDown");
  });
  await test.step("s6", async () => {
    await page.keyboard.press("ArrowDown");
  });
  await test.step("s7", async () => {
    await page.keyboard.press("ArrowDown");
  });
  await test.step("s8", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s9", async () => {
    await page.keyboard.press("Space");
  });
});
