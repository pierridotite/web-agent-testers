// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-fast-buy
// Trace hash: sha256:0f6d0d9f982f7d6fb612420b1cd0ce227823251a2babaaf889bec55d8c3e0e7b
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://shop.test",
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

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Taps the first add button he sees", async () => {
    await page.getByRole("button", { name: "Add Sencha to cart", exact: true }).click();
    // Known bug s2-visible-1: this check was false when the path was recorded.
    await knownBug("s2-visible-1", async () => {
      await expect(page.getByText("Cart (1)", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s3", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
    await expect(page.getByText("Sencha (50 g) is in your cart.", { exact: true })).toBeVisible(); // s3-visible-1
  });
  await test.step("s4", async () => {
    await page.getByTestId("cart-link").click();
  });
  await test.step("s5", async () => {
    await page.getByRole("link", { name: "Checkout", exact: true }).click();
  });
  await test.step("s6: Wants to check the bag size", async () => {
    await page.goBack();
    await expect(page.getByText("Sencha, 50 g", { exact: true })).toBeVisible(); // s6-visible-1
  });
});
