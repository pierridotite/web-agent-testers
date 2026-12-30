// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-shapes-keyboard
// Trace hash: sha256:458b70eb35be6600f6a83f8006f5001e5e346286338f1a30658c19c8e80b09ec
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8110",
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
    await page.goto("/?offline=1&stealth=1");
  });
  await test.step("s2", async () => {
    await page.keyboard.press("Shift+Tab");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("Shift+Tab");
  });
  await test.step("s4", async () => {
    await page.keyboard.press("Shift+Tab");
  });
  await test.step("s5", async () => {
    await page.keyboard.press("Shift+Tab");
  });
  await test.step("s6", async () => {
    await page.keyboard.press("Shift+Tab");
  });
  await test.step("s7", async () => {
    await page.keyboard.press("Enter");
    // Known bug s7-visible-1: this check was false when the path was recorded.
    await knownBug("s7-visible-1", async () => {
      await expect(page.getByText("Tape", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
});
