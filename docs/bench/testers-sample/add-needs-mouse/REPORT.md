# Pebble Tea (http://127.0.0.1:44373/), 2026-12-10: paul (Desktop Safari/WebKit, en-US, dark mode, keyboard only)

## Problems (most serious first)

1. **Add to cart does nothing, so no order can be placed.** Pressing Enter or Space on "Add Sencha to cart" (100 g) leaves the header at "Cart (0)". `/cart.html` then shows "Your cart is empty.", so checkout could not be reached and the order with paul@example.com was never placed.
   Where: product list on `/`, then `/cart.html`. Device: Desktop Safari, keyboard only. Screenshots: `runs/paul/010.png`, `runs/paul/017.png`. The tester was fairly sure. Only the keyboard was tried, so it is not yet known whether a mouse click also fails.
2. **Keyboard focus is lost after opening the cart.** After following the Cart link with Enter, nothing on `/cart.html` has focus. Device: Desktop Safari.
3. **The newsletter email field has no label.** It has only a placeholder. Subscribing works, but the only feedback is the button text changing to "Subscribed", with no message that a screen reader would announce. Where: newsletter form on `/`.
4. **Focus indicators have low contrast.** The focus is visible on every element, but its contrast is only about 2.7 to 3.5:1. Contrast of 3:1 or more is expected.

## What works well

The tab order is logical. The bag-size select works with the keyboard alone. Newsletter sign-up succeeds.

## Tests

- `tests/paul-add-to-cart.spec.ts`: choose Sencha 100 g and add it to the cart with the keyboard. Known bug: "Cart (1)" never appears.
- `tests/paul-cart-link.spec.ts`: open the cart from the header link with the keyboard.
- `tests/paul-newsletter.spec.ts`: sign up for the newsletter with paul@example.com.
