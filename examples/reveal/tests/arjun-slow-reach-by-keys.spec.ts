// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: arjun-slow-reach-by-keys
// Trace hash: sha256:953e24bad7f38ddf748c3c8706d56875bb106a883930fe99fc0e7123a5e46c00
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Galaxy S24"],
  locale: "en-IN",
  contrast: "more",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8107",
});

test("arjun: Reach the main action of the site as fast as possible and report what slows him down.", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/demo.html");
  });
  await test.step("s2", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s3", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s4", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s5", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s6", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s7", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s8", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s9", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s10", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s11", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s12", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s13", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s14", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s15", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s16", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s17", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s18", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s19", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s20", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s21", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s22", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s23", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s24", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s25", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s26", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s27", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s28", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s29", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s30", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s31", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s32", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s33", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s34", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s35", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s36", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s37", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s38", async () => {
    await page.keyboard.press("Space");
  });
  await test.step("s39", async () => {
    await page.keyboard.press("Space");
  });
});
