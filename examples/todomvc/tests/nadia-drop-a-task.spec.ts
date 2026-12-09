// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-drop-a-task
// Trace hash: sha256:7fc83aa8373154cb15954be414853a87ee3c7a6402a623448c88389bad78abd9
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
  await test.step("s2: Adds a task", async () => {
    await page.getByTestId("text-input").fill("Renew passport");
  });
  await test.step("s3: Saves it", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s4: She drops this one and looks for a way to remove it", async () => {
    await page.getByTestId("todo-item-label").hover();
  });
  await test.step("s5: Removes the task", async () => {
    await page.getByTestId("todo-item-button").click();
    await expect(page.getByText("Renew passport", { exact: true }).filter({ visible: true })).toHaveCount(0); // s5-notVisible-1
  });
});
