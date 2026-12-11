// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: paul-add-assam-with-keys
// Trace hash: sha256:1c80ae74685fbc3c2829e5205318948c74a190f2cc431de83a28370658f29cf5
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
    await page.goto("/");
  });
  await test.step("s2: He moves through the page with the keyboard only", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s4", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s5", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s6", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s7", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s8", async () => {
    await page.keyboard.press("Tab");
  });
  await test.step("s9: One Tab too far: he goes back to the Assam button", async () => {
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: "Add Assam to cart", exact: true })).toBeFocused(); // s9-focused-1
  });
  await test.step("s10: Adds the Assam with Enter", async () => {
    await page.keyboard.press("Enter");
    await expect(page.getByText("Assam (50 g) is in your cart.", { exact: true })).toBeVisible(); // s10-visible-1
  });
});
