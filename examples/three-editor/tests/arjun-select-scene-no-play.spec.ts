// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-select-scene-no-play
// Trace hash: sha256:6e54129724d40ff1db119649620e772d64bca57847c671c433d27e0550175c76
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8111",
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
    await page.goto("/editor/");
  });
  await test.step("s2", async () => {
    await page.getByText("Scene", { exact: true }).nth(1).click();
    // Known bug s2-visible-1: this check was false when the path was recorded.
    await knownBug("s2-visible-1", async () => {
      await expect(page.getByText("Play", { exact: true })).toBeVisible({ timeout: 2000 });
    });
  });
});
