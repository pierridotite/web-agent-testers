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

## Actions

| Trace | Test |
|---|---|
| `goto` | `await page.goto("/cart.html");` |
| `click` | `await <locator>.click();` |
| `hover` | `await <locator>.hover();` |
| `fill` | `await <locator>.fill("text");` |
| `select` | `await <locator>.selectOption({ label: "100 g" });` |
| `check` | `await <locator>.check();` |
| `uncheck` | `await <locator>.uncheck();` |
| `press` | `await page.keyboard.press("Enter");` |
| `scroll` | `await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.6)));`, with a minus sign for up |
| `back` | `await page.goBack();` |

## Checks

| `wat` | Trace | Test |
|---|---|---|
| `expect visible` | `visible` | `await expect(<locator>).toBeVisible();` |
| `expect hidden` | `notVisible` | `await expect(<locator>.filter({ visible: true })).toHaveCount(0);` |
| `expect url /cart.html` | `url` | `await expect(page).toHaveURL(/^[^:]+:\/\/[^/]+\/cart\.html(#.*)?$/);` |
| `expect title "..."` | `title` | `await expect(page).toHaveTitle("...");` |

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
