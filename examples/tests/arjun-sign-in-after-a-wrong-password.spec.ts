// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-sign-in-after-a-wrong-password
// Trace hash: sha256:de8620798185000034f630daa14f439ad6a02991d21e3b36fa4378b3c244bc83
// Do not edit by hand. Change the trace and compile again.
// Run: SHOP_EMAIL=... SHOP_PASSWORD=... BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

/** A value given at replay time, never stored in the test. */
function param(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`Set ${name} to replay this test`);
  return value;
}

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/signin.html");
  });
  await test.step("s2", async () => {
    await page.getByRole("textbox", { name: "Email", exact: true }).fill(param("SHOP_EMAIL"));
  });
  await test.step("s3: Types the password he uses everywhere", async () => {
    await page.getByLabel("Password", { exact: true }).fill("letmein");
  });
  await test.step("s4", async () => {
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Wrong email or password.", { exact: true })).toBeVisible(); // s4-visible-1
  });
  await test.step("s5: Tries the password he made for this shop", async () => {
    await page.getByLabel("Password", { exact: true }).fill(param("SHOP_PASSWORD"));
  });
  await test.step("s6", async () => {
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible(); // s6-visible-1
    await expect(page.getByText("Wrong email or password.", { exact: true }).filter({ visible: true })).toHaveCount(0); // s6-notVisible-2
  });
});
