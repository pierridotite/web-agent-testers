import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { devices } from "@playwright/test";
import { sourceOf } from "../plugins/web-agent-testers/scripts/a11y.ts";
import { compileToPlaywright, deviceEngine, hashInTest } from "../plugins/web-agent-testers/scripts/compile.ts";
import { frameSelector, hashTrace, isKey, keyParts, parseTrace } from "../plugins/web-agent-testers/scripts/trace.ts";

const examples = readdirSync("examples/traces").map((f) => JSON.parse(readFileSync(`examples/traces/${f}`, "utf8")));

const minimal = (steps: unknown[], extra: Record<string, unknown> = {}) => ({
  schema: "ecr.trace/0",
  id: "t-1",
  adapter: { id: "web-playwright" },
  persona: { id: "t", profile: "p", goal: "g" },
  steps,
  provenance: { exploredAt: "2026-12-09T12:00:00Z" },
  ...extra,
});

test("L1: the same trace compiles to the same bytes", () => {
  for (const trace of examples) {
    assert.equal(compileToPlaywright(trace).content, compileToPlaywright(structuredClone(trace)).content);
  }
});

test("the examples match their checked-in tests", () => {
  for (const trace of examples) {
    const compiled = compileToPlaywright(trace);
    assert.equal(readFileSync(`examples/tests/${compiled.path}`, "utf8"), compiled.content);
    assert.equal(hashInTest(compiled.content), hashTrace(parseTrace(trace)));
  }
});

test("L3: each step maps to its own range of the test, in order", () => {
  for (const trace of examples) {
    const compiled = compileToPlaywright(trace);
    const lines = compiled.content.split("\n");
    assert.deepEqual(compiled.sourceMap.map((r) => r.stepId), trace.steps.map((s: { id: string }) => s.id));
    let previous = 0;
    for (const range of compiled.sourceMap) {
      assert.ok(range.startLine > previous && range.endLine >= range.startLine && range.endLine <= lines.length);
      assert.match(lines[range.startLine - 1] as string, new RegExp(`test\\.step\\("${range.stepId}`));
      previous = range.endLine;
    }
  }
});

test("L7: a secret is written by name and read from the environment", () => {
  const trace = minimal(
    [
      { id: "s1", action: { kind: "goto", path: "/login" } },
      { id: "s2", action: { kind: "fill", target: { label: "Password" }, text: { param: "PASSWORD" } } },
    ],
    { params: [{ name: "PASSWORD", secret: true }] },
  );
  const content = compileToPlaywright(trace).content;
  assert.match(content, /fill\(param\("PASSWORD"\)\)/);
  assert.match(content, /process\.env\[name\]/);
});

test("a one-time code is typed from a command run at replay, never stored", () => {
  const steps = [
    { id: "s1", action: { kind: "goto", path: "/signin" } },
    { id: "s2", action: { kind: "fill", target: { label: "Code" }, text: { param: "CODE_COMMAND" } } },
  ];
  const content = compileToPlaywright(minimal(steps, { params: [{ name: "CODE_COMMAND", secret: true, command: true }] })).content;
  assert.ok(content.includes('await typeCode(page.getByLabel("Code", { exact: true }), "CODE_COMMAND");'));
  assert.match(content, /^import \{ execSync \} from "node:child_process";\nimport \{ test, expect, devices, type Locator \} from "@playwright\/test";$/m);
  // The helper waits for the field (the site sends the code first), then runs the command from the environment
  assert.match(content, /await field\.waitFor\(\);\n {2}const command = param\(name\);/);
  assert.match(content, /execSync\(command, /);
  // Without a command, the test is the same as before: no helper, no other import
  const plain = compileToPlaywright(minimal(steps, { params: [{ name: "CODE_COMMAND", secret: true }] })).content;
  assert.ok(!plain.includes("typeCode") && !plain.includes("child_process") && plain.includes('.fill(param("CODE_COMMAND"));'));

  // A command is only the text of a fill: anywhere else, the test would use the command itself
  const elsewhere = [{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "select", target: { label: "A" }, option: { param: "CODE_COMMAND" } } }];
  assert.throws(() => compileToPlaywright(minimal(elsewhere, { params: [{ name: "CODE_COMMAND", command: true }] })), /parameter CODE_COMMAND is a command: it can only be the text of a fill/);
  assert.throws(() => compileToPlaywright(minimal(steps, { params: [{ name: "CODE_COMMAND", command: "yes" }] })), /command is true or false/);
});

test("a known bug is checked without stopping the path", () => {
  const content = compileToPlaywright(examples.find((t) => t.id === "nadia-buy-assam")).content;
  assert.match(content, /await knownBug\("s3-visible-2", async \(\) => \{\n\s+await expect\(page\.getByText\("Cart \(1\)", \{ exact: true \}\)\)\.toBeVisible\(\{ timeout: 2000 \}\);/);
  assert.match(content, /type: "known bug"/);
});

test("every check compiles to a Playwright assertion", () => {
  const content = compileToPlaywright(
    minimal([
      {
        id: "s1",
        action: { kind: "goto", path: "/a?b=1" },
        checkpoints: [
          { id: "o1", check: { kind: "url", path: "/a?b=1" } },
          { id: "o2", check: { kind: "title", text: "A" } },
          { id: "o3", check: { kind: "notVisible", target: { role: "dialog" } } },
          { id: "o4", check: { kind: "visible", target: { testId: "x", nth: 2 } } },
        ],
      },
    ]),
  ).content;
  assert.ok(content.includes(String.raw`await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/a\?b=1(#.*)?$/);`));
  assert.ok(content.includes('await expect(page).toHaveTitle("A");'));
  assert.ok(content.includes('await expect(page.getByRole("dialog").filter({ visible: true })).toHaveCount(0);'));
  assert.ok(content.includes('await expect(page.getByTestId("x").nth(2)).toBeVisible();'));
});

test("a bad trace is refused with the place and the reason", () => {
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "click", target: { text: "A" } } }])), /first step opens a page/);
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "https://x.dev/" } }])), /a path starts with "\/"/);
  assert.throws(
    () => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "fill", target: { label: "A" }, text: { param: "X" } } }])),
    /parameter X is used but not declared/,
  );
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s1", action: { kind: "back" } }])), /used twice/);
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }], { invariants: [{ id: "i", check: { kind: "title", text: "A" }, observed: "failed" }] })), /invariant cannot be recorded as a bug/);
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/", extra: 1 } }])), /unknown field "extra"/);
});

test("the persona's engine is written only when it is not the device's own", () => {
  const use = (context: Record<string, unknown>) =>
    compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }], { persona: { id: "t", profile: "p", goal: "g", context } })).content;
  assert.ok(use({ device: "Desktop Chrome", browser: "firefox" }).includes('  ...devices["Desktop Chrome"],\n  defaultBrowserType: "firefox",\n'));
  assert.ok(use({ device: "iPhone SE", browser: "chromium" }).includes('  ...devices["iPhone SE"],\n  defaultBrowserType: "chromium",\n'));
  for (const context of [{ device: "Desktop Firefox", browser: "firefox" }, { device: "Desktop Firefox" }, { device: "iPhone SE", browser: "webkit" }]) {
    assert.ok(!use(context).includes("defaultBrowserType"), JSON.stringify(context));
  }
  assert.throws(() => use({ device: "Desktop Chrome", browser: "opera" }), /trace\.persona\.context: browser is "chromium", "webkit" or "firefox"/);
});

test("the compiler knows the engine Playwright opens each of its devices in", () => {
  for (const [name, device] of Object.entries(devices)) assert.equal(deviceEngine(name), device.defaultBrowserType, name);
});

test("a tab step points page to another tab, waiting for it, with no sleep", () => {
  const compiled = compileToPlaywright(
    minimal([
      { id: "s1", action: { kind: "goto", path: "/help.html" } },
      { id: "s2", action: { kind: "click", target: { role: "link", name: "Terms" } } },
      { id: "s3", action: { kind: "switchTab", tab: 2 } },
      { id: "s4", action: { kind: "closeTab" }, checkpoints: [{ id: "o1", check: { kind: "title", text: "Help" } }] },
    ]),
  );
  const content = compiled.content;
  assert.ok(content.includes('import { test, expect, devices, type BrowserContext, type Page } from "@playwright/test";'));
  assert.ok(content.includes("async ({ page, context }) => {"));
  assert.ok(content.includes("await expect.poll(() => context.pages().length, { message: `tab ${n} should be open` }).toBeGreaterThanOrEqual(n);"));
  assert.ok(!/waitForTimeout|setTimeout/.test(content), "no fixed sleep");
  assert.ok(content.includes('  await test.step("s3", async () => {\n    page = await tab(context, 2);\n  });'));
  // L3: the two lines of a close stay in the range of their step, before its checks
  const lines = content.split("\n");
  const close = compiled.sourceMap.find((r) => r.stepId === "s4");
  assert.deepEqual(lines.slice((close?.startLine ?? 0) - 1, close?.endLine), [
    '  await test.step("s4", async () => {',
    "    await page.close();",
    "    page = await tab(context, 1);",
    '    await expect(page).toHaveTitle("Help"); // o1',
    "  });",
  ]);
});

test("a step after which the site closes the tab waits for the close, and Playwright's closed error does not fail it", () => {
  const steps = [
    { id: "s1", action: { kind: "goto", path: "/help.html" } },
    { id: "s2", action: { kind: "click", target: { role: "button", name: "Chat" } } },
    { id: "s3", action: { kind: "switchTab", tab: 2 } },
    { id: "s4", action: { kind: "click", target: { role: "button", name: "Send" } } },
    { id: "s5", action: { kind: "switchTab", tab: 1, closed: true }, checkpoints: [{ id: "o1", check: { kind: "visible", target: { text: "Thanks" } } }] },
  ];
  const compiled = compileToPlaywright(minimal(steps, { invariants: [{ id: "i1", check: { kind: "title", text: "Help" } }] }));
  const lines = compiled.content.split("\n");
  const range = (id: string) => {
    const r = compiled.sourceMap.find((s) => s.stepId === id);
    return lines.slice((r?.startLine ?? 0) - 1, r?.endLine);
  };
  // The invariant is not checked in the tab that is closing, only in the tab the path goes on in
  assert.deepEqual(range("s4"), [
    '  await test.step("s4", async () => {',
    "    await closesTab(page, async () => {",
    '      await page.getByRole("button", { name: "Send", exact: true }).click();',
    "    });",
    "  });",
  ]);
  assert.deepEqual(range("s5").slice(0, 2), ['  await test.step("s5", async () => {', "    page = await tab(context, 1);"]);
  assert.ok(range("s5").some((l) => l.includes("// i1")));
  assert.ok(compiled.content.includes('if (!/closed/i.test(error.message)) throw error;'));
  assert.ok(compiled.content.includes('await expect.poll(() => page.isClosed(), { message: "the site should close this tab" }).toBe(true);'));
  // Without a closed tab, no helper
  assert.ok(!compileToPlaywright(minimal(steps.slice(0, 3))).content.includes("closesTab"));
  for (const closed of [false, "yes", 1]) {
    assert.throws(() => compileToPlaywright(minimal([steps[0], { id: "s2", action: { kind: "switchTab", tab: 1, closed } }])), /closed is true/);
  }
});

test("a path with no tab step compiles as before: no context, no tab helper", () => {
  for (const trace of examples.filter((t) => !t.steps.some((s: { action: { kind: string } }) => /Tab$/.test(s.action.kind)))) {
    const content = compileToPlaywright(trace).content;
    // An accessibility check adds its own types (Locator, Page), never the browser context
    assert.match(content, /^import \{ test, expect, devices(, type Locator)?(, type Page)? \} from "@playwright\/test";$/m);
    assert.ok(content.includes("async ({ page }) => {"));
    assert.ok(!content.includes("function tab("));
  }
});

test("a keyboard path: the focus is a check", () => {
  const content = compileToPlaywright(
    minimal([
      { id: "s1", action: { kind: "goto", path: "/" } },
      { id: "s2", action: { kind: "press", key: "Tab" } },
      {
        id: "s3",
        action: { kind: "press", key: "Shift+Tab" },
        checkpoints: [
          { id: "o1", check: { kind: "focused", target: { role: "link", name: "Home" } } },
          { id: "o2", check: { kind: "focused", target: { label: "Email" } }, observed: "failed" },
        ],
      },
    ]),
  ).content;
  assert.ok(content.includes('    await page.keyboard.press("Shift+Tab");\n    await expect(page.getByRole("link", { name: "Home", exact: true })).toBeFocused(); // o1\n'));
  assert.ok(content.includes('      await expect(page.getByLabel("Email", { exact: true })).toBeFocused({ timeout: 2000 });'));
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" }, checkpoints: [{ id: "o1", check: { kind: "focused" } }] }])), /check\.target: expected an object/);
});

test("a bad tab step is refused with the reason", () => {
  const open = { id: "s1", action: { kind: "goto", path: "/" } };
  for (const tab of [0, -1, 1.5, "2", undefined]) {
    assert.throws(() => compileToPlaywright(minimal([open, { id: "s2", action: { kind: "switchTab", tab } }])), /tab is a number from 1/);
  }
  assert.throws(() => compileToPlaywright(minimal([open, { id: "s2", action: { kind: "closeTab", tab: 2 } }])), /unknown field "tab"/);
});

test("a target in an iframe compiles to a locator chain through each frame", () => {
  const content = compileToPlaywright(
    minimal([
      { id: "s1", action: { kind: "goto", path: "/gift.html" } },
      { id: "s2", action: { kind: "fill", target: { label: "Amount", frame: [{ title: "Gift card" }] }, text: "25" } },
      { id: "s3", action: { kind: "click", target: { text: "Hi", frame: [{ name: "chat" }, { nth: 1 }] } } },
      {
        id: "s4",
        action: { kind: "click", target: { role: "button", name: "Go", nth: 2, frame: [{ title: "Ad", nth: 1 }] } },
        checkpoints: [{ id: "o1", check: { kind: "notVisible", target: { text: "Sent", frame: [{ title: "Gift card" }] } } }],
      },
    ]),
  ).content;
  assert.ok(content.includes(`await page.frameLocator("iframe[title='Gift card']").getByLabel("Amount", { exact: true }).fill("25");`));
  assert.ok(content.includes(`await page.frameLocator("iframe[name='chat']").locator("iframe").nth(1).contentFrame().getByText("Hi", { exact: true }).click();`));
  assert.ok(content.includes(`await page.locator("iframe[title='Ad']").nth(1).contentFrame().getByRole("button", { name: "Go", exact: true }).nth(2).click();`));
  assert.ok(content.includes(`await expect(page.frameLocator("iframe[title='Gift card']").getByText("Sent", { exact: true }).filter({ visible: true })).toHaveCount(0); // o1`));
});

test("an iframe title cannot break out of its CSS string or its JavaScript string", () => {
  assert.equal(frameSelector({ title: "Tom's \\ card" }), String.raw`iframe[title='Tom\'s \\ card']`);
  assert.equal(frameSelector({ name: "a\nb" }), String.raw`iframe[name='a\a b']`);
  assert.equal(frameSelector({ nth: 0 }), "iframe");
  const content = compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "click", target: { text: "A", frame: [{ title: `"); process.exit(1); ("` }] } } }])).content;
  assert.ok(content.includes(String.raw`page.frameLocator("iframe[title='\"); process.exit(1); (\"']")`));
});

test("a bad frame is refused with the reason", () => {
  const click = (frame: unknown) => minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "click", target: { text: "A", frame } } }]);
  assert.throws(() => compileToPlaywright(click([])), /frame is a list of iframes from the outermost/);
  assert.throws(() => compileToPlaywright(click({ title: "A" })), /frame is a list of iframes from the outermost/);
  assert.throws(() => compileToPlaywright(click([{}])), /an iframe is found by its "title", its "name", or its position "nth"/);
  assert.throws(() => compileToPlaywright(click([{ src: "a.html" }])), /an iframe is found by its "title"/);
  assert.throws(() => compileToPlaywright(click([{ title: "" }])), /title must be a non-empty string/);
  assert.throws(() => compileToPlaywright(click([{ title: "A", name: "b" }])), /unknown field "name"/);
  assert.throws(() => compileToPlaywright(click([{ nth: -1 }])), /nth must be an integer from 0/);
});

test("a key is a named key or one character, after modifiers, as Playwright splits it", () => {
  assert.deepEqual(keyParts("Shift+Tab"), ["Shift", "Tab"]);
  assert.deepEqual(keyParts("Control++"), ["Control", "+"]);
  assert.deepEqual(keyParts("+"), ["+"]);
  for (const key of ["Enter", "Tab", "Space", "Shift+Tab", "ControlOrMeta+a", "Alt+ArrowDown", "Shift+Alt+End", "A", "/", "Control++", "~"]) {
    assert.ok(isKey(key), key);
  }
  // Playwright's keyboard.press knows no "é"; a modifier alone or twice, or a key that is not one, is refused
  for (const key of ["", " ", "é", "F5", "Delete", "Shift", "Shift+Shift+a", "Shift+Space+x", "Hyper+a", "a+", "Tab+Shift", 13]) {
    assert.ok(!isKey(key), String(key));
  }
});

test("a key combination compiles to keyboard.press, and a key that is not one is refused", () => {
  const press = (key: unknown) => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "press", key } }])).content;
  assert.ok(press("Shift+Tab").includes('await page.keyboard.press("Shift+Tab");'));
  assert.ok(press("ControlOrMeta+a").includes('await page.keyboard.press("ControlOrMeta+a");'));
  assert.ok(press('"').includes(String.raw`await page.keyboard.press("\"");`));
  assert.throws(() => press("Shift+Shift+a"), /unknown key "Shift\+Shift\+a": a key is Enter, .* or one character of a US keyboard/);
});

test("an upload gives files of the fixtures folder, found from the test file", () => {
  const content = compileToPlaywright(
    minimal([
      { id: "s1", action: { kind: "goto", path: "/photo.html" } },
      { id: "s2", action: { kind: "upload", target: { text: "Choose a photo" }, files: ["tea photo.png"] } },
      { id: "s3", action: { kind: "upload", target: { label: "Receipts", frame: [{ title: "Claims" }] }, files: ["receipts/may.pdf", "receipts/june.pdf"] } },
    ]),
  ).content;
  assert.ok(content.includes('import { test, expect, devices } from "@playwright/test";\nimport { dirname, join } from "node:path";\n'));
  assert.ok(content.includes('  return join(dirname(test.info().file), "..", "fixtures", name);'));
  assert.ok(content.includes('await page.getByText("Choose a photo", { exact: true }).setInputFiles(fixture("tea photo.png"));'));
  assert.ok(content.includes(`await page.frameLocator("iframe[title='Claims']").getByLabel("Receipts", { exact: true }).setInputFiles([fixture("receipts/may.pdf"), fixture("receipts/june.pdf")]);`));
  // A path with no upload needs neither the import nor the helper
  for (const trace of examples.filter((t) => !t.steps.some((s: { action: { kind: string } }) => s.action.kind === "upload"))) {
    assert.ok(!/node:path|function fixture\(/.test(compileToPlaywright(trace).content));
  }
});

test("an upload cannot name a file outside the fixtures folder", () => {
  const upload = (files: unknown) => minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "upload", target: { text: "Photo" }, files } }]);
  assert.throws(() => compileToPlaywright(upload([])), /files is a list of files of the fixtures folder/);
  assert.throws(() => compileToPlaywright(upload("a.png")), /files is a list of files of the fixtures folder/);
  for (const file of ["/etc/passwd", "C:/Users/a.png", "c:a.png", "~/a.png", "a\\b.png", "\\\\server\\a.png"]) {
    assert.throws(() => compileToPlaywright(upload([file])), /is not a path in the fixtures folder: give a path relative to it/, file);
  }
  for (const file of ["../a.png", "a/../../b.png", "./a.png", "a//b.png", "a/", "a\nb.png"]) {
    assert.throws(() => compileToPlaywright(upload([file])), /leaves the fixtures folder or has an empty part/, file);
  }
  assert.throws(() => compileToPlaywright(upload([""])), /a file is named by its path in the fixtures folder/);
  assert.throws(() => compileToPlaywright(upload([{ param: "FILE" }])), /a file is named by its path in the fixtures folder/);
  // A name cannot break out of its string either
  const content = compileToPlaywright(upload(['a"); process.exit(1); ("'])).content;
  assert.ok(content.includes(String.raw`fixture("a\"); process.exit(1); (\"")`));
});

test("a drag compiles to dragTo, from one target to the other", () => {
  const content = compileToPlaywright(
    minimal([
      { id: "s1", action: { kind: "goto", path: "/rank.html" } },
      { id: "s2", action: { kind: "drag", target: { text: "Assam" }, to: { text: "Rooibos", nth: 1 } } },
      { id: "s3", action: { kind: "drag", target: { testId: "card-3", frame: [{ title: "Board" }] }, to: { role: "listitem", name: "Done", frame: [{ title: "Board" }] } } },
    ]),
  ).content;
  assert.ok(content.includes('    await page.getByText("Assam", { exact: true }).dragTo(page.getByText("Rooibos", { exact: true }).nth(1));\n'));
  assert.ok(content.includes(`    await page.frameLocator("iframe[title='Board']").getByTestId("card-3").dragTo(page.frameLocator("iframe[title='Board']").getByRole("listitem", { name: "Done", exact: true }));\n`));
});

test("a bad drag is refused with the reason", () => {
  const drag = (action: Record<string, unknown>) => minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "drag", target: { text: "A" }, ...action } }]);
  assert.throws(() => compileToPlaywright(drag({})), /a drag needs "to", the target it is dropped on/);
  assert.throws(() => compileToPlaywright(drag({ to: "B" })), /steps\[1\]\.action\.to: expected an object/);
  assert.throws(() => compileToPlaywright(drag({ to: { css: ".b" } })), /steps\[1\]\.action\.to: a target has testId, role, label, placeholder or text/);
  assert.throws(() => compileToPlaywright(drag({ to: { text: "B" }, offset: 3 })), /unknown field "offset"/);
});

test("a text cannot break out of its string", () => {
  const content = compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "click", target: { text: '"); process.exit(1); ("' } } }])).content;
  assert.ok(content.includes(String.raw`page.getByText("\"); process.exit(1); (\"", { exact: true })`));
});

test("a dialog answer is planned before the action that opens it, and its message is checked", () => {
  const content = compileToPlaywright(
    minimal(
      [
        { id: "s1", action: { kind: "goto", path: "/order" } },
        { id: "s2", action: { kind: "dialog", answer: "accept" } },
        { id: "s3", action: { kind: "click", target: { role: "button", name: "Checkout" } }, checkpoints: [{ id: "o1", check: { kind: "dialog", message: "Subtotal: 29.45 EUR" } }] },
        { id: "s4", action: { kind: "dialog", answer: "dismiss" } },
        { id: "s5", action: { kind: "dialog", answer: "accept", text: "For Ann" } },
        { id: "s6", action: { kind: "dialog", answer: "accept", text: "" } },
        { id: "s7", action: { kind: "dialog", answer: "accept", text: { param: "NOTE" } } },
        { id: "s8", action: { kind: "click", target: { text: "Gift" } }, checkpoints: [{ id: "o2", check: { kind: "dialog", message: "Saved" }, observed: "failed" }] },
      ],
      { params: [{ name: "NOTE" }] },
    ),
  ).content;
  assert.ok(content.includes('import { test, expect, devices, type Dialog, type Page } from "@playwright/test";'));
  assert.ok(content.includes("function answerNextDialog(page: Page, answer: (dialog: Dialog) => Promise<void>): void {"));
  assert.ok(content.includes('  await test.step("s2", async () => {\n    answerNextDialog(page, (dialog) => dialog.accept());\n  });'));
  assert.ok(content.includes('    await expect.poll(() => lastDialog(page)).toBe("Subtotal: 29.45 EUR"); // o1'));
  assert.ok(content.includes("answerNextDialog(page, (dialog) => dialog.dismiss());"));
  assert.ok(content.includes('answerNextDialog(page, (dialog) => dialog.accept("For Ann"));'));
  assert.ok(content.includes('answerNextDialog(page, (dialog) => dialog.accept(""));'));
  assert.ok(content.includes('answerNextDialog(page, (dialog) => dialog.accept(param("NOTE")));'));
  assert.ok(content.includes('await expect.poll(() => lastDialog(page), { timeout: 2000 }).toBe("Saved");'));
  assert.ok(content.includes("async ({ page }) => {"), "no browser context: a dialog stays in its page");
  assert.ok(!/waitForTimeout|setTimeout/.test(content), "no fixed sleep");
});

test("a path with no dialog compiles as before: no dialog helper", () => {
  for (const trace of examples) assert.ok(!compileToPlaywright(trace).content.includes("answerNextDialog"));
});

test("the answer to a dialog the first page opens comes before it; a bad dialog step is refused", () => {
  const open = { id: "s2", action: { kind: "goto", path: "/" } };
  const first = compileToPlaywright(minimal([{ id: "s1", action: { kind: "dialog", answer: "accept" } }, open])).content;
  assert.ok(first.indexOf("answerNextDialog(page, (dialog) => dialog.accept());") < first.indexOf("await page.goto("));
  assert.throws(() => compileToPlaywright(minimal([{ id: "s1", action: { kind: "dialog", answer: "accept" } }])), /first step opens a page \(goto\), after the answers to the dialogs it opens/);
  const step = (action: unknown) => minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action }]);
  assert.throws(() => compileToPlaywright(step({ kind: "dialog", answer: "ok" })), /answer is "accept" \(OK, or Leave\) or "dismiss"/);
  assert.throws(() => compileToPlaywright(step({ kind: "dialog", answer: "dismiss", text: "x" })), /only "accept" types a text/);
  assert.throws(() => compileToPlaywright(step({ kind: "dialog", answer: "accept", text: 3 })), /text/);
  assert.throws(() => compileToPlaywright(step({ kind: "dialog", answer: "accept", message: "x" })), /unknown field "message"/);
  const check = (c: unknown) => minimal([{ id: "s1", action: { kind: "goto", path: "/" }, checkpoints: [{ id: "o1", check: c }] }]);
  assert.throws(() => compileToPlaywright(check({ kind: "dialog" })), /message/);
  assert.throws(() => compileToPlaywright(check({ kind: "dialog", message: "x", text: "y" })), /unknown field "text"/);
});

test("a scroll over an element scrolls the box it is in; the page scrolls sideways too", () => {
  const content = compileToPlaywright(
    minimal([
      { id: "s1", action: { kind: "goto", path: "/editor" } },
      { id: "s2", action: { kind: "scroll", direction: "down", target: { role: "heading", name: "Edit a post" } } },
      { id: "s3", action: { kind: "scroll", direction: "right", target: { role: "button", name: "Bold", frame: [{ title: "Editor" }] } } },
      { id: "s4", action: { kind: "scroll", direction: "left" } },
      { id: "s5", action: { kind: "scroll", direction: "right" } },
      { id: "s6", action: { kind: "scroll", direction: "up" } },
    ]),
  ).content;
  assert.ok(content.includes('import { test, expect, devices, type Locator } from "@playwright/test";'));
  assert.ok(content.includes('async function scrollArea(target: Locator, direction: "up" | "down" | "left" | "right"): Promise<void> {'));
  assert.ok(content.includes('    await scrollArea(page.getByRole("heading", { name: "Edit a post", exact: true }), "down");'));
  assert.ok(content.includes(`    await scrollArea(page.frameLocator("iframe[title='Editor']").getByRole("button", { name: "Bold", exact: true }), "right");`));
  assert.ok(content.includes("    await page.evaluate(() => window.scrollBy(-Math.round(window.innerWidth * 0.6), 0));"));
  assert.ok(content.includes("    await page.evaluate(() => window.scrollBy(Math.round(window.innerWidth * 0.6), 0));"));
  assert.ok(content.includes("    await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));"), "the page scrolls up as before");
  assert.ok(!/waitForTimeout|setTimeout|mouse\.wheel/.test(content));
  for (const trace of examples) assert.ok(!compileToPlaywright(trace).content.includes("scrollArea"), "a path that scrolls only the page has no helper");
  const step = (action: unknown) => minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action }]);
  assert.throws(() => compileToPlaywright(step({ kind: "scroll", direction: "sideways" })), /direction is "up", "down", "left" or "right"/);
  assert.throws(() => compileToPlaywright(step({ kind: "scroll", direction: "down", target: {} })), /target/);
  assert.throws(() => compileToPlaywright(step({ kind: "scroll", direction: "down", by: 100 })), /unknown field "by"/);
});

test("an accessibility check compiles to expect.poll on a measure the test carries, written once", () => {
  const button = { role: "button", name: "Subscribe" };
  const content = compileToPlaywright(
    minimal(
      [
        {
          id: "s1",
          action: { kind: "goto", path: "/" },
          checkpoints: [
            { id: "o1", check: { kind: "targetSize", target: button } },
            { id: "o2", check: { kind: "accessibleName", target: { role: "textbox", name: "Email" } }, observed: "failed" },
            { id: "o3", check: { kind: "textContrast", target: { text: "8 EUR", frame: [{ title: "Card" }] } } },
            { id: "o4", check: { kind: "zoom" } },
            { id: "o5", check: { kind: "reducedMotion" } },
            { id: "o6", check: { kind: "reducedMotion", target: { text: "News" } } },
          ],
        },
        { id: "s2", action: { kind: "click", target: button }, checkpoints: [{ id: "o7", check: { kind: "targetSize", target: button } }] },
      ],
      { invariants: [{ id: "i1", check: { kind: "zoom" } }] },
    ),
  ).content;
  assert.ok(content.includes('import { test, expect, devices, type Locator, type Page } from "@playwright/test";'));
  assert.ok(content.includes('    await expect.poll(() => problems(page.getByRole("button", { name: "Subscribe", exact: true }), targetSize)).toEqual([]); // o1'));
  assert.ok(content.includes('      await expect.poll(() => problems(page.getByRole("textbox", { name: "Email", exact: true }), accessibleName), { timeout: 2000 }).toEqual([]);'));
  assert.ok(content.includes(`    await expect.poll(() => problems(page.frameLocator("iframe[title='Card']").getByText("8 EUR", { exact: true }), textContrast)).toEqual([]); // o3`));
  assert.ok(content.includes("    await expect.poll(() => problemsAtZoom(page)).toEqual([]); // o4"));
  assert.ok(content.includes("    await expect.poll(() => problemsWithReducedMotion(page)).toEqual([]); // o5"));
  assert.ok(content.includes('    await expect.poll(() => problemsWithReducedMotion(page, page.getByText("News", { exact: true }))).toEqual([]); // o6'));
  // Each helper and each measure once, the measures after the test, as the a11y.ts source
  const declarations = ["async function problems(", "async function problemsAtZoom(", "async function problemsWithReducedMotion(", "interface Measure {", "function targetSize("];
  for (const d of [...declarations, "function accessibleName(", "function textContrast(", "async function zoomLayout(", "async function motion("]) {
    assert.equal(content.split(`\n${d}`).length, 2, d);
  }
  assert.ok(content.indexOf("\nfunction targetSize(") > content.indexOf('\ntest("t: g"'));
  assert.ok(content.includes(`\n${sourceOf("textContrast")}\n`));
  assert.ok(content.endsWith("}\n"));
});

test("a test carries only the measures its checks use", () => {
  const open = (check: unknown) => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" }, checkpoints: [{ id: "o1", check }] }])).content;
  const size = open({ kind: "targetSize", target: { text: "Go" } });
  assert.ok(size.includes('import { test, expect, devices, type Locator } from "@playwright/test";'));
  assert.ok(size.includes("\nfunction targetSize(") && !/function (accessibleName|textContrast|zoomLayout|motion)\(|problemsAtZoom|problemsWithReducedMotion/.test(size));
  const zoom = open({ kind: "zoom" });
  assert.ok(zoom.includes('import { test, expect, devices, type Page } from "@playwright/test";'));
  assert.ok(zoom.includes("\nasync function zoomLayout(") && !/async function problems\(|function targetSize\(/.test(zoom));
  // A path with tabs imports Page already
  const tabs = compileToPlaywright(
    minimal([{ id: "s1", action: { kind: "goto", path: "/" } }, { id: "s2", action: { kind: "switchTab", tab: 1 }, checkpoints: [{ id: "o1", check: { kind: "reducedMotion" } }] }]),
  ).content;
  assert.ok(tabs.includes('import { test, expect, devices, type BrowserContext, type Page } from "@playwright/test";'));
});

test("a bad accessibility check is refused with the reason", () => {
  const open = (check: unknown) => () => compileToPlaywright(minimal([{ id: "s1", action: { kind: "goto", path: "/" }, checkpoints: [{ id: "o1", check }] }]));
  assert.throws(open({ kind: "targetSize" }), /checkpoints\[0\]\.check\.target: expected an object/);
  assert.throws(open({ kind: "textContrast", target: { text: "" } }), /expected a non-empty text/);
  assert.throws(open({ kind: "zoom", target: { text: "A" } }), /unknown field "target"/);
  assert.throws(open({ kind: "reducedMotion", target: { css: ".ticker" } }), /a target has testId, role, label, placeholder or text/);
  assert.throws(open({ kind: "contrast", target: { text: "A" } }), /unknown check "contrast"/);
});
