// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-rank-teas
// Trace hash: sha256:d21a9ebeb4220c624d4810b9d0040f1b03c264e5058f2a53ae001a27df644b2b
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

test("nadia: Rank the teas from the one she likes best, and save her ranking", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/rank.html");
  });
  await test.step("s2: Sencha is her favourite: she puts it first", async () => {
    await page.getByText("Sencha", { exact: true }).dragTo(page.getByText("Assam", { exact: true }));
  });
  await test.step("s3: She likes Earl Grey more than Rooibos", async () => {
    await page.getByText("Earl Grey", { exact: true }).dragTo(page.getByText("Rooibos", { exact: true }));
  });
  await test.step("s4: She saves it", async () => {
    await page.getByRole("button", { name: "Save my ranking", exact: true }).click();
    await expect(page.getByText("Your ranking is saved: 1. Sencha, 2. Assam, 3. Earl Grey, 4. Rooibos.", { exact: true })).toBeVisible(); // s4-visible-1
  });
});
