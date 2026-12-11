// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: amelie-share-a-photo
// Trace hash: sha256:cb0fd7032cdb608724d062840ebe9687d0be39a6707194899de214644a71e3e2
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";
import { dirname, join } from "node:path";

test.use({
  ...devices["Pixel 7"],
  locale: "fr-FR",
  colorScheme: "dark",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

/** A file of the fixtures folder, the folder next to the one this test is in. */
function fixture(name: string): string {
  return join(dirname(test.info().file), "..", "fixtures", name);
}

test("amelie: Share a photo of her tea with the shop, with one hand on her phone", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/photo.html");
  });
  await test.step("s2: She picks the photo of her morning tea", async () => {
    await page.getByText("Choose a photo", { exact: true }).setInputFiles(fixture("tea-photo.png"));
    await expect(page.getByText("Chosen: tea-photo.png (24 x 24 pixels)", { exact: true })).toBeVisible(); // s2-visible-1
  });
  await test.step("s3: A few words in French", async () => {
    await page.getByRole("textbox", { name: "A few words about it", exact: true }).fill("Mon thé vert du matin");
  });
  await test.step("s4: She sends it", async () => {
    await page.getByRole("button", { name: "Send the photo", exact: true }).click();
    await expect(page.getByText("Thanks, tea-photo.png is sent. We may show it here next month.", { exact: true })).toBeVisible(); // s4-visible-1
  });
});
