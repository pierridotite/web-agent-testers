// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: ines-deploy-es
// Trace hash: sha256:1751357fe5875165d926e4d3ce0ac3b7968b97119320590bf51adf6a6de89c47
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
  await test.step("s2", async () => {
    await page.goto("/es/guide/getting-started");
  });
  await test.step("s3: desplegar", async () => {
    await page.getByRole("link", { name: "Despliegue", exact: true }).click();
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/es\/guide\/deploy(#.*)?$/); // s3-url-1
  });
});
