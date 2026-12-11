// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-add-to-cart
// Trace hash: sha256:6c31ba19246fad0cb5e86f8b2870e615721c17c9aa5252d5664503a4a39b6159
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["iPhone SE"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4409",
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

test("tom: Find out what the site offers and how to get in touch, in under two minutes.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Takes the first tea, no time to compare", async () => {
    await page.getByRole("button", { name: "Add Sencha to cart", exact: true }).click();
    // Known bug s2-visible-1: this check was false when the path was recorded.
    await knownBug("s2-visible-1", async () => {
      await expect(page.getByText("Cart (1)", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s3: Nothing changed on screen: checks the cart", async () => {
    await page.getByTestId("cart-link").click();
    await expect(page.getByText("Sencha, 50 g", { exact: true })).toBeVisible(); // s3-visible-1
  });
});
