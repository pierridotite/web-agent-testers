// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-read-the-terms
// Trace hash: sha256:aef71f2198b39a1648773cc003f0dc25327f54765e27d08e7d4dd488767d78d5
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices, type BrowserContext, type Page } from "@playwright/test";

test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

/** Tab n, counted from 1 in the order the tabs opened, once it is open. The steps after this one act in it. */
async function tab(context: BrowserContext, n: number): Promise<Page> {
  await expect.poll(() => context.pages().length, { message: `tab ${n} should be open` }).toBeGreaterThanOrEqual(n);
  const page = context.pages()[n - 1] as Page;
  await page.bringToFront();
  await page.waitForLoadState("domcontentloaded");
  return page;
}

/** Runs a step after which the site closes this tab, and waits until it is closed. */
async function closesTab(page: Page, step: () => Promise<void>): Promise<void> {
  await step().catch((error: Error) => {
    if (!/closed/i.test(error.message)) throw error;
  });
  await expect.poll(() => page.isClosed(), { message: "the site should close this tab" }).toBe(true);
}

test("nadia: Read the delivery terms before ordering, and ask the shop a question", async ({ page, context }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/help.html");
  });
  await test.step("s2: She reads the delivery terms before she orders", async () => {
    await page.getByRole("link", { name: "delivery terms", exact: true }).click();
  });
  await test.step("s3: The terms opened in a new tab", async () => {
    page = await tab(context, 2);
    await expect(page.getByText("Free delivery from two bags. One bag costs 4 EUR to send.", { exact: true })).toBeVisible(); // s3-visible-1
  });
  await test.step("s4: She has read them and goes back to the shop", async () => {
    await page.close();
    page = await tab(context, 1);
  });
  await test.step("s5: She has a question about the Sencha", async () => {
    await page.getByRole("button", { name: "Chat with us", exact: true }).click();
  });
  await test.step("s6: The chat opened in a small window", async () => {
    page = await tab(context, 2);
  });
  await test.step("s7: She asks it", async () => {
    await page.getByRole("textbox", { name: "Your message", exact: true }).fill("Is the Sencha from this year's harvest?");
  });
  await test.step("s8: Sends it", async () => {
    await closesTab(page, async () => {
      await page.getByRole("button", { name: "Send", exact: true }).click();
    });
  });
  await test.step("s9: The site closed tab 2: back to tab 1", async () => {
    page = await tab(context, 1);
    await expect(page.getByText("Thanks for your message. We answer by email within a day.", { exact: true })).toBeVisible(); // s9-visible-1
  });
});
