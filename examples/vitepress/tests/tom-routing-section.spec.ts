// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-routing-section
// Trace hash: sha256:9468461932cf136a3ee7510f74871d06f2e6f102bf6fd9c521474e0c9a8674ec
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["iPhone SE"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8104",
});

test("tom: Find out what the site offers and how to get in touch, in under two minutes.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: open menu to find routing", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
  });
  await test.step("s3: Guide should lead to routing", async () => {
    await page.getByRole("link", { name: "Guide", exact: true }).click();
  });
  await test.step("s4: sidebar menu for routing", async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).nth(1).click();
  });
  await test.step("s5", async () => {
    await page.getByRole("link", { name: "Routing", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/guide\/routing(#.*)?$/); // s5-url-1
  });
  await test.step("s6: open On this page", async () => {
    await page.getByRole("button", { name: "On this page", exact: true }).click();
  });
  await test.step("s7: jump to Route Rewrites", async () => {
    await page.getByRole("link", { name: "Route Rewrites", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/guide\/routing#route-rewrites$/); // s7-url-1
  });
});
