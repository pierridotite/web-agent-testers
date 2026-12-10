// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-sign-in-with-a-code
// Trace hash: sha256:50eafeaed2ba47d8310debb064ac4e5db64c8df473e89b014c7625c0393ce3d8
// Do not edit by hand. Change the trace and compile again.
// Run: REGULAR_EMAIL=... REGULAR_PASSWORD=... REGULAR_CODE_COMMAND=... BASE_URL=https://your.site npx playwright test <this file>
import { execSync } from "node:child_process";
import { test, expect, devices, type Locator } from "@playwright/test";

test.use({
  ...devices["iPhone SE"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

/** A value given at replay time, never stored in the test. */
function param(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`Set ${name} to replay this test`);
  return value;
}

/**
 * Types a one-time code. Once the site asks for it, the command in the variable `name` prints it
 * (from a test mailbox, say). It runs again every half second, for up to 15 s, until it prints one.
 */
async function typeCode(field: Locator, name: string): Promise<void> {
  await field.waitFor();
  const command = param(name);
  for (let tries = 0; tries < 30; tries++) {
    try {
      const code = execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 10000 }).trim();
      if (code) return await field.fill(code);
    } catch {
      // no code yet: the site may still be sending it
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The command in ${name} printed no code in 15 s: run it in a terminal to see why`);
}

test("tom: Find out what the site offers and how to get in touch, in under two minutes.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/signin.html");
  });
  await test.step("s2: Signs in to reorder his usual tea", async () => {
    await page.getByRole("textbox", { name: "Email", exact: true }).fill(param("REGULAR_EMAIL"));
  });
  await test.step("s3", async () => {
    await page.getByLabel("Password", { exact: true }).fill(param("REGULAR_PASSWORD"));
  });
  await test.step("s4", async () => {
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  });
  await test.step("s5: Copies the code from the email", async () => {
    await typeCode(page.getByRole("textbox", { name: "Code", exact: true }), "REGULAR_CODE_COMMAND");
  });
  await test.step("s6", async () => {
    await page.getByRole("button", { name: "Check the code", exact: true }).click();
    await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible(); // s6-visible-1
    await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/account\.html(#.*)?$/); // s6-url-2
  });
});
