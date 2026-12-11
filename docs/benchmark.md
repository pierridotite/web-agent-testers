# Benchmark: seeded bugs

The demo shop in [`demo-site/`](../demo-site/) can be switched into 24 broken variants, one
seeded bug each, to measure what the testers find and what the compiled tests catch, the way
the ECR paper measured mutants on LocalSend.

[`bench/bugs.json`](../bench/bugs.json) describes each bug: its kind, the setting a person
needs to meet it (any device, a phone, dark mode, the keyboard or reduced motion), its pages,
the personas who would plausibly meet it, the mistake in the code, what a person sees, and
what a report must say to count as finding it. The file sits outside `demo-site/`, so the
shop does not serve the answers.

## Switching a bug on

- In the address: add `?bug=<id>` to any page, or several ids with commas, for example
  `http://127.0.0.1:4173/?bug=wrong-size,title-wrong`. The shop keeps them for the visit
  (in `sessionStorage`). `?bug=` with no id switches them off. An unknown id is ignored, with
  a warning in the console.
- In the server: `node tests/serve-demo.ts 4173 --bug wrong-size` serves every page with the
  bug on, with nothing in the address. The replay below uses this, so the compiled tests run
  as they are.

With no flag the shop is unchanged: a test compares the elements `wat` lists on both pages, as
nadia and tom, with the lists from before the seeded bugs. The same test file,
[`tests/seeded-bugs.test.ts`](../tests/seeded-bugs.test.ts), checks that each bug is there
with its flag and not without, on a phone or in dark mode when it needs one.

The shop also gets two things wrong with no flag: the cart counter does not change after
"Add to cart", and the newsletter field has a placeholder but no label. They are not counted.
The `baseline` list of `bench/bugs.json` names them, with a third thing a tester may report
on a phone, so that a report of them is neither a find nor a false alarm.

## Replay

How many seeded bugs do the compiled example paths catch, with no model?

```
npm run bench:replay
```

It serves the shop on a free port, then replays every compiled test in
[`examples/tests/`](../examples/tests/) on Chromium: first with no flag, where every test must
pass, then once per seeded bug, with only that bug on. A bug is caught when a test fails with
it on, or when the known bugs a test reports change (a known bug that turns into "bug
fixed"). A failed test runs once more, and counts only if it fails again: a replay that fails
once on a busy machine is not taken for a catch, and the output names it. An action waits 10
seconds at most, so a blocked path fails fast. Give bug ids to replay only those
(`npm run bench:replay -- wrong-size title-wrong`), and `--json results.json` to keep every
outcome. The script is [`bench/replay.ts`](../bench/replay.ts).

The paths run on Chromium only, whatever engine they were recorded on (ines's in Firefox,
paul's and tom's in WebKit), as in the chromium project of `playwright.config.ts`; the score
does not count per engine. Three runs on 10 December 2026, on a machine shared with other
jobs, took 8 to 11 minutes each. Two caught the 11 bugs below; in the other, nadia's path
failed once on `motion-ignores-reduce` and passed on its second try, so that run caught 10.

Replayed with `npm run bench:replay` on 2026-12-10, on Chromium: the 6 compiled example paths of the demo shop (arjun-subscribe, ines-buy-rooibos, nadia-buy-assam, nadia-read-the-terms, paul-choose-delivery, tom-gift-card), against the shop with no flag, then with each seeded bug on its own.

With no flag: 6 of 6 passed, reporting ines-buy-rooibos "known bug: s3-visible-2 is still there", nadia-buy-assam "known bug: s3-visible-2 is still there".

| Seeded bug | Kind | Seen with | Caught | By test and step |
|---|---|---|---|---|
| `wrong-size` | functional | any device | yes | ines-buy-rooibos, s3: Adds the rooibos to her cart (failed: expect(locator).toBeVisible() failed, getByText('Rooibos (100 g) is in your cart.', { exact: true }): element(s) not found); nadia-buy-assam, s3: Adds the Assam to her cart (failed: expect(locator).toBeVisible() failed, getByText('Assam (100 g) is in your cart.', { exact: true }): element(s) not found) |
| `double-add` | functional | any device | yes | ines-buy-rooibos, s4: Goes to her cart to pay (failed: expect(locator).toBeVisible() failed, getByText('Rooibos, 100 g', { exact: true }): strict mode violation, resolved to 2 elements) |
| `rooibos-adds-assam` | functional | any device | yes | ines-buy-rooibos, s3: Adds the rooibos to her cart (failed: expect(locator).toBeVisible() failed, getByText('Rooibos (100 g) is in your cart.', { exact: true }): element(s) not found) |
| `add-needs-mouse` | accessibility | keyboard | no |  |
| `tab-order-wrong` | accessibility | keyboard | no |  |
| `subscribe-error-hidden` | error handling | any device | no |  |
| `rooibos-size-unlabelled` | accessibility | any device | yes | ines-buy-rooibos, s2: She wants the big bag of rooibos (failed: locator.selectOption: Timeout 10000ms exceeded, getByRole('combobox', { name: 'Bag size', exact: true }).nth(2)) |
| `small-subscribe-button` | accessibility | any device | no |  |
| `button-text-cut` | layout | any device | no |  |
| `no-focus-ring` | accessibility | keyboard | no |  |
| `dark-low-contrast` | accessibility | dark mode | no |  |
| `motion-ignores-reduce` | accessibility | reduced motion | yes | nadia-read-the-terms, s2: She reads the delivery terms before she orders (failed: locator.click: Timeout 10000ms exceeded, getByRole('link', { name: 'delivery terms', exact: true }): element is not stable) |
| `phone-sideways-scroll` | layout | phone | yes | arjun-subscribe, s5 (failed: locator.click: Timeout 10000ms exceeded, getByRole('button', { name: 'Subscribe', exact: true }): \<section class="tea">…\</section> from \<div class="teas">…\</div> subtree intercepts pointer events); tom-gift-card, s5: He checks his cart (failed: locator.click: Timeout 10000ms exceeded, getByTestId('cart-link'): \<header>…\</header> intercepts pointer events) |
| `phone-buttons-below-fold` | layout | phone | no |  |
| `phone-no-cart-link` | navigation | phone | yes | tom-gift-card, s5: He checks his cart (failed: locator.click: Timeout 10000ms exceeded, getByTestId('cart-link'): element is not visible) |
| `phone-footer-covers` | layout | phone | yes | arjun-subscribe, s5 (failed: locator.click: Timeout 10000ms exceeded, getByRole('button', { name: 'Subscribe', exact: true }): \<footer>Pebble Tea is a made-up shop used to show web-age…\</footer> intercepts pointer events) |
| `title-wrong` | content | any device | no |  |
| `receipt-email-placeholder` | accessibility | any device | no |  |
| `cart-page-error` | error handling | any device | yes | ines-buy-rooibos, s4: Goes to her cart to pay (failed: expect(locator).toBeVisible() failed, getByText('Rooibos, 100 g', { exact: true }): element(s) not found); nadia-buy-assam, s5: Types her email for the receipt (failed: locator.fill: Timeout 10000ms exceeded, getByRole('textbox', { name: 'Email for the receipt', exact: true })); tom-gift-card, s5: He checks his cart (failed: expect(locator).toBeVisible() failed, getByText('Gift card, 25 EUR', { exact: true }): element(s) not found) |
| `cart-total-wrong` | functional | any device | no |  |
| `order-empty-cart` | validation | any device | no |  |
| `order-fails-silently` | error handling | any device | yes | ines-buy-rooibos, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true })); nadia-buy-assam, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true })) |
| `order-redirects-home` | navigation | any device | yes | ines-buy-rooibos, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true }): element(s) not found); nadia-buy-assam, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true }): element(s) not found) |
| `count-not-reset` | functional | any device | no |  |

Caught 11 of 24 seeded bugs (any device 7 of 15, keyboard 0 of 3, dark mode 0 of 1, reduced motion 1 of 1, phone 3 of 4), in 485 s.

### What the compiled tests catch, and what they cannot

A compiled test replays one path a tester took, with the checks the tester recorded. It knows
nothing else about the shop.

**It catches a bug that breaks a check or a step on its path.** The message after "Add to
cart" names the tea and the size, so `wrong-size` and `rooibos-adds-assam` fail that check. The
thank-you message after "Place order" catches `order-fails-silently` and `order-redirects-home`.
When the cart page stops on an error (`cart-page-error`), the cart lines and the email field
never appear. tom's path goes to his cart through the cart link, on a phone, where
`phone-no-cart-link` hides it.

**Some catches come from how Playwright acts, not from a check.**

- `double-add`: the cart lists "Rooibos, 100 g" twice, and Playwright refuses a locator that
  finds two elements.
- `rooibos-size-unlabelled`: ines's path asks for the third list named "Bag size". With its
  label tied to nothing, the third list has no name, and the locator finds nothing. A locator
  by role and name works as a small accessibility check.
- `phone-footer-covers`: the footer covers Subscribe, and Playwright does not click through
  another element. WebKit fails the same way.
- `motion-ignores-reduce`, in two of the three runs: the ticker rule of `style.css`
  also moves the first paragraph of the help page, which holds the "delivery terms" link of
  nadia's path. Playwright waits for an element to stop moving before it clicks it; whether it
  finds the link still for a moment depends on timing. The catalogue lists this bug on the home
  page only: its rule reaches every page that loads `shop.js`.
- `phone-sideways-scroll` is caught by luck. With the header wider than the phone, Chromium's
  phone emulation widens the page, and Playwright then finds another element where Subscribe
  (arjun) and the cart link (tom) are: the table quotes the call log. On WebKit, the engine of
  tom's iPhone, both paths pass with the same bug:

  ```
  node tests/serve-demo.ts 4173 --bug phone-sideways-scroll &
  npx playwright test arjun-subscribe tom-gift-card --project chromium --project webkit
  ```

**It cannot catch a bug off its path.** `tab-order-wrong` needs Tab on the home page, and
paul, the one path with the keyboard and dark mode, is on the delivery page, which has no tea
notes for `dark-low-contrast` to darken. No path opens an empty cart (`order-empty-cart`).

**It cannot catch what it does not check, even on its path.** No path checks the title of the
cart page (`title-wrong`), the total (`cart-total-wrong`) or the counter after an order
(`count-not-reset`). A test reads the page, not the console or the network, so a request that
fails in silence goes unseen (`subscribe-error-hidden`). It does not look at the page either: a
small button (`small-subscribe-button`), a cut label (`button-text-cut`, whose accessible name
stays whole) or a missing focus ring (`no-focus-ring`, while paul tabs through the delivery
page) changes nothing for a locator.

**Playwright hides some bugs on the path.** A replayed click sends the pointer events a mouse
would, so a button that answers a pointer but not the keyboard still works
(`add-needs-mouse`). Playwright scrolls to a button before it taps it
(`phone-buttons-below-fold`). With the label of the email field gone, its placeholder gives
it the same name, and the locator still finds it (`receipt-email-placeholder`).

Finding these is the testers' work. The tester side of the benchmark, which starts the plugin
on each variant and scores found, missed and false alarm, with its cost, comes in a later part
of #6.
