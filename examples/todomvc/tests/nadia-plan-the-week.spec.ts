// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-plan-the-week
// Trace hash: sha256:ec3b1aa6d0465448eb50508acb43f5cf06cb31ff64fba2db373068535dc795eb
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8080",
});

test("nadia: Plan her week: add tasks, tick the done ones, remove the ones she drops", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/examples/react/dist/");
  });
  await test.step("s2: Writes down a task for this week", async () => {
    await page.getByTestId("text-input").fill("Pay the electricity bill");
  });
  await test.step("s3: Saves the task", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s4: Writes down a task for this week", async () => {
    await page.getByTestId("text-input").fill("Call the accountant");
  });
  await test.step("s5: Saves the task", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s6: Writes down a task for this week", async () => {
    await page.getByTestId("text-input").fill("Book train to Lyon");
  });
  await test.step("s7: Saves the task", async () => {
    await page.keyboard.press("Enter");
    await expect(page.getByText("3 items left!", { exact: true })).toBeVisible(); // s7-visible-1
  });
  await test.step("s8: The bill is paid, she ticks it", async () => {
    await page.getByTestId("todo-item-toggle").nth(0).check();
    await expect(page.getByText("2 items left!", { exact: true })).toBeVisible(); // s8-visible-1
  });
  await test.step("s9: Shows only what is left to do", async () => {
    await page.getByRole("link", { name: "Active", exact: true }).click();
    await expect(page.getByText("Pay the electricity bill", { exact: true }).filter({ visible: true })).toHaveCount(0); // s9-notVisible-1
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/examples\/react\/dist\/#\/active$/); // s9-url-2
  });
});
