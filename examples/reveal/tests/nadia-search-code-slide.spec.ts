// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-search-code-slide
// Trace hash: sha256:05cea473b89fb43c2ee513ef9b6489b23308edee205c86345aa9b59b3e15ba01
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
  await test.step("s2: search for the code slide", async () => {
    await page.keyboard.press("ControlOrMeta+Shift+f");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("ControlOrMeta+Shift+F");
  });
  await test.step("s4", async () => {
    await page.keyboard.press("ControlOrMeta+f");
  });
  await test.step("s5: find the code slide", async () => {
    await page.getByPlaceholder("Search...", { exact: true }).fill("highlight");
  });
  await test.step("s6", async () => {
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/demo\.html#\/4$/); // s6-url-1
  });
});
