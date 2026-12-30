// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-shape-search
// Trace hash: sha256:ed90bc84e14edfa842065c1e499e3e441dfd1f50575932678738819f983f5362
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8110",
});

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/?offline=1&stealth=1");
  });
  await test.step("s2: find a shape", async () => {
    await page.getByPlaceholder("Type / to search", { exact: true }).fill("database");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s4", async () => {
    await page.getByRole("button", { name: "Database", exact: true }).nth(0).click();
    await expect(page.getByText("Unsaved changes. Click here to save.", { exact: true })).toBeVisible(); // s4-visible-1
  });
});
