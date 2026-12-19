// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: amelie-find-onscreen-controls
// Trace hash: sha256:4e23cc649c4cb7f990d7955fd1bd8bbea159409574b6cd0a41c5c307b648a59a
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Pixel 7"],
  locale: "fr-FR",
  colorScheme: "dark",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8107",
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

test("amelie: Understand the main offer and compare the options before deciding.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/demo.html");
  });
  await test.step("s2", async () => {
    await page.keyboard.press("ArrowRight");
    // Known bug s2-visible-1: this check was false when the path was recorded.
    await knownBug("s2-visible-1", async () => {
      await expect(page.getByText("next slide", { exact: true })).toBeVisible({ timeout: 2000 });
    });
    // Known bug s2-visible-2: this check was false when the path was recorded.
    await knownBug("s2-visible-2", async () => {
      await expect(page.getByText("Next slide", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
});
