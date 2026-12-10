// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: ines-create-site-es
// Trace hash: sha256:a994baa7edaae9a8e3622dcca6a31fe3364100bb90b2103638de9ae0cd491488
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Firefox"],
  locale: "es-ES",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8104",
});

test("ines: Do the main action end to end, and report anything that looks broken or does not respond in Firefox.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: cambiar idioma", async () => {
    await page.getByRole("button", { name: "Change language", exact: true }).click();
  });
  await test.step("s3", async () => {
    await page.getByRole("link", { name: "Español", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/es\/(#.*)?$/); // s3-url-1
  });
  await test.step("s4: crear un sitio", async () => {
    await page.getByRole("link", { name: "Iniciar", exact: true }).click();
    await expect(page).toHaveTitle("Iniciando | VitePress"); // s4-title-1
  });
});
