// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-clear-everything
// Trace hash: sha256:eb675990596ae84f7a7d00c9802483a722dd49571489d498a76036ff90dbcb47
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8080",
});

test("arjun: Add his tasks fast, tick them all, and clear the list", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/examples/react/dist/");
  });
  await test.step("s2: Types a task fast", async () => {
    await page.getByTestId("text-input").fill("Gym");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s4: Types a task fast", async () => {
    await page.getByTestId("text-input").fill("Lab report");
  });
  await test.step("s5", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s6: Taps the arrow to tick everything at once", async () => {
    await page.getByTestId("toggle-all").check();
    await expect(page.getByText("0 items left!", { exact: true })).toBeVisible(); // s6-visible-1
  });
  await test.step("s7: Clears the done tasks (a thin 19 px high button)", async () => {
    await page.getByRole("button", { name: "Clear completed", exact: true }).click();
    await expect(page.getByText("Gym", { exact: true }).filter({ visible: true })).toHaveCount(0); // s7-notVisible-1
    await expect(page.getByText("Lab report", { exact: true }).filter({ visible: true })).toHaveCount(0); // s7-notVisible-2
  });
});
