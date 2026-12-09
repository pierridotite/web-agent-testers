// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: amelie-remove-an-item
// Trace hash: sha256:28d6a4e9030508d7cda5977736f2433c4e55d40e0bbf3527f15643dda848b107
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Pixel 7"],
  locale: "fr-FR",
  colorScheme: "dark",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8080",
});

test("amelie: Keep her shopping list for the night shift, and remove what she no longer needs", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/examples/react/dist/");
  });
  await test.step("s2: Ajoute un article à sa liste", async () => {
    await page.getByTestId("text-input").fill("Lait");
  });
  await test.step("s3: Valide", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s4: Ajoute un article à sa liste", async () => {
    await page.getByTestId("text-input").fill("Pain");
  });
  await test.step("s5: Valide", async () => {
    await page.keyboard.press("Enter");
  });
  await test.step("s6: Ajoute un article à sa liste", async () => {
    await page.getByTestId("text-input").fill("Café");
  });
  await test.step("s7: Valide", async () => {
    await page.keyboard.press("Enter");
    await expect(page.getByText("3 items left!", { exact: true })).toBeVisible(); // s7-visible-1
  });
  await test.step("s8: Touche « Pain » pour le retirer", async () => {
    await page.getByText("Pain", { exact: true }).click();
  });
  await test.step("s9: Touche la croix apparue à droite", async () => {
    await page.getByRole("button", { name: "Delete todo", exact: true }).click();
    await expect(page.getByText("Pain", { exact: true }).filter({ visible: true })).toHaveCount(0); // s9-notVisible-1
    await expect(page.getByText("2 items left!", { exact: true })).toBeVisible(); // s9-visible-2
  });
});
