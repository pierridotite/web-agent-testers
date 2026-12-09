import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { devices } from "@playwright/test";
import { engineOf, personaError, personaProblems } from "../plugins/web-agent-testers/scripts/personas.ts";

const bundled = JSON.parse(readFileSync("plugins/web-agent-testers/personas.json", "utf8")) as { id: string; device: string }[];
const ok = { id: "x", profile: "A visitor", goal: "Use the site", device: "Desktop Chrome" };

test("the personas that come with the plugin are fine", () => {
  for (const persona of bundled) assert.equal(personaError(persona, devices), undefined, persona.id);
});

test("a persona runs on its browser, or on the engine of its device", () => {
  assert.equal(engineOf({ device: "Desktop Chrome" }), "chromium");
  assert.equal(engineOf({ device: "Desktop Safari" }), "webkit");
  assert.equal(engineOf({ device: "iPhone SE" }), "webkit");
  assert.equal(engineOf({ device: "Desktop Firefox" }), "firefox");
  assert.equal(engineOf({ device: "Desktop Chrome", browser: "firefox" }), "firefox");
  assert.equal(engineOf({ device: "iPhone SE", browser: "chromium" }), "chromium");
});

test("a bad persona is refused with what to fix", () => {
  const error = (persona: unknown) => personaError(persona, devices) ?? "";
  assert.equal(error({ ...ok, browser: "opera" }), 'persona "x": browser is "chromium", "webkit" or "firefox"');
  assert.match(error({ ...ok, device: "iPhone 99" }), /^persona "x": unknown device "iPhone 99": use a Playwright device name/);
  assert.match(error({ ...ok, id: "Nadia" }), /needs an id of lowercase letters, digits and dashes/);
  assert.match(error({ id: "x", profile: "p", device: "Desktop Chrome" }), /needs a goal, as a text/);
  assert.match(error({ ...ok, locale: "en_GB" }), /locale is a language tag/);
  assert.match(error({ ...ok, theme: "blue" }), /theme is "light" or "dark"/);
  assert.match(error({ ...ok, reduce_motion: "yes" }), /reduce_motion is true or false/);
  assert.match(error({ ...ok, broswer: "firefox" }), /unknown field "broswer"/);
  assert.match(error("nadia"), /^persona with no id: a persona is an object/);
  // every problem of a persona is in its one line
  assert.equal(personaProblems({ ...ok, theme: "blue", browser: "opera" }, devices).length, 2);
});

test("Firefox needs a desktop device, with or without Playwright's device list", () => {
  assert.equal(personaError({ ...ok, device: "Desktop Edge", browser: "firefox" }, devices), undefined);
  assert.equal(
    personaError({ ...ok, id: "tom", device: "iPhone SE", browser: "firefox" }, devices),
    'persona "tom": browser "firefox" needs a desktop device: Playwright does not support phone emulation in Firefox (use "Desktop Firefox", or another browser for iPhone SE)',
  );
  // Before "wat setup" the device list is not there: the check goes by the device's name, as Playwright names them
  for (const [name, device] of Object.entries(devices)) {
    assert.equal(personaProblems({ ...ok, device: name, browser: "firefox" }).length, device.isMobile ? 1 : 0, name);
  }
  assert.equal(personaError({ ...ok, device: "iPhone 99" }), undefined, "devices are not looked up without the list");
});
