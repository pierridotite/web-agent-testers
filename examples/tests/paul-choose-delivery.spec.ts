// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: paul-choose-delivery
// Trace hash: sha256:20e59f5374402242fc6d11f2a4b8200ef7bb8ac06867b7d8850d0cded6e8b9e1
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Safari"],
  locale: "en-US",
  colorScheme: "dark",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

test("paul: Reach and finish the main action with the keyboard alone, noting where focus gets lost.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/delivery.html");
  });
  await test.step("s2: Starts from the top of the page with Tab", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s4: Reaches the delivery day", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s5: Types the day he wants, a Thursday", async () => {
    await page.getByLabel("Delivery day", { exact: true }).fill("2026-12-24");
  });
  await test.step("s6: Picks a morning slot", async () => {
    await page.getByRole("combobox", { name: "Time slot", exact: true }).selectOption({ label: "10:00 - 12:00" });
  });
  await test.step("s7: Leaves a note for the driver", async () => {
    await page.getByRole("textbox", { name: "Note for the driver", exact: true }).fill("Please ring twice");
  });
  await test.step("s8: Goes back to the gift wrap box he passed", async () => {
    await page.keyboard.press("Shift+Tab");
  });
  await test.step("s9: Ticks gift wrap with the space bar", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s10", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s11: Reaches the confirm button", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s12: Confirms with Enter", async () => {
    await page.keyboard.press("Enter");
    await expect(page.getByText("Delivery on Thursday 24 December 2026, 10:00 - 12:00, gift-wrapped.", { exact: true })).toBeVisible(); // s12-visible-1
  });
});
