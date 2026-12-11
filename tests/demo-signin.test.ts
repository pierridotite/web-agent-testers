// The demo shop's sign-in, in a real browser: made-up accounts checked in the page, a cookie for
// the session, and a one-time code read from the demo server's test mailbox.
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, type Browser, type Page } from "@playwright/test";
import { serveDemo } from "./serve-demo.ts";

// The made-up accounts of demo-site/account.js
const SAM = { email: "sam+tea@example.test", password: "Plum tea/42" };
const ROBIN = { email: "robin@example.test", password: "Rooibos+7 evenings" };
let server: Server;
let browser: Browser;
let url = "";

before(async () => {
  server = await serveDemo(0);
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function signIn(page: Page, account: { email: string; password: string }): Promise<void> {
  await page.goto(`${url}signin.html`);
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** The newest unread message of the test mailbox, or the status when there is none. */
async function latest(): Promise<{ to: string; text: string; code: string } | number> {
  const response = await fetch(`${url}test-mailbox/latest`);
  if (!response.ok) return response.status;
  const message = (await response.json()) as { to: string; text: string };
  return { ...message, code: /\b\d{6}\b/.exec(message.text)?.[0] ?? "" };
}

test("the home page links to the sign-in at its very end", async () => {
  const page = await browser.newPage();
  await page.goto(url);
  const last = await page.evaluate(() => [...document.querySelectorAll("a, button, input, select")].at(-1)?.textContent);
  assert.equal(last, "Sign in");
  await page.close();
});

test("an account signs in, sees its address, keeps its session and signs out", async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${url}account.html`);
  await page.getByText("You are not signed in.", { exact: true }).waitFor();
  await signIn(page, SAM);
  await page.waitForURL(/account\.html$/);
  assert.equal(await page.locator("#who").textContent(), SAM.email);
  // The session is a cookie with a fixed value: a saved sign-in is the same on every run
  assert.deepEqual((await context.cookies()).map((c) => [c.name, c.value]), [["session", "demo-sam"]]);
  await page.reload();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByText("You are not signed in.", { exact: true }).waitFor();
  assert.deepEqual(await context.cookies(), []);
  await context.close();
});

test("a wrong password is refused", async () => {
  const page = await browser.newPage();
  await signIn(page, { ...SAM, password: "Plum tea/43" });
  await page.getByRole("alert").getByText("Wrong email or password.", { exact: true }).waitFor();
  assert.match(page.url(), /signin\.html$/);
  await page.close();
});

test("the account with a code: the code comes from the test mailbox and works once", async () => {
  assert.equal(await latest(), 404, "the mailbox starts empty");
  const page = await browser.newPage();
  await signIn(page, ROBIN);
  await page.getByText(`We sent a code to ${ROBIN.email}. It works once.`, { exact: true }).waitFor();
  const message = await latest();
  assert.ok(typeof message === "object");
  assert.equal(message.to, ROBIN.email);
  assert.match(message.code, /^\d{6}$/);

  const wrong = message.code === "000000" ? "111111" : "000000";
  await page.getByLabel("Code", { exact: true }).fill(wrong);
  await page.getByRole("button", { name: "Check the code", exact: true }).click();
  await page.getByText("This code is wrong or was used already.", { exact: true }).waitFor();
  await page.getByLabel("Code", { exact: true }).fill(message.code);
  await page.getByRole("button", { name: "Check the code", exact: true }).click();
  await page.waitForURL(/account\.html$/);
  assert.equal(await page.locator("#who").textContent(), ROBIN.email);
  await page.close();

  // Used once: the same code is refused
  const check = await fetch(`${url}api/check-code`, { method: "POST", body: JSON.stringify({ email: ROBIN.email, code: message.code }) });
  assert.equal(check.status, 403);
});

test("two sign-ins at the same time each read their own code", async () => {
  const pages = [await browser.newPage(), await browser.newPage()];
  for (const page of pages) {
    await signIn(page, ROBIN);
    await page.getByLabel("Code", { exact: true }).waitFor();
  }
  // Each read takes the newest message nobody read: two different codes, both good
  const codes = [await latest(), await latest()].map((m) => (typeof m === "object" ? m.code : ""));
  assert.notEqual(codes[0], codes[1]);
  for (const [i, page] of pages.entries()) {
    await page.getByLabel("Code", { exact: true }).fill(codes[i] as string);
    await page.getByRole("button", { name: "Check the code", exact: true }).click();
    await page.waitForURL(/account\.html$/);
    await page.close();
  }
  // Once every message is read, the newest again (a tester can retry after a failed command)
  const again = await latest();
  assert.equal(typeof again === "object" && again.code, codes[0]);
});
