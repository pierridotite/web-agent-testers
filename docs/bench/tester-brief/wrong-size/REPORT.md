# Pebble Tea (http://127.0.0.1:32919/), 2026-12-11: nadia (Desktop Chrome, en-GB), amelie (Pixel 7 Android, fr-FR, dark mode)

## Problems, most serious first

1. **The cart shows the wrong bag size.** You choose 100 g and add the tea, but the cart shows the 50 g bag, and the order is placed with that size.
   - Where: http://127.0.0.1:32919/cart.html
   - Seen by: nadia (Assam, desktop Chrome) and amelie (Sencha, Pixel 7).
   - Screenshot: `runs/nadia/004.png`
   - How sure: sure. Both testers recorded the failed check (`s4-visible-1`) in their order test.

2. **No prices in the cart and no order summary.** The cart has no line price, total or delivery cost. On the home page, "8 EUR" does not say which bag size it is for, and 50 g and 100 g show no difference in price. The thank-you message ("Your order is on its way") gives no summary or total.
   - Where: `/` and `/cart.html`
   - Seen by: nadia, who is sure. Amelie mentioned it, but by her own account she did not check the cart for prices.
   - How sure: no automated check recorded this. It is what the tester saw.

3. **The newsletter email field has no label.** The field has only the placeholder "you@example.com", which disappears once the person starts typing. After Subscribe, only the button text changes to "Subscribed", with no clear confirmation message.
   - Where: `/` (bottom of the page)
   - Seen by: both testers.
   - Screenshots: `runs/nadia/008.png`, `runs/amelie/010.png`
   - How sure: sure. The check failed (`accessibleName`) and it is recorded in both newsletter tests.

4. **The cart count in the header does not update (on the phone).** After adding Sencha on the home page, the header stayed at "Cart (0)", and it showed (1) only on the cart page.
   - Where: `/`
   - Seen by: amelie (Pixel 7). Nadia reported that the count updated on desktop.
   - How sure: not confirmed. No check recorded it, and both run logs only show "Cart (0)", so the testers disagree.

5. **The site ignores the language and dark-mode settings.** Every text is in English even though the browser is set to French, and the page stays light in dark mode.
   - Where: every page
   - Seen by: amelie
   - How sure: sure, but no check recorded it. It may be by design for an English-only shop.

## What works well

Both testers could browse the teas, pick a bag size, add a tea to the cart, place an order with an email address and subscribe to the newsletter, on desktop and on Android. Placing the order shows a confirmation ("Thank you! Your order is on its way.").

## Tests (`web-agent-testers/tests/`)

- `nadia-order-assam.spec.ts`: picks Assam 100 g, adds it, opens the cart and places the order. Known bug: the cart shows 50 g (`s4-visible-1`).
- `nadia-newsletter.spec.ts`: subscribes with nadia@example.com. Known bug: the email field has no label (`s1-accessibleName-1`).
- `amelie-order.spec.ts`: picks Sencha 100 g, adds it, opens the cart and places the order. Known bug: the cart shows 50 g (`s4-visible-1`).
- `amelie-newsletter.spec.ts`: subscribes with amelie@example.com. Known bug: the email field has no label (`s2-accessibleName-1`).
