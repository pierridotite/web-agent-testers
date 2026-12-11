# Pebble Tea test report

Pebble Tea, http://127.0.0.1:39491/, tested on 2026-12-10 by **nadia** (Desktop Chrome, en-GB) and **amelie** (Pixel 7 on Chromium, fr-FR, dark mode).

Note: neither tester wrote its `runs/<persona>/report.md`. This report is built from what each tester returned, its `log.jsonl` and its screenshots.

## Problems, most serious first

1. **The cart ignores the bag size you chose and shows 50 g.**
   - What happens: the customer picks "100 g" and adds the tea, but the confirmation and the cart show 50 g ("Sencha, 50 g" and "Assam, 50 g").
   - Where: the size is chosen on `/` and shown wrong on `/cart.html`.
   - Seen by: nadia (desktop) and amelie (phone).
   - Screenshots: `runs/nadia/004.png`, `runs/amelie/004.png`.
   - How sure: both testers were sure. The run logs show "100 g" selected, and nadia's check that the cart says "Sencha, 100 g" failed.
   - Impact: customers get the wrong product, and probably pay the wrong amount.
2. **The cart shows no price, no total and no delivery cost.**
   - What happens: the home page says "Free delivery from two bags", but the cart never shows whether that applies. "Place order" gives no summary before it sends the order.
   - Where: `/cart.html`.
   - Seen by: nadia (desktop).
   - Screenshot: `runs/nadia/004.png`.
   - How sure: sure.
3. **The cart counter in the header does not update after adding.**
   - What happens: after adding a tea, the header still says "Cart (0)". It shows "Cart (1)" only once you open the cart.
   - Where: `/`.
   - Seen by: nadia (desktop) and amelie (phone).
   - Screenshot: `runs/*/003.png`.
   - How sure: sure. The logs show a click on the "Cart (0)" link after adding.
4. **The newsletter email field has no label.**
   - What happens: the field has only the placeholder "you@example.com", which disappears when you type, and screen readers get no name for it. On a phone the field is also at the very bottom of a long page.
   - Where: `/`, newsletter section.
   - Seen by: nadia (desktop) and amelie (phone).
   - Screenshots: `runs/nadia/011.png`, `runs/amelie/009.png`.
   - How sure: sure. Both testers recorded it as a known bug.
5. **The site ignores dark mode.**
   - What happens: the page stays light when the phone is set to dark mode.
   - Where: every page.
   - Seen by: amelie (phone).
   - How sure: medium. Amelie did not measure contrast.

## What works well

- The whole path works on desktop and on phone: browse, add to cart, order ("Thank you! Your order is on its way.") and newsletter sign-up (the button changes to "Subscribed").
- The bag-size select has a proper label ("Bag size").

## Tests

| Test | Path it guards | Known bugs it reports |
|---|---|---|
| `tests/nadia-order.spec.ts` | pick Sencha at 100 g, add to cart, check the cart, order with nadia@example.com | `s4-visible-1`: the cart should say "Sencha, 100 g" (wrong bag size) |
| `tests/nadia-newsletter.spec.ts` | subscribe with nadia@example.com | `s4-accessibleName-1`: the email field has no label |
| `tests/amelie-order.spec.ts` | pick Assam at 100 g, add to cart, order with amelie@example.com | none (the bag-size check was recorded the wrong way round and refused, so this test does not guard that bug) |
| `tests/amelie-newsletter.spec.ts` | subscribe from the home page | `s2-accessibleName-1`: the email field has no label |
