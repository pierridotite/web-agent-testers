// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-newsletter
// Trace hash: sha256:67ee226e72d88f009c6f4e07547cb79c06a5ccd115a7dadb7afe9d50dbf81a5f
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4409",
});

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Wants the seasonal news, to hear about new teas and prices", async () => {
    await page.getByPlaceholder("you@example.com", { exact: true }).fill("nadia@example.com");
  });
  await test.step("s3: Subscribes", async () => {
    await page.getByRole("button", { name: "Subscribe", exact: true }).click();
    await expect(page.getByText("Subscribed", { exact: true })).toBeVisible(); // s3-visible-1
  });
});
