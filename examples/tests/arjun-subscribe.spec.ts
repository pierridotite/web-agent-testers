// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-subscribe
// Trace hash: sha256:0706b1d0861cec650bc52f971a00c49a1762441ad3a52de603cde7b4eab3d8c2
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Taps the first add button he sees", async () => {
    await page.getByRole("button", { name: "Add Sencha to cart", exact: true }).click();
  });
  await test.step("s3", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Sencha (50 g) is in your cart.", { exact: true })).toBeVisible(); // s3-visible-1
  });
  await test.step("s4: Signs up for the news", async () => {
    await page.getByRole("textbox", { name: "you@example.com", exact: true }).fill("arjun@example.com");
  });
  await test.step("s5", async () => {
    await page.getByRole("button", { name: "Subscribe", exact: true }).click();
    await expect(page.getByText("Subscribed", { exact: true })).toBeVisible(); // s5-visible-1
  });
});
