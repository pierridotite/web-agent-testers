# The trace format

Each path a tester takes is saved as a trace: a JSON file in `web-agent-testers/traces/`,
in the [Explore-Compile-Replay](https://github.com/pierridotite/explore-compile-replay)
format (`ecr.trace/0`) with this plugin's vocabulary (adapter `web-playwright`).
`wat save` writes it and compiles it to a Playwright test in `web-agent-testers/tests/`;
`wat compile` does it again for traces edited by hand. Compiling needs no browser and no
model.

This page lists every target, action and check a trace can hold: its JSON, an example, and
the code the compiler writes for it. [`trace.ts`](../plugins/web-agent-testers/scripts/trace.ts)
refuses anything else, and says where and why. [`tests/docs.test.ts`](../tests/docs.test.ts)
compiles every example of this page and checks that it gives the code shown under it.

## A trace

A path of tom on an iPhone SE: open the shop, add a bag of Sencha, check the message.

```json
{
  "schema": "ecr.trace/0",
  "id": "tom-add-sencha",
  "adapter": { "id": "web-playwright", "version": "0.1.0" },
  "persona": {
    "id": "tom",
    "profile": "Plumber, 46, checks websites on an old small iPhone between jobs, has little time.",
    "goal": "Add a bag of Sencha to the cart",
    "locale": "en-GB",
    "context": { "device": "iPhone SE" }
  },
  "params": [],
  "invariants": [],
  "steps": [
    { "id": "s1", "intent": "Open the site", "action": { "kind": "goto", "path": "/" }, "checkpoints": [] },
    {
      "id": "s2",
      "intent": "He adds the first tea",
      "action": { "kind": "click", "target": { "role": "button", "name": "Add Sencha to cart" } },
      "checkpoints": [{ "id": "s2-visible-1", "check": { "kind": "visible", "target": { "text": "Sencha (50 g) is in your cart." } } }],
      "evidence": { "screen": "runs/tom/002.png" }
    }
  ],
  "evidence": { "origin": "http://127.0.0.1:4173" },
  "provenance": { "exploredAt": "2026-12-10T09:00:00.000Z", "agent": "web-agent-testers (Claude Code)" }
}
```

```ts
// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: tom-add-sencha
// Trace hash: sha256:96daf54ee54226a0f61cf8667c2329134d6da7ef01e8ff8774198be80a975834
// Do not edit by hand. Change the trace and compile again.
// Run: BASE_URL=https://your.site npx playwright test <this file>
import { test, expect, devices } from "@playwright/test";

test.use({
  ...devices["iPhone SE"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});

test("tom: Add a bag of Sencha to the cart", async ({ page }) => {
  await test.step("s1: Open the site", async () => {
    await page.goto("/");
  });
  await test.step("s2: He adds the first tea", async () => {
    await page.getByRole("button", { name: "Add Sencha to cart", exact: true }).click();
    await expect(page.getByText("Sencha (50 g) is in your cart.", { exact: true })).toBeVisible(); // s2-visible-1
  });
});
```

| Field | What it holds |
|---|---|
| `schema` | `"ecr.trace/0"` |
| `id` | The name of the path: letters, digits, `.`, `_` and `-`. The test is `<id>.spec.ts` |
| `adapter` | `{ "id": "web-playwright" }`, and the `version` of the plugin that wrote it |
| `persona` | `id`, `profile`, `goal`, an optional `locale`, and its `context` (below) |
| `params` | The values given when the test runs, by name: see [params and secrets](#params-and-secrets) |
| `invariants` | Checks that must hold after every step: see [known bugs and invariants](#known-bugs-and-invariants) |
| `steps` | What the tester did, in order. The first step opens a page (`goto`) |
| `evidence` | `origin`: the address the path was recorded on. The test runs there unless `BASE_URL` is set |
| `provenance` | `exploredAt`, a date, and who explored: `agent`, `model` |

The persona's `context` sets up the browser of the test:

| Field | In the test |
|---|---|
| `device` | `...devices["iPhone SE"]`, a [Playwright device](https://playwright.dev/docs/emulation#devices). `"Desktop Chrome"` when there is none |
| `browser` | `defaultBrowserType: "firefox"`, only when it is not the device's own engine. One of `chromium`, `webkit`, `firefox` |
| `theme` | `colorScheme: "dark"` or `"light"` |
| `reduceMotion` | `reducedMotion: "reduce"` when `true` |
| `increaseContrast` | `contrast: "more"` when `true` |

## Steps

```json
{
  "id": "s2",
  "intent": "He adds the first tea",
  "action": { "kind": "click", "target": { "role": "button", "name": "Add Sencha to cart" } },
  "checkpoints": [{ "id": "s2-visible-1", "check": { "kind": "visible", "target": { "text": "Sencha (50 g) is in your cart." } } }],
  "evidence": { "screen": "runs/tom/002.png" }
}
```

- `id` is unique in the trace. Each step compiles to one `test.step` block, named after its
  id and its intent, and the compiler's source map gives its lines (ECR law L3).
- `intent` says in plain words why the persona did it. The test uses it as a title only.
- `action` is one of the [actions](#actions).
- `checkpoints` are [checks](#checks) that must hold right after the action.
- `evidence` is what was seen while exploring, such as the screenshot. It is not compiled.

## Targets

A target says how a step finds an element. The recorder writes the first of these that
finds exactly the element the tester chose, checked on the live page: a test id, a role and
a name, a label, a placeholder, a text, a role alone. Each example below shows the locator
the target compiles to.

### By test id

```json
{ "testId": "cart-link" }
```

```ts
page.getByTestId("cart-link")
```

### By role and name

```json
{ "role": "button", "name": "Add Sencha to cart" }
```

```ts
page.getByRole("button", { name: "Add Sencha to cart", exact: true })
```

The name can be left out:

```json
{ "role": "checkbox" }
```

```ts
page.getByRole("checkbox")
```

The role is one of `button`, `link`, `textbox`, `searchbox`, `checkbox`, `radio`, `combobox`,
`listbox`, `option`, `switch`, `tab`, `menuitem`, `menuitemcheckbox`, `menuitemradio`,
`slider`, `spinbutton`, `heading`, `img`, `dialog`, `alert`, `navigation`, `region`, `row`,
`cell`, `treeitem`, `status`, `banner`, `main`, `contentinfo`, `form`, `list`, `listitem`.
A file field is a `button`, for browsers and for Playwright alike.

### By label, placeholder or text

```json
{ "label": "Email for the receipt" }
```

```ts
page.getByLabel("Email for the receipt", { exact: true })
```

```json
{ "placeholder": "you@example.com" }
```

```ts
page.getByPlaceholder("you@example.com", { exact: true })
```

```json
{ "text": "Your ranking is saved." }
```

```ts
page.getByText("Your ranking is saved.", { exact: true })
```

A name, a label, a placeholder and a text are matched whole and with their case
(`exact: true`).

### One of several: `nth`

```json
{ "role": "combobox", "name": "Bag size", "nth": 1 }
```

```ts
page.getByRole("combobox", { name: "Bag size", exact: true }).nth(1)
```

`nth` counts from 0, in page order. The recorder writes it only when no target finds the
element alone.

A check on a text that is on the page several times, such as a heading and its link in a
sidebar (`wat expect visible "GitHub Pages"`), checks one of them: the one on the tester's
screen, else the first visible one. Its `nth` is kept, so that the test checks the same one:

```json
{ "kind": "visible", "target": { "text": "GitHub Pages", "nth": 1 } }
```

```ts
await expect(page.getByText("GitHub Pages", { exact: true }).nth(1)).toBeVisible();
```

### In an iframe: `frame`

A target of an element inside an iframe lists the iframes it is in, from the outermost.
Each one is found by its `title` (the name a screen reader gives it), else by its `name`,
else by its position `nth` among the iframes of its page. `nth` next to a title or a name
picks one of the iframes that have it.

```json
{ "role": "combobox", "name": "Amount", "frame": [{ "title": "Gift card" }] }
```

```ts
page.frameLocator("iframe[title='Gift card']").getByRole("combobox", { name: "Amount", exact: true })
```

```json
{ "text": "Pay", "frame": [{ "name": "checkout" }, { "nth": 1 }] }
```

```ts
page.frameLocator("iframe[name='checkout']").locator("iframe").nth(1).contentFrame().getByText("Pay", { exact: true })
```

```json
{ "role": "button", "name": "Close", "frame": [{ "title": "Offer", "nth": 1 }] }
```

```ts
page.locator("iframe[title='Offer']").nth(1).contentFrame().getByRole("button", { name: "Close", exact: true })
```

The recorder lists the elements of the iframes from the page's own origin. An iframe from
another origin is noted on the screen, not entered.

### A text given when the test runs

A name, a label, a placeholder or a text can be `{ "param": "NAME" }`, a value read from the
environment when the test runs: see [params and secrets](#params-and-secrets).

```json
{ "role": "link", "name": { "param": "ACCOUNT_NAME" } }
```

```ts
page.getByRole("link", { name: param("ACCOUNT_NAME"), exact: true })
```

## Actions

Each example shows the lines the action writes in its step.

### goto

```json
{ "kind": "goto", "path": "/cart.html" }
```

```ts
await page.goto("/cart.html");
```

The path starts with `/`. The address of the site comes from `BASE_URL` when the test runs,
else from `evidence.origin`.

### click and hover

```json
{ "kind": "click", "target": { "role": "button", "name": "Place order" } }
```

```ts
await page.getByRole("button", { name: "Place order", exact: true }).click();
```

```json
{ "kind": "hover", "target": { "text": "Assam" } }
```

```ts
await page.getByText("Assam", { exact: true }).hover();
```

### fill

```json
{ "kind": "fill", "target": { "role": "textbox", "name": "Email for the receipt" }, "text": "nadia@example.com" }
```

```ts
await page.getByRole("textbox", { name: "Email for the receipt", exact: true }).fill("nadia@example.com");
```

`"text": ""` empties the field, and `{ "param": "EMAIL" }` types a value given when the test
runs.

### select

```json
{ "kind": "select", "target": { "role": "combobox", "name": "Bag size" }, "option": "100 g" }
```

```ts
await page.getByRole("combobox", { name: "Bag size", exact: true }).selectOption({ label: "100 g" });
```

The option is found by its text.

### check and uncheck

```json
{ "kind": "check", "target": { "label": "Gift wrap" } }
```

```ts
await page.getByLabel("Gift wrap", { exact: true }).check();
```

```json
{ "kind": "uncheck", "target": { "label": "Send me the newsletter" } }
```

```ts
await page.getByLabel("Send me the newsletter", { exact: true }).uncheck();
```

### upload

```json
{ "kind": "upload", "target": { "text": "Choose a photo" }, "files": ["tea-photo.png"] }
```

```ts
await page.getByText("Choose a photo", { exact: true }).setInputFiles(fixture("tea-photo.png"));
```

```json
{ "kind": "upload", "target": { "label": "Receipts" }, "files": ["receipts/may.pdf", "receipts/june.pdf"] }
```

```ts
await page.getByLabel("Receipts", { exact: true }).setInputFiles([fixture("receipts/may.pdf"), fixture("receipts/june.pdf")]);
```

`wat upload N <file>` records it. `files` names one or more files of the fixtures folder, the
folder next to the tests folder (`web-agent-testers/fixtures/` for `web-agent-testers/tests/`),
by their path in it, with `/` between folders. A path cannot leave that folder: an absolute
path, a drive letter, a backslash, `~`, `.`, `..` and empty parts are refused. The trace keeps
the names only. The test reads the files when it runs, from the folder next to its own:

```ts
import { dirname, join } from "node:path";

/** A file of the fixtures folder, the folder next to the one this test is in. */
function fixture(name: string): string {
  return join(dirname(test.info().file), "..", "fixtures", name);
}
```

The target can be the file field or its label: Playwright gives the files set on a label to
the field it labels. Sites often hide the field behind a styled label.

### drag

```json
{ "kind": "drag", "target": { "text": "Sencha" }, "to": { "text": "Assam" } }
```

```ts
await page.getByText("Sencha", { exact: true }).dragTo(page.getByText("Assam", { exact: true }));
```

`wat drag N M` records it. It drags `target` with the mouse and drops it on the middle of
`to`. The screen list marks the elements a page made draggable (`draggable="true"`).

### press

```json
{ "kind": "press", "key": "Enter" }
```

```ts
await page.keyboard.press("Enter");
```

```json
{ "kind": "press", "key": "Shift+Tab" }
```

```ts
await page.keyboard.press("Shift+Tab");
```

The key goes to the element that has the focus. It is one of `Enter`, `Escape`, `Tab`,
`Backspace`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Space`, `Home`, `End`,
`PageUp`, `PageDown`, or one character of a US keyboard (`a`, `/`), after modifiers if
needed, each once: `Shift`, `Control`, `Alt`, `Meta`, `ControlOrMeta`. `wat press` writes
`ControlOrMeta` instead of `Meta`: it is Cmd on a Mac and Ctrl elsewhere, so the test
replays on every system. Text goes in with `fill`.

### scroll

```json
{ "kind": "scroll", "direction": "down" }
```

```ts
await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));
```

```json
{ "kind": "scroll", "direction": "up" }
```

```ts
await page.evaluate(() => window.scrollBy(0, -Math.round(window.innerHeight * 0.6)));
```

```json
{ "kind": "scroll", "direction": "right" }
```

```ts
await page.evaluate(() => window.scrollBy(Math.round(window.innerWidth * 0.6), 0));
```

It scrolls by 60% of the height of the window, or of its width for `left` and `right`.

With a target, it scrolls as a mouse wheel or a swipe over that element does: the nearest
box around it (the element first) that can still scroll that way, such as a form in a pane
or a toolbar that scrolls sideways, else the page. It scrolls by 60% of that box.

```json
{ "kind": "scroll", "direction": "down", "target": { "label": "Body" } }
```

```ts
await scrollArea(page.getByLabel("Body", { exact: true }), "down");
```

`wat scroll down N` records it for the box element N is in. The test does not use the
mouse wheel, which Playwright does not have on a phone in WebKit. The helper is declared
only when a scroll has a target:

```ts
/** Scrolls as a mouse wheel or a swipe over the element does: the nearest box around it (itself first) that can still scroll that way, else the page. */
async function scrollArea(target: Locator, direction: "up" | "down" | "left" | "right"): Promise<void> {
```

### back

```json
{ "kind": "back" }
```

```ts
await page.goBack();
```

### switchTab and closeTab

```json
{ "kind": "switchTab", "tab": 2 }
```

```ts
page = await tab(context, 2);
```

```json
{ "kind": "closeTab" }
```

```ts
await page.close();
page = await tab(context, 1);
```

`wat tab N` and `wat close` record them. Tabs are counted from 1, in the order they opened,
among the tabs still open. After `switchTab` the next steps act in that tab; after
`closeTab` they act in tab 1. When the site closes the tab the tester is in (a popup that
closes itself once sent), the recorder writes a `switchTab` to tab 1 with `"closed": true`:

```json
{ "kind": "switchTab", "tab": 1, "closed": true }
```

The step before it, the click that sends, is then compiled inside `closesTab`. Playwright
can report the tab as closed before the click returns (it did in 3 of 40 replays on
Firefox), so that error does not fail the step, and the test waits until the tab is really
closed. The invariants are checked in the next tab, not in the one that closes:

```ts
/** Runs a step after which the site closes this tab, and waits until it is closed. */
async function closesTab(page: Page, step: () => Promise<void>): Promise<void> {
  await step().catch((error: Error) => {
    if (!/closed/i.test(error.message)) throw error;
  });
  await expect.poll(() => page.isClosed(), { message: "the site should close this tab" }).toBe(true);
}
```

The test waits for each tab, with no fixed pause:

```ts
/** Tab n, counted from 1 in the order the tabs opened, once it is open. The steps after this one act in it. */
async function tab(context: BrowserContext, n: number): Promise<Page> {
  await expect.poll(() => context.pages().length, { message: `tab ${n} should be open` }).toBeGreaterThanOrEqual(n);
  const page = context.pages()[n - 1] as Page;
  await page.bringToFront();
  await page.waitForLoadState("domcontentloaded");
  return page;
}
```

### dialog

The answer to the next browser dialog the page opens: an alert, a confirmation, a prompt,
or the question a page asks before it is left. `accept` is OK (or Leave), `dismiss` is
Cancel (or Stay), and `text` is what is typed in a prompt before OK (`""` leaves it empty).

```json
{ "kind": "dialog", "answer": "accept" }
```

```ts
answerNextDialog(page, (dialog) => dialog.accept());
```

```json
{ "kind": "dialog", "answer": "accept", "text": "Mia" }
```

```ts
answerNextDialog(page, (dialog) => dialog.accept("Mia"));
```

```json
{ "kind": "dialog", "answer": "dismiss" }
```

```ts
answerNextDialog(page, (dialog) => dialog.dismiss());
```

`wat dialog accept ["text"]` and `wat dialog dismiss` record it. The step comes before the
action that opens the dialog, because that action does not end while the dialog waits: the
answer must be ready first. Several answers in a row answer the next dialogs in that order,
and the answers to the dialogs a page opens while it loads come before the first `goto`.
Without an answer, Playwright would dismiss every dialog by itself. The test declares the
helper only when the trace has a dialog:

```ts
/** The answers the tester gave to the dialogs still to come, in order, and what the last dialog said. */
type Dialogs = { answers: ((dialog: Dialog) => Promise<void>)[]; last?: string };
const dialogs = new WeakMap<Page, Dialogs>();
```

## Checks

A check is kept in an oracle, with an id (see [below](#known-bugs-and-invariants)). Each
example shows the line the check writes.

### visible

```json
{ "kind": "visible", "target": { "text": "Thank you! Your order is on its way." } }
```

```ts
await expect(page.getByText("Thank you! Your order is on its way.", { exact: true })).toBeVisible();
```

### notVisible

```json
{ "kind": "notVisible", "target": { "text": "Loading" } }
```

```ts
await expect(page.getByText("Loading", { exact: true }).filter({ visible: true })).toHaveCount(0);
```

It holds when no element the target finds is visible, and when there is none.

### url

```json
{ "kind": "url", "path": "/cart.html" }
```

```ts
await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/cart\.html(#.*)?$/);
```

The address of the site is left out, so that the test runs on any address. A path with a
hash must match it; a path without one matches any hash:

```json
{ "kind": "url", "path": "/#/active" }
```

```ts
await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/#\/active$/);
```

### title

```json
{ "kind": "title", "text": "Your cart - Pebble Tea" }
```

```ts
await expect(page).toHaveTitle("Your cart - Pebble Tea");
```

### dialog

```json
{ "kind": "dialog", "message": "Delete this order?" }
```

```ts
await expect.poll(() => lastDialog(page)).toBe("Delete this order?");
```

What the last dialog the page opened said, once answered, with spaces and line breaks as
single spaces, as Playwright compares texts.

### focused

```json
{ "kind": "focused", "target": { "role": "button", "name": "Add Assam to cart" } }
```

```ts
await expect(page.getByRole("button", { name: "Add Assam to cart", exact: true })).toBeFocused();
```

The element has the keyboard focus. A path with the keyboard only checks with it where a few
presses of Tab lead.

### Accessibility checks

These five checks are measured in the page, not asked of Playwright. The compiled test carries
a copy of each measure it uses (from `scripts/a11y.ts`) and polls it until it finds no
problem. A failure lists the problems found, in words.

### targetSize

```json
{ "kind": "targetSize", "target": { "role": "button", "name": "Subscribe" } }
```

```ts
await expect.poll(() => problems(page.getByRole("button", { name: "Subscribe", exact: true }), targetSize)).toEqual([]);
```

The element is at least 24 by 24 CSS px, as drawn (WCAG 2.5.8). A link inside a sentence is
left out, as WCAG does.

### accessibleName

```json
{ "kind": "accessibleName", "target": { "role": "textbox", "name": "you@example.com" } }
```

```ts
await expect.poll(() => problems(page.getByRole("textbox", { name: "you@example.com", exact: true }), accessibleName)).toEqual([]);
```

The element has a name a screen reader says (WCAG 4.1.2). A field whose only name is its
placeholder fails: the placeholder goes away as soon as the person types.

### textContrast

```json
{ "kind": "textContrast", "target": { "text": "Green, fresh, grassy. 8 EUR" } }
```

```ts
await expect.poll(() => problems(page.getByText("Green, fresh, grassy. 8 EUR", { exact: true }), textContrast)).toEqual([]);
```

The text has a contrast of at least 4.5:1 with what is drawn behind it, or 3:1 for large
text (WCAG 1.4.3).

### zoom

```json
{ "kind": "zoom" }
```

```ts
await expect.poll(() => problemsAtZoom(page)).toEqual([]);
```

The page is laid out in a viewport half as wide and half as high, as a browser zoomed to 200%
lays it out (WCAG 1.4.4 and 1.4.10). It must not scroll sideways, and no text or control may
be cut off or drawn over another text. The viewport is put back after.

### reducedMotion

```json
{ "kind": "reducedMotion" }
```

```ts
await expect.poll(() => problemsWithReducedMotion(page)).toEqual([]);
```

With `prefers-reduced-motion: reduce`, nothing on the page moves: no CSS animation or
transition, no script animation, no video and no smooth scrolling. A change of opacity or
colour is not motion. With a `target`, only that element is measured:

```json
{ "kind": "reducedMotion", "target": { "testId": "banner" } }
```

```ts
await expect.poll(() => problemsWithReducedMotion(page, page.getByTestId("banner"))).toEqual([]);
```

## Known bugs and invariants

An oracle is a check with an id. Its line ends with the id, so that a failure points back
to the trace:

```json
{ "id": "s6-visible-1", "check": { "kind": "visible", "target": { "text": "Thank you! Your order is on its way." } } }
```

```ts
await expect(page.getByText("Thank you! Your order is on its way.", { exact: true })).toBeVisible(); // s6-visible-1
```

A check that should hold and did not when the path was recorded is a known bug, with
`"observed": "failed"` (`wat bug` records it). The test reports it without stopping the
path: a `known bug` annotation while it is there, `bug fixed` once it holds.

```json
{ "id": "s3-visible-2", "check": { "kind": "visible", "target": { "text": "Cart (1)" } }, "observed": "failed" }
```

```ts
// Known bug s3-visible-2: this check was false when the path was recorded.
await knownBug("s3-visible-2", async () => {
  await expect(page.getByText("Cart (1)", { exact: true })).toBeVisible({ timeout: 2000 });
});
```

`invariants` are oracles that must hold after every step: each step block ends with them.
The recorder writes none; a trace written by hand can have some. An invariant cannot be a
known bug: a bug belongs to the step where it was seen.

## Params and secrets

A value that must not be stored (a password), or that is not the same everywhere the test
runs (the e-mail address of a test account), is given when the test runs.
`wat fill N --secret NAME` records a secret, `wat fill N --param NAME` a value that is not
secret. The trace declares the name in `params`, with `"secret": true` for a secret, and
writes `{ "param": "NAME" }` where the text goes.

```json
{ "kind": "fill", "target": { "label": "Password" }, "text": { "param": "SHOP_PASSWORD" } }
```

```ts
await page.getByLabel("Password", { exact: true }).fill(param("SHOP_PASSWORD"));
```

`param` reads the environment variable, and stops the test with `Set SHOP_PASSWORD to
replay this test` when it is not set. The value is never in the trace or in the test (ECR
law L7). A trace that uses a name it does not declare in `params` is refused.

A one-time code is declared `{ "name": "SHOP_CODE_COMMAND", "secret": true, "command": true }`:
the variable holds a command that prints the code, such as one that reads the newest message
of a test mailbox, and the value is what it prints when the step runs. Such a param is only the
`text` of a fill, which compiles to
`await typeCode(page.getByLabel("Code", { exact: true }), "SHOP_CODE_COMMAND");`.
`typeCode` waits for the field, then runs the command every half second, for up to 15 s, until
it prints something, and types it. See [security](security.md).

## Same trace, same test

- The compiler is pure: the same trace gives the same bytes (ECR law L1). It reads no file,
  no network and no model. An upload names its files; the test reads them when it runs.
- The header of the test holds the SHA-256 of the trace (of its JSON with sorted keys).
  `wat compile --check` fails when a test is not, byte for byte, what its trace compiles to.
- A helper or an import is written only when the trace needs it, so that a trace without
  these actions compiles as it did before they existed:

| In the test | When the trace has |
|---|---|
| `param(name)` | a name in `params` |
| `knownBug(id, check)` | an oracle with `"observed": "failed"` |
| `tab(context, n)`, the `context` fixture, the `BrowserContext` and `Page` types | a `switchTab` or a `closeTab` |
| `closesTab(page, step)` | a `switchTab` with `closed: true` |
| `fixture(name)`, and `dirname` and `join` from `node:path` | an `upload` |
| `typeCode(field, name)`, `execSync` from `node:child_process`, and the `Locator` type | a param with `"command": true` |

## Proposed to explore-compile-replay

Explore-Compile-Replay has no web adapter yet. The two tab actions, the `frame` field of
targets, `upload` and `drag` came with
[issue #3](https://github.com/pierridotite/web-agent-testers/issues/3). They change the
format, so they are proposed to Explore-Compile-Replay as a start of its web vocabulary.
This is the text of the proposal, to open as an issue there.

### Web vocabulary: tabs, iframes, file uploads, drag and drop

web-agent-testers compiles ECR traces (adapter `web-playwright`) to Playwright tests. To
follow paths through real sites, it added four things to its vocabulary. We propose them
for ECR's web adapter with the same shapes, so that a trace keeps its meaning from one tool
to another.

**1. Tabs: `switchTab` and `closeTab`.**

```json
{ "kind": "switchTab", "tab": 2 }
```

```json
{ "kind": "closeTab" }
```

`tab` is an integer from 1. Tabs are counted in the order they opened, among the tabs still
open. After `switchTab` the next steps act in that tab. After `closeTab` they act in tab 1,
so that a reader and a compiler never guess which tab is in front. When the site closes the
tab the tester is in (a popup that closes itself), the explorer records a `switchTab` to
tab 1 with `closed: true`, and the step before it is compiled so that the tab closing during
it is not an error. Compiled to Playwright, the test waits for the tab with `expect.poll` on
`context.pages()`, with no fixed pause (L1). The lines of each action stay in the range of
its step (L3), `closeTab` included: it closes the tab, then points to tab 1. For L6: a
patch to a tab step stays inside its range, but it changes the tab every later step acts
in. We suggest that a repair never adds, removes or changes a tab action, and leaves it to
a person.

**2. Iframes: `frame` on a target.**

```json
{ "role": "button", "name": "Pay", "frame": [{ "title": "Payment" }] }
```

```json
{ "text": "Pay", "frame": [{ "name": "checkout" }, { "title": "Card", "nth": 1 }] }
```

`frame` lists the iframes the element is in, from the outermost. Each entry is
`{ "title": string }`, `{ "name": string }` or `{ "nth": integer from 0 }`, and `nth` next
to a title or a name picks one of the iframes that have it. The title comes first: it is
what a screen reader says. The explorer checks each iframe of the list on the live page, as
it checks the element. It explores only the iframes of the page's origin; the others are
noted, not entered.

**3. File uploads: `upload`, and a fixtures folder.**

```json
{ "kind": "upload", "target": { "label": "Photo" }, "files": ["tea-photo.png"] }
```

`files` is a non-empty list of paths in a fixtures folder, the folder next to the folder of
the compiled tests, with `/` between folders. An absolute path, a drive letter, a
backslash, `~`, `.`, `..` and empty parts are refused, so that a trace never makes a replay
read a file elsewhere on the machine. The compiler writes the names and does not read the
files, so the same trace still gives the same bytes (L1); the replay reads them. A fixture
is made-up data with no secret in it, like a trace (L7). An open question: should a trace
also keep the SHA-256 of each fixture, so that a replay can tell a changed fixture from a
changed site?

**4. Drag and drop: `drag`.**

```json
{ "kind": "drag", "target": { "text": "Sencha" }, "to": { "text": "Assam" } }
```

It drags `target` and drops it on the middle of `to`. Both are ordinary targets, `nth` and
`frame` included. There is no offset: a drop on a free place (a value of a slider, a point
on a map) is not covered yet.

**Helpers.** The compiled test declares the tab helper and the fixtures helper only when
the trace uses these actions, so that the tests of older traces keep their bytes. A patch
that brings the first tab or upload action into a test also adds its helper above the
test, outside every step. ECR's locality check compares the steps only, so it passes.
Should a target rather always write its helpers?

The whole vocabulary, with the code each entry compiles to, is in
[docs/trace.md](https://github.com/pierridotite/web-agent-testers/blob/main/docs/trace.md).
