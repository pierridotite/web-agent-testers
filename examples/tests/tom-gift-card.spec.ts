// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-gift-card
// Trace hash: sha256:566b9f668dadb21a258a3f1d4bfcfe91ae2ddc80d3475f3ffd18ba7c52cb8b53
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["iPhone SE"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

test("tom: Send a gift card to a friend, in under two minutes", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/gift.html");
  });
  await test.step("s2: He picks the middle amount", async () => {
    await page.frameLocator("iframe[title='Gift card']").getByRole("combobox", { name: "Amount", exact: true }).selectOption({ label: "25 EUR" });
  });
  await test.step("s3: His friend's email", async () => {
    await page.frameLocator("iframe[title='Gift card']").getByRole("textbox", { name: "Their email", exact: true }).fill("sam@example.com");
  });
  await test.step("s4: Adds the gift card", async () => {
    await page.frameLocator("iframe[title='Gift card']").getByRole("button", { name: "Add the gift card to the cart", exact: true }).click();
    await expect(page.frameLocator("iframe[title='Gift card']").getByText("A gift card of 25 EUR is in your cart.", { exact: true })).toBeVisible(); // s4-visible-1
  });
  await test.step("s5: He checks his cart", async () => {
    await page.getByTestId("cart-link").click();
    await expect(page.getByText("Gift card, 25 EUR", { exact: true })).toBeVisible(); // s5-visible-1
  });
});
