// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: amelie-read-table-slide
// Trace hash: sha256:668f955510c00f38f331426ea359584cb46641e53734bccf6bd04317f55ea008
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["Pixel 7"],
  locale: "fr-FR",
  colorScheme: "dark",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8107",
});

test("amelie: Understand the main offer and compare the options before deciding.", async ({ page }) => {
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
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s5", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s6", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s7", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s8", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s9", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s10", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s11", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s12", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s13", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s14", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s15", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s16", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s17", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s18", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s19", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s20", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s21", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s22", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s23", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s24", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s25", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s26", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s27", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s28", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s29", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s30", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s31", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s32", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s33", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s34", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s35", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s36", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s37", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s38", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s39", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s40", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s41", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s42", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s43", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s44", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s45", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s46", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s47", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s48", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s49", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s50", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s51", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s52", async () => {
    await page.keyboard.press("ArrowRight");
  });
  await test.step("s53", async () => {
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByText("Lemonade", { exact: true })).toBeVisible(); // s53-visible-1
  });
});
