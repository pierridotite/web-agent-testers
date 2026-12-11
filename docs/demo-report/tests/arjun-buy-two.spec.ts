// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-buy-two
// Trace hash: sha256:5962d6222efcb6894f8419fddd37f3e869e1bbf853fe69a8aba5866177ef4985
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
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

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Wants two bags for the free delivery: takes a Sencha", async () => {
    await page.getByRole("button", { name: "Add Sencha to cart", exact: true }).click();
  });
  await test.step("s3: And an Assam, the second bag", async () => {
    await page.getByRole("button", { name: "Add Assam to cart", exact: true }).click();
  });
  await test.step("s4: Checks the cart for the free delivery", async () => {
    await page.getByTestId("cart-link").click();
    await expect(page.getByText("Assam, 50 g", { exact: true })).toBeVisible(); // s4-visible-1
    // Known bug s4-visible-2: this check was false when the path was recorded.
    await knownBug("s4-visible-2", async () => {
      await expect(page.getByText("Free delivery", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
});
