// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-buy-assam
// Trace hash: sha256:0b49a6675aa86f05490edc1d42b3e8867af3a28c6257ed0ada839c9a84308d69
// Do not edit by hand. Change the trace and compile again.
// Run: EMAIL=... BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://shop.test",
});

/** A value given at replay time, never stored in the test. */
function param(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`Set ${name} to replay this test`);
  return value;
}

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
  await test.step("s2: She reads about the Assam before buying", async () => {
    await page.getByRole("link", { name: "Assam", exact: true }).click();
  });
  await test.step("s3: the bigger bag", async () => {
    await page.getByRole("combobox", { name: "Bag size", exact: true }).selectOption({ label: "100 g" });
  });
  await test.step("s4", async () => {
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await expect(page.getByText("Assam (100 g) is in your cart.", { exact: true })).toBeVisible(); // s4-visible-1
    // Known bug s4-visible-2: this check was false when the path was recorded.
    await knownBug("s4-visible-2", async () => {
      await expect(page.getByText("Cart (1)", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s5: Goes to the cart to pay", async () => {
    await page.getByTestId("cart-link").click();
  });
  await test.step("s6", async () => {
    await page.getByRole("link", { name: "Checkout", exact: true }).click();
  });
  await test.step("s7: Types her email for the receipt", async () => {
    await page.getByRole("textbox", { name: "Email for the receipt", exact: true }).fill(param("EMAIL"));
  });
  await test.step("s8", async () => {
    await page.getByRole("button", { name: "Place order", exact: true }).click();
    await expect(page.getByText("Thank you! Your order is on its way.", { exact: true })).toBeVisible(); // s8-visible-1
  });
});
