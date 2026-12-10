// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-buy-assam
// Trace hash: sha256:611b213375545794e321b8ca3e0821d772ad4d282d1f3427cbb9c900a7232c0d
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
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

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: The bigger bag of Assam, to compare the price per gram", async () => {
    await page.getByRole("combobox", { name: "Bag size", exact: true }).nth(1).selectOption({ label: "100 g" });
  });
  await test.step("s3: Adds the Assam to her cart", async () => {
    await page.getByRole("button", { name: "Add Assam to cart", exact: true }).click();
    await expect(page.getByText("Assam (100 g) is in your cart.", { exact: true })).toBeVisible(); // s3-visible-1
    // Known bug s3-visible-2: this check was false when the path was recorded.
    await knownBug("s3-visible-2", async () => {
      await expect(page.getByText("Cart (1)", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s4: Goes to the cart to check the total before paying", async () => {
    await page.getByTestId("cart-link").click();
    await expect(page.getByText("Assam, 100 g", { exact: true })).toBeVisible(); // s4-visible-1
    // Known bug s4-visible-2: this check was false when the path was recorded.
    await knownBug("s4-visible-2", async () => {
      await expect(page.getByText("Total", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s5: Types her email for the receipt", async () => {
    await page.getByRole("textbox", { name: "Email for the receipt", exact: true }).fill("nadia@example.com");
  });
  await test.step("s6: Places the order, as nothing is sold on this shop", async () => {
    await page.getByRole("button", { name: "Place order", exact: true }).click();
    await expect(page.getByText("Thank you! Your order is on its way.", { exact: true })).toBeVisible(); // s6-visible-1
  });
});
