// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-find-contact
// Trace hash: sha256:193bfebf028c636e3c51989563981c1c1d0cce855d4b71622fca9a30741cdcf3
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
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

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: How long does delivery take?", async () => {
    await page.getByRole("link", { name: "Delivery", exact: true }).click();
  });
  await test.step("s3: She wants to call before ordering again", async () => {
    await page.getByRole("link", { name: "Contact <us>", exact: true }).click();
    // Known bug s3-visible-1: this check was false when the path was recorded.
    await knownBug("s3-visible-1", async () => {
      await expect(page.getByText("Opening hours", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
  await test.step("s4", async () => {
    await page.getByRole("link", { name: "Pebble Tea", exact: true }).click();
  });
});
