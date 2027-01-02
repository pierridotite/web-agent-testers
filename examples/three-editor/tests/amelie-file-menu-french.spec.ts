// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: amelie-file-menu-french
// Trace hash: sha256:7ab0c39541f7ed87deb93500a33abe34d08ae17d06c1ce3eae942c7f51d7e10f
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Pixel 7"],
  locale: "fr-FR",
  colorScheme: "dark",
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

test("amelie: Understand the main offer and compare the options before deciding.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/editor/");
  });
  await test.step("s2", async () => {
    await page.getByText("Fichier", { exact: true }).click();
    // Known bug s2-visible-1: this check was false when the path was recorded.
    await knownBug("s2-visible-1", async () => {
      await expect(page.getByText("Ouvrir", { exact: true })).toBeVisible({ timeout: 2000 });
    });
    // Known bug s2-visible-2: this check was false when the path was recorded.
    await knownBug("s2-visible-2", async () => {
      await expect(page.getByText("Enregistrer", { exact: true })).toBeVisible({ timeout: 2000 });
    });
    // Known bug s2-visible-3: this check was false when the path was recorded.
    await knownBug("s2-visible-3", async () => {
      await expect(page.getByText("Affichage", { exact: true })).toBeVisible({ timeout: 2000 });
    });
    await expect(page.getByText("Importer", { exact: true })).toBeVisible(); // s2-visible-4
  });
});
