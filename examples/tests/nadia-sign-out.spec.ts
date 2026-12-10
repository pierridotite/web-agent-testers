// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-sign-out
// Trace hash: sha256:b87afdc5be0954a1afba38873b33e58aa73ea718e41cc27e01541d063c4922f2
// Do not edit by hand. Change the trace and compile again.
// Run: SHOP_EMAIL=... SHOP_PASSWORD=... BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

/** A value given at replay time, never stored in the test. */
function param(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`Set ${name} to replay this test`);
  return value;
}

test("nadia: Understand what the site offers and its price, then do the main action end to end.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: Looks for a way to sign in, at the bottom of the page", async () => {
    await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
  });
  await test.step("s3", async () => {
    await page.getByRole("link", { name: "Sign in", exact: true }).click();
  });
  await test.step("s4", async () => {
    await page.getByRole("textbox", { name: "Email", exact: true }).fill(param("SHOP_EMAIL"));
  });
  await test.step("s5", async () => {
    await page.getByLabel("Password", { exact: true }).fill(param("SHOP_PASSWORD"));
  });
  await test.step("s6", async () => {
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible(); // s6-visible-1
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/account\.html(#.*)?$/); // s6-url-2
  });
  await test.step("s7: Open the site, signed in", async () => {
    await page.goto("/account.html");
  });
  await test.step("s8: Done for today, on a shared computer", async () => {
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.getByText("You are not signed in.", { exact: true })).toBeVisible(); // s8-visible-1
    await expect(page.getByText("Sign out", { exact: true }).filter({ visible: true })).toHaveCount(0); // s8-notVisible-2
  });
});
