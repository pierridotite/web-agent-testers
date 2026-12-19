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
does not count per engine. Three runs on 10 December 2026, with the 6 paths there were then,
on a machine shared with other jobs, took 8 to 11 minutes each. Two caught 11 bugs; in the
other, nadia's path failed once on `motion-ignores-reduce` and passed on its second try, so
that run caught 10. With the accessibility checks and the keyboard paths of #10, a run with 11
paths caught 15. The run below, with the four sign-in paths of #11 too (15 paths), catches the
same 15: the sign-in paths do not meet any seeded bug (see below).

Replayed with `npm run bench:replay` on 2026-12-10, on Chromium: the 15 compiled example paths of the demo shop (amelie-share-a-photo, arjun-sign-in-after-a-wrong-password, arjun-subscribe, ines-buy-rooibos, nadia-buy-assam, nadia-rank-teas, nadia-read-the-terms, nadia-sign-in, nadia-sign-out, nadia-sign-up-for-news, paul-add-assam-with-keys, paul-choose-delivery, paul-dark-tea-notes, tom-gift-card, tom-sign-in-with-a-code), against the shop with no flag, then with each seeded bug on its own.

With no flag: 15 of 15 passed, reporting ines-buy-rooibos "known bug: s3-visible-2 is still there", nadia-buy-assam "known bug: s3-visible-2 is still there", nadia-sign-up-for-news "known bug: s1-accessibleName-1 is still there", paul-dark-tea-notes "known bug: s1-textContrast-1 is still there", paul-dark-tea-notes "known bug: s1-textContrast-2 is still there".

| Seeded bug | Kind | Seen with | Caught | By test and step |
|---|---|---|---|---|
| `wrong-size` | functional | any device | yes | ines-buy-rooibos, s3: Adds the rooibos to her cart (failed: expect(locator).toBeVisible() failed, getByText('Rooibos (100 g) is in your cart.', { exact: true }): element(s) not found); nadia-buy-assam, s3: Adds the Assam to her cart (failed: expect(locator).toBeVisible() failed, getByText('Assam (100 g) is in your cart.', { exact: true }): element(s) not found) |
| `double-add` | functional | any device | yes | ines-buy-rooibos, s4: Goes to her cart to pay (failed: expect(locator).toBeVisible() failed, getByText('Rooibos, 100 g', { exact: true }): strict mode violation, resolved to 2 elements) |
| `rooibos-adds-assam` | functional | any device | yes | ines-buy-rooibos, s3: Adds the rooibos to her cart (failed: expect(locator).toBeVisible() failed, getByText('Rooibos (100 g) is in your cart.', { exact: true }): element(s) not found) |
| `add-needs-mouse` | accessibility | keyboard | yes | paul-add-assam-with-keys, s10: Adds the Assam with Enter (failed: expect(locator).toBeVisible() failed, getByText('Assam (50 g) is in your cart.', { exact: true }): element(s) not found) |
| `tab-order-wrong` | accessibility | keyboard | yes | paul-add-assam-with-keys, s9: One Tab too far: he goes back to the Assam button (failed: expect(locator).toBeFocused() failed, getByRole('button', { name: 'Add Assam to cart', exact: true })); paul-dark-tea-notes, s2: He starts through the page with the keyboard (failed: expect(locator).toBeFocused() failed, getByRole('link', { name: 'Pebble Tea', exact: true })) |
| `subscribe-error-hidden` | error handling | any device | no |  |
| `rooibos-size-unlabelled` | accessibility | any device | yes | ines-buy-rooibos, s2: She wants the big bag of rooibos (failed: locator.selectOption: Timeout 10000ms exceeded, getByRole('combobox', { name: 'Bag size', exact: true }).nth(2)) |
| `small-subscribe-button` | accessibility | any device | yes | nadia-sign-up-for-news, s1: Open the site (failed: expect(received).toEqual(expected) // deep equality) |
| `button-text-cut` | layout | any device | yes | nadia-sign-up-for-news, s1: Open the site (failed: expect(received).toEqual(expected) // deep equality) |
| `no-focus-ring` | accessibility | keyboard | no |  |
| `dark-low-contrast` | accessibility | dark mode | no |  |
| `motion-ignores-reduce` | accessibility | reduced motion | yes | nadia-read-the-terms, s2: She reads the delivery terms before she orders (failed: locator.click: Timeout 10000ms exceeded, getByRole('link', { name: 'delivery terms', exact: true }): element is not stable); nadia-sign-up-for-news, s1: Open the site (failed: expect(received).toEqual(expected) // deep equality) |
| `phone-sideways-scroll` | layout | phone | yes | arjun-subscribe, s5 (failed: locator.click: Timeout 10000ms exceeded, getByRole('button', { name: 'Subscribe', exact: true }): \<section class="tea">…\</section> from \<div class="teas">…\</div> subtree intercepts pointer events); tom-gift-card, s5: He checks his cart (failed: locator.click: Timeout 10000ms exceeded, getByTestId('cart-link'): \<header>…\</header> intercepts pointer events) |
| `phone-buttons-below-fold` | layout | phone | no |  |
| `phone-no-cart-link` | navigation | phone | yes | tom-gift-card, s5: He checks his cart (failed: locator.click: Timeout 10000ms exceeded, getByTestId('cart-link'): element is not visible) |
| `phone-footer-covers` | layout | phone | yes | arjun-subscribe, s5 (failed: locator.click: Timeout 10000ms exceeded, getByRole('button', { name: 'Subscribe', exact: true }): \<footer>…\</footer> intercepts pointer events) |
| `title-wrong` | content | any device | no |  |
| `receipt-email-placeholder` | accessibility | any device | no |  |
| `cart-page-error` | error handling | any device | yes | ines-buy-rooibos, s4: Goes to her cart to pay (failed: expect(locator).toBeVisible() failed, getByText('Rooibos, 100 g', { exact: true }): element(s) not found); nadia-buy-assam, s5: Types her email for the receipt (failed: locator.fill: Timeout 10000ms exceeded, getByRole('textbox', { name: 'Email for the receipt', exact: true })); tom-gift-card, s5: He checks his cart (failed: expect(locator).toBeVisible() failed, getByText('Gift card, 25 EUR', { exact: true }): element(s) not found) |
| `cart-total-wrong` | functional | any device | no |  |
| `order-empty-cart` | validation | any device | no |  |
| `order-fails-silently` | error handling | any device | yes | ines-buy-rooibos, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true })); nadia-buy-assam, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true })) |
| `order-redirects-home` | navigation | any device | yes | ines-buy-rooibos, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true }): element(s) not found); nadia-buy-assam, s6: Places the order (failed: expect(locator).toBeVisible() failed, getByText('Thank you! Your order is on its way.', { exact: true }): element(s) not found) |
| `count-not-reset` | functional | any device | no |  |

Caught 15 of 24 seeded bugs (any device 9 of 15, keyboard 2 of 3, dark mode 0 of 1, reduced motion 1 of 1, phone 3 of 4), in 466 s.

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
- `motion-ignores-reduce`, on nadia's help page path in two of the first three runs: the ticker rule of `style.css`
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

**The accessibility checks catch what a locator does not see.** nadia's newsletter path
(`nadia-sign-up-for-news`) checks on the home page the size of Subscribe, the contrast of a
tea note, the page at 200% zoom and the motion with reduced motion asked for. The size check
fails on `small-subscribe-button`, the zoom check on `button-text-cut` (`button "Add Sencha to
cart" is cut: 140 px wide, its content needs 177 px`), and the motion check on
`motion-ignores-reduce`, every time, where nadia's help page path catches it only by timing.

**A path with the keyboard catches keyboard bugs.** paul's path to the Assam
(`paul-add-assam-with-keys`) presses Tab, checks where the focus is with `focused`, and adds
the tea with Enter. `tab-order-wrong` sends the focus elsewhere, and `add-needs-mouse` makes
Enter do nothing, so the cart message never comes. paul's dark mode path checks the focus
after its first Tab too.

**It cannot catch a bug off its path.** No path opens an empty cart (`order-empty-cart`).
The four sign-in paths (`arjun-sign-in-after-a-wrong-password`, `nadia-sign-in`,
`nadia-sign-out`, `tom-sign-in-with-a-code`) go from the home page's "Sign in" link to the
sign-in and account pages, and check the sign-in itself: no seeded bug is on that way, so they
catch none.
`dark-low-contrast` is not counted although paul's dark mode path (`paul-dark-tea-notes`)
checks the tea notes it darkens: that path turns the bug on in its own address
(`/?bug=dark-low-contrast`), to show the contrast check record it as a known bug, so it
reports the same two known bugs with the flag and without.

**It cannot catch what it does not check, even on its path.** No path checks the title of the
cart page (`title-wrong`), the total (`cart-total-wrong`) or the counter after an order
(`count-not-reset`). A test reads the page, not the console or the network, so a request that
fails in silence goes unseen (`subscribe-error-hidden`): nadia's newsletter path clicks
Subscribe and checks that it says "Subscribed", which the page shows whatever the answer. Whether the focus can be seen is
told by `wat press` while the tester explores, not by a check of the test, so a missing focus
ring (`no-focus-ring`) passes every path, paul's keyboard paths included.

**Playwright hides some bugs on the path.** A replayed click sends the pointer events a mouse
would, so on a path that clicks, a button that answers a pointer but not the keyboard still
works (`add-needs-mouse`). Playwright scrolls to a button before it taps it
(`phone-buttons-below-fold`). With the label of the email field gone, its placeholder gives
it the same name, and the locator still finds it (`receipt-email-placeholder`); no path checks
that field with `accessibleName`.

Finding these is the testers' work: the next section measures it.

## Testers

Do the plugin's testers find a seeded bug when they meet it, and what do they report that is
not one?

```
npm run bench:testers -- wrong-size title-wrong
```

For each bug given, [`bench/testers.ts`](../bench/testers.ts) serves the shop with that bug on
and runs the plugin with no human: `claude -p` with the `test-site` skill, on the personas
`bench/bugs.json` names for the bug. The prompt is the same for every bug: shop as a customer
would (pick a tea and its size, add it, check the cart, order, subscribe) and report what looks
wrong. Each run is capped at 1.5 USD (`--budget`). Then it scores the merged `REPORT.md`:

- **Found**: an entry of its problems section has a word of each group of the bug's
  `found.words`.
- **False alarm**: an entry that matches no seeded bug and no `baseline` issue.
- An entry that matches the baseline is neither. One that reads like another seeded bug, one
  that was off, is listed in `score.json` but not counted.
- **Cost**: the `total_cost_usd` of Claude Code's stream. **Time**: from start to end of the
  run.

Each run works in a folder named `run-1`, `run-2` and so on, not after its bug: the first
sample ran in folders named after the bugs, and a tester read the bug from its folder name, so
that sample was dropped. `--rescore <folder>` scores saved runs again, after a change of the
scoring, with no new run.

### A sample of 6

Run with `npm run bench:testers -- wrong-size order-empty-cart phone-no-cart-link
dark-low-contrast add-needs-mouse title-wrong` on 2026-12-10, Claude Code 2.1.341, one run per
bug with the personas the catalogue names for it: one bug of each kind the personas can meet.

| Seeded bug | Personas | Found | False alarms | Time | Cost (USD) |
|---|---|---|---|---|---|
| `wrong-size` | nadia, amelie | yes | 0 | 63 s | 0.41 |
| `order-empty-cart` | tom, arjun | no | 2 | 86 s | 0.52 |
| `phone-no-cart-link` | tom, arjun, amelie | yes | 2 | 98 s | 0.39 |
| `dark-low-contrast` | paul, amelie | no | 0 | 88 s | 0.43 |
| `add-needs-mouse` | paul | yes | 0 | 92 s | 0.27 |
| `title-wrong` | lena, nadia, paul | no | 0 | 139 s | 0.67 |

Found 3 of 6, 4 false alarms, 2.70 USD in all. The reports, the testers' logs, `score.json`
and the result lines of each run are in [`docs/bench/testers-sample/`](bench/testers-sample/),
with no screenshots and no local paths.

- **Found**: the bag size in the cart (`wrong-size`); on phones, "you can't place an order:
  there is no cart page and no checkout" (`phone-no-cart-link`); with the keyboard, "Add to
  cart does nothing" (`add-needs-mouse`), the bug that the replay misses because a replayed
  click is a mouse click.
- **Missed**: no tester tried to order with an empty cart (`order-empty-cart`): the prompt's
  path adds a tea first. Both dark mode testers wrote that dark mode text is readable
  (`dark-low-contrast`). No tester looked at the page titles (`title-wrong`).
- **The false alarms** are true remarks about the shop with no flag that the baseline does not
  list: the newsletter's only confirmation is the button text, the cart is a small header link
  on a phone, and the footer has a "Sign in" link on a shop where nothing needs one.

After the sample, the scoring changed, not the reports: a heading with no number in a numbered
problems list ("Not a site bug") is a note, not a finding; the baseline words no longer take
in a remark about the Subscribe button's label, a faint focus ring or a button that changes its
text; and for `phone-no-cart-link`, "the message is gone" no longer counts while "no cart page"
does. [`tests/bench-testers.test.ts`](../tests/bench-testers.test.ts) checks each case on
made-up reports.

### What the sample does not show

- **How often a bug is found.** One run per bug, and a model's runs differ: a miss here may be
  a find on the next run, and the other way round. It takes several runs per bug to say.
- **The other 18 bugs**, and bugs met by personas the catalogue does not name.
- **Exact matching.** A finding counts on words, not on meaning. `add-needs-mouse` is also
  matched by "keyboard focus is lost after opening the cart", and findings that match a seeded
  bug that was off are not counted as false alarms, though most of those are remarks about the
  shop (no prices, no total) and not that bug.
- **Testers that do not know the answer.** Every page carries the tag that switches the bug on
  (`<meta name="seeded-bugs">`), and the shop's CSS and script name every bug. A run that
  shows the tag, or the class of `<html>`, in a tool's output is marked "saw which bug was on".
  In the `dark-low-contrast` run the coordinator read the page source, tag included, after the
  testers, and the bug was still missed.
- **Firefox**, and the personas' own reports in every run: in 3 runs the testers returned their
  findings to the coordinator but wrote no `runs/<persona>/report.md`. The brief each tester
  gets now asks for that file, and so does the tester's own page. One run of `wrong-size`
  since, on 2026-12-11 (0.45 USD), found the bug and both testers wrote their report:
  [tester-brief/wrong-size](bench/tester-brief/wrong-size/). One run shows the files are
  written, not how often.
