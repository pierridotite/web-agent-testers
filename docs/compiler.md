# Compiler

`wat save` writes each path as a trace, then compiles it to a Playwright test. The compiler,
[compile.ts](../plugins/web-agent-testers/scripts/compile.ts), is pure: the same trace gives
the same bytes, with no browser, no model and no network. The test needs only
`@playwright/test` to run: not the plugin, not a model.

The trace is in the format of
[Explore-Compile-Replay](https://github.com/pierridotite/explore-compile-replay)
(`ecr.trace/0`), with the actions and checks of the web listed in
[trace.ts](../plugins/web-agent-testers/scripts/trace.ts).

## An example

nadia adds a 100 g bag of Assam on the [demo shop](../demo-site/). This step of the trace
[nadia-buy-assam.trace.json](../examples/traces/nadia-buy-assam.trace.json), without its
screenshot:

```json
{
  "id": "s3",
  "action": { "kind": "click", "target": { "role": "button", "name": "Add Assam to cart" } },
  "checkpoints": [
    { "id": "s3-visible-1", "check": { "kind": "visible", "target": { "text": "Assam (100 g) is in your cart." } } },
    { "id": "s3-visible-2", "check": { "kind": "visible", "target": { "text": "Cart (1)" } }, "observed": "failed" }
  ],
  "intent": "Adds the Assam to her cart"
}
```

becomes this step of the test
[nadia-buy-assam.spec.ts](../examples/tests/nadia-buy-assam.spec.ts):

```ts
await test.step("s3: Adds the Assam to her cart", async () => {
  await page.getByRole("button", { name: "Add Assam to cart", exact: true }).click();
  await expect(page.getByText("Assam (100 g) is in your cart.", { exact: true })).toBeVisible(); // s3-visible-1
  // Known bug s3-visible-2: this check was false when the path was recorded.
  await knownBug("s3-visible-2", async () => {
    await expect(page.getByText("Cart (1)", { exact: true })).toBeVisible({ timeout: 2000 });
  });
});
```

## Locators

When the tester acts on element N, the recorder tries these locators in this order on the
live page, and keeps the first one that finds exactly that element:

| Order | Locator | In the test |
|---|---|---|
| 1 | a test id (`data-testid`) | `page.getByTestId("cart-link")` |
| 2 | a role and its accessible name | `page.getByRole("button", { name: "Place order", exact: true })` |
| 3 | a label | `page.getByLabel("Password", { exact: true })` |
| 4 | a placeholder | `page.getByPlaceholder("you@example.com", { exact: true })` |
| 5 | a visible text, up to 80 characters | `page.getByText("Subscribed", { exact: true })` |
| 6 | a role alone | `page.getByRole("checkbox")` |

A field whose only name is its placeholder is found by its placeholder first: its role and
name would hide that it has no label. When no locator finds exactly one element, the first
one that finds it is kept with its position among the matches, counted from 0: the second
"Bag size" list of the demo shop is
`page.getByRole("combobox", { name: "Bag size", exact: true }).nth(1)`. An element with none
of these is refused: a control with no name is an accessibility bug, and the tester reports it.

The action then runs through that locator, so the test replays what the tester did.

### Iframes

An element of an iframe has a `frame` in its target: the iframes it is in, from the
outermost, each found by its title, its name, or as a last resort its position among the
iframes of its page (`nth`, from 0). From
[tom-gift-card.trace.json](../examples/traces/tom-gift-card.trace.json):

```json
"target": { "role": "combobox", "name": "Amount", "frame": [{ "title": "Gift card" }] }
```

The test finds the iframe first, then the element in it, as in
[tom-gift-card.spec.ts](../examples/tests/tom-gift-card.spec.ts):

```ts
await page.frameLocator("iframe[title='Gift card']").getByRole("combobox", { name: "Amount", exact: true }).selectOption({ label: "25 EUR" });
```

An iframe found by its position is
`page.locator("iframe").nth(1).contentFrame()`. Iframes from another origin are not read, so no
target is in one ([iframes](commands.md#iframes)).

## Actions

The main ones. [The trace format](trace.md#actions) shows each action and check with the code
it compiles to, and the helpers a test gets for some of them.

| Trace | Test |
|---|---|
| `goto` | `await page.goto("/cart.html");` |
| `click` | `await <locator>.click();` |
| `hover` | `await <locator>.hover();` |
| `fill` | `await <locator>.fill("text");` |
| `select` | `await <locator>.selectOption({ label: "100 g" });` |
| `check` | `await <locator>.check();` |
| `uncheck` | `await <locator>.uncheck();` |
| `press` | `await page.keyboard.press("Shift+Tab");` |
| `scroll` | `await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));`, with a minus sign for up; with a target, `await scrollArea(<locator>, "down");` |
| `upload` | `await <locator>.setInputFiles(fixture("tea-photo.png"));` |
| `drag` | `await <locator>.dragTo(<locator>);` |
| `dialog` | `answerNextDialog(page, (dialog) => dialog.accept());` |
| `back` | `await page.goBack();` |
| `switchTab` | `page = await tab(context, 2);` |
| `closeTab` | `await page.close();` then `page = await tab(context, 1);` |

A key is one of the keys of [`wat press`](commands.md#wat-press), after its modifiers:
`Shift+Tab`, `ControlOrMeta+a`. The trace accepts `Meta` too, but `wat press` refuses it: it is
Cmd on a Mac and the Windows key elsewhere, so the test would do something else in CI.

### Tabs

A path that goes to another tab gets a `tab` helper, and its test takes the browser context
as well as the page. `page` then points to the tab the path is in. From
[nadia-read-the-terms.spec.ts](../examples/tests/nadia-read-the-terms.spec.ts):

```ts
/** Tab n, counted from 1 in the order the tabs opened, once it is open. The steps after this one act in it. */
async function tab(context: BrowserContext, n: number): Promise<Page> {
  await expect.poll(() => context.pages().length, { message: `tab ${n} should be open` }).toBeGreaterThanOrEqual(n);
  const page = context.pages()[n - 1] as Page;
  await page.bringToFront();
  await page.waitForLoadState("domcontentloaded");
  return page;
}

test("nadia: Read the delivery terms before ordering, and ask the shop a question", async ({ page, context }) => {
  ...
  await test.step("s3: The terms opened in a new tab", async () => {
    page = await tab(context, 2);
    await expect(page.getByText("Free delivery from two bags. One bag costs 4 EUR to send.", { exact: true })).toBeVisible(); // s3-visible-1
  });
  await test.step("s4: She has read them and goes back to the shop", async () => {
    await page.close();
    page = await tab(context, 1);
  });
```

When the site closes the tab during a step, such as a chat window after Send, the action of
that step is wrapped in a `closesTab` helper, so that the tab closing under the click does not
fail the test (the trace marks the next step `"closed": true`):

```ts
await test.step("s8: Sends it", async () => {
  await closesTab(page, async () => {
    await page.getByRole("button", { name: "Send", exact: true }).click();
  });
});
```

A path with no tab step compiles as before, with `async ({ page })`.

## Checks

| `wat` | Trace | Test |
|---|---|---|
| `expect visible` | `visible` | `await expect(<locator>).toBeVisible();` |
| `expect hidden` | `notVisible` | `await expect(<locator>.filter({ visible: true })).toHaveCount(0);` |
| `expect url /cart.html` | `url` | `await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/cart\.html(#.*)?$/);` |
| `expect title "..."` | `title` | `await expect(page).toHaveTitle("...");` |
| `expect dialog "..."` | `dialog` | `await expect.poll(() => lastDialog(page)).toBe("...");` |
| `expect focused N` | `focused` | `await expect(<locator>).toBeFocused();` |
| `expect size N` | `targetSize` | `await expect.poll(() => problems(<locator>, targetSize)).toEqual([]);` |
| `expect name N`, `contrast N`, `zoom`, `motion` | `accessibleName`, `textContrast`, `zoom`, `reducedMotion` | a poll of their own measure, as for `size` ([accessibility checks](trace.md#accessibility-checks)) |

The address check compares the path only, so the test passes on any `BASE_URL`. A path
without `#` matches any hash, and a path with one, such as `/#/active`, must match it. Each
check ends with a comment that names it: `// s3-visible-1`.

## Known bugs

A check recorded with `wat bug` has `"observed": "failed"` in the trace. The test checks it
with a 2 second timeout, inside `knownBug`:

```ts
/** A bug written as a test: reported while it is there, without stopping the path; reported again once fixed. */
async function knownBug(id: string, check: () => Promise<void>): Promise<void> {
  try {
    await check();
  } catch {
    test.info().annotations.push({ type: "known bug", description: `${id} is still there` });
    return;
  }
  test.info().annotations.push({ type: "bug fixed", description: `${id} now holds: record it as held in the trace` });
}
```

While the bug is there, the test passes with a `known bug` annotation. Once it is fixed, the
test passes with a `bug fixed` annotation: then change `"failed"` to `"held"` in the trace and
compile again, so that the check guards the fix. The rest of the path runs either way.

## Parameters and secrets

A text typed with `--param NAME` or `--secret NAME` is written by name, `{ "param": "EMAIL" }`,
and declared in the trace's `params` with `"secret": true` or `false`. The test reads it from
the environment at replay:

```ts
/** A value given at replay time, never stored in the test. */
function param(name: string): string {
  const value = process.env[name];
  if (value === undefined) throw new Error(`Set ${name} to replay this test`);
  return value;
}
```

```ts
await page.getByRole("textbox", { name: "Email for the receipt", exact: true }).fill(param("EMAIL"));
```

The value is in neither the trace nor the test.

## BASE_URL

The trace holds paths, not addresses. The test takes the address from `BASE_URL`, or else
the one the path was recorded on. The persona's device, language and settings come first
([what each field changes](personas.md#what-each-field-changes)):

```ts
test.use({
  ...devices["Desktop Chrome"],
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4173",
});
```

A path recorded on another engine than its device's, such as nadia with `--browser firefox`,
keeps the engine in the trace (`persona.context.browser`), and the test asks for it:

```ts
test.use({
  ...devices["Desktop Chrome"],
  defaultBrowserType: "firefox",
  locale: "en-GB",
  baseURL: process.env.BASE_URL ?? "http://127.0.0.1:4412",
});
```

`defaultBrowserType` rather than `browserName`: it picks the engine when the replay config does
not, and a config's [projects](ci.md#engines-and-projects) can still choose another one.

## The trace hash

Each test starts with the same header:

```ts
// Compiled by web-agent-testers from an Explore-Compile-Replay trace.
// https://github.com/pierridotite/web-agent-testers
// Trace: nadia-buy-assam
// Trace hash: sha256:703ab68e9ca5e142acd877e0cea8036ca9699385cbcec985fb39dd2b75d3eee9
// Do not edit by hand. Change the trace and compile again.
// Run: EMAIL=... BASE_URL=https://your.site npx playwright test <this file>
```

The trace hash is the SHA-256 of the trace's JSON with its keys sorted. `wat compile --check`
compiles each trace again and compares the result with the test on disk, byte for byte: a
test edited by hand, or a trace changed without compiling again, is reported as stale. The
`Run` line lists the values the test needs from the environment.

## Steps and the source map

Each step of the trace is one `test.step` block, named after the step's id and intent
(`s3: Adds the Assam to her cart`), so Playwright's report names the step of the trace where a
replay stopped. The compiler also returns a source map: for each step id, the first and last
line of its block (law L3 of ECR). `wat compile` prints how many steps it has; the source map
is not written to a file.

## Invariants

A trace may list `invariants`: checks that must hold after every step. The compiler writes
them at the end of each step. `wat` does not record them: add them to a trace by hand, then
run `wat compile`.
