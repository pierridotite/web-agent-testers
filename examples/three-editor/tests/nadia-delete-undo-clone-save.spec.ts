// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-delete-undo-clone-save
// Trace hash: sha256:db005c07ce08492f0f4bbc76a09303307a99b08cad08acaec6d3c03c35b48238
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8111",
});

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/editor/");
  });
  await test.step("s2", async () => {
    await page.getByRole("combobox").nth(2).selectOption({ label: "Color" });
  });
  await test.step("s3", async () => {
    await page.getByText("Add", { exact: true }).click();
  });
  await test.step("s4", async () => {
    await page.getByText("Group", { exact: true }).click();
  });
  await test.step("s5", async () => {
    await page.getByRole("textbox").nth(2).fill("Spare stand");
  });
  await test.step("s6", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s7", async () => {
    await page.getByText("Spare stand", { exact: true }).click();
  });
  await test.step("s8", async () => {
    await page.keyboard.press("Backspace");
    await expect(page.getByText("Spare stand", { exact: true }).filter({ visible: true })).toHaveCount(0); // s8-notVisible-1
  });
  await test.step("s9", async () => {
    await page.keyboard.press("ControlOrMeta+z");
    await expect(page.getByText("Spare stand", { exact: true })).toBeVisible(); // s9-visible-1
  });
  await test.step("s10", async () => {
    await page.getByText("Edit", { exact: true }).click();
  });
  await test.step("s11", async () => {
    await page.getByText("Clone", { exact: true }).click();
  });
  await test.step("s12", async () => {
    await page.getByText("File", { exact: true }).click();
  });
  await test.step("s13", async () => {
    await page.getByText("Save", { exact: true }).click();
  });
  await test.step("s14: reload to check my work was autosaved", async () => {
    await page.goto("/editor/");
    await expect(page.getByText("Background", { exact: true })).toBeVisible(); // s14-visible-1
  });
});
