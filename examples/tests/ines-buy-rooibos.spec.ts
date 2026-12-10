// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: ines-buy-rooibos
// Trace hash: sha256:7aac8aaad9f2f23c9b97d9a6fd60d721b2f49c72e807b8c0cc83e366ff732e6a
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Firefox"],
  locale: "es-ES",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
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

test("ines: Do the main action end to end, and report anything that looks broken or does not respond in Firefox.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: She wants the big bag of rooibos", async () => {
    await page.getByRole("combobox", { name: "Bag size", exact: true }).nth(2).selectOption({ label: "100 g" });
  });
  await test.step("s3: Adds the rooibos to her cart", async () => {
    await page.getByRole("button", { name: "Add Rooibos to cart", exact: true }).click();
    await expect(page.getByText("Rooibos (100 g) is in your cart.", { exact: true })).toBeVisible(); // s3-visible-1
    // Known bug s3-visible-2: this check was false when the path was recorded.
    await knownBug("s3-visible-2", async () => {
      await expect(page.getByText("Cart (1)", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s4: Goes to her cart to pay", async () => {
    await page.getByTestId("cart-link").click();
    await expect(page.getByText("Rooibos, 100 g", { exact: true })).toBeVisible(); // s4-visible-1
  });
  await test.step("s5: Types her email for the receipt", async () => {
    await page.getByRole("textbox", { name: "Email for the receipt", exact: true }).fill("ines@example.com");
  });
  await test.step("s6: Places the order", async () => {
    await page.getByRole("button", { name: "Place order", exact: true }).click();
    await expect(page.getByText("Thank you! Your order is on its way.", { exact: true })).toBeVisible(); // s6-visible-1
  });
});
