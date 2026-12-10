# Pebble Tea test report

Site http://127.0.0.1:40455/, 2026-12-10. Personas: tom (iPhone SE, WebKit, en-GB), arjun (Galaxy S24, Chromium, en-IN, high contrast) and amelie (Pixel 7, Chromium, fr-FR, dark mode).

## Problems, most serious first

1. **You can't place an order: there is no cart page and no checkout.** After "Add to cart", the only feedback is a line of text ("Sencha (100 g) is in your cart."). There is no cart icon, count, link or checkout button, and `/cart` and `/checkout` return 404. No persona could finish the main path.
   Where: `/`, `/cart`, `/checkout`. Devices: all three (iPhone SE, Galaxy S24, Pixel 7).
   Screenshots: `runs/tom/007.png`, `runs/tom/008.png`, `runs/arjun/005.png`, `runs/arjun/009.png`, `runs/amelie/006.png`. Confidence: high (all three).

2. **The cart holds only one item and isn't kept.** After adding Sencha (100 g) and then Assam (50 g), the message shows only Assam. After leaving the home page and coming back, the message is gone. There is no total.
   Where: `/`. Seen by amelie (Pixel 7) and arjun (Galaxy S24).
   Screenshots: `runs/amelie/014.png`, `runs/arjun/008.png`. Confidence: high (amelie), medium (arjun).

3. **The newsletter email field has no label.** It has only the placeholder "you@example.com", which disappears while you type and isn't read out as a name by screen readers.
   Where: `/`, newsletter form. Devices: all three.
   Screenshots: `runs/tom/015.png`, `runs/arjun/003.png`, `runs/amelie/009.png`. Confidence: high.

4. **The add-to-cart message is far from the button.** On a phone, the confirmation appears below the other teas, so you have to scroll to see that anything happened.
   Where: `/`. Device: Galaxy S24 (arjun). Screenshot: `runs/arjun/004.png`. Confidence: high.

5. **Subscribing gives only a weak confirmation.** The button changes to "Subscribed", with no message.
   Where: `/`. Seen by tom (iPhone SE) and amelie (Pixel 7). Screenshots: `runs/tom/013.png`, `runs/amelie/008.png`. Confidence: medium (the button change may be the intended feedback).

6. **The page scrolls sideways at 200% zoom.** The tea cards are 220 px wide on a 206 px-wide view.
   Where: `/`. Device: Pixel 7 (amelie). Screenshot: `runs/amelie/010.png`. Confidence: medium.

7. **The price for each bag size isn't shown.** Both teas default to 50 g, and the page doesn't show whether 100 g costs more.
   Where: `/`. Device: Galaxy S24 (arjun). No screenshot. Confidence: medium (the tester didn't check the 100 g price).

8. **The footer has a "Sign in" link, but the shop doesn't use sign-in.**
   Where: `/`. Device: iPhone SE (tom). Screenshot: `runs/tom/007.png`. Confidence: low.

## What works well

Browsing the teas, choosing a bag size and clicking "Add to cart" all work on all three phones, and the confirmation names the right tea and size. The newsletter sign-up accepts the email and confirms it.

## Tests (`web-agent-testers/tests/`)

- `tom-add-to-cart.spec.ts`: choose Sencha (100 g) and add it to the cart. Known bug: a check recorded as false (accessible name).
- `tom-newsletter-signup.spec.ts`: sign up for the newsletter with tom@example.com. No known bug recorded.
- `arjun-add-to-cart-and-subscribe.spec.ts`: add Sencha to the cart, look for the cart or checkout, then subscribe. Known bug: the cart/checkout can't be found.
- `amelie-add-to-cart-and-subscribe.spec.ts`: add a tea and subscribe. Known bugs: an element that should be visible isn't, the email field has no label, and the page overflows at 200% zoom.
- `amelie-compare-teas-cart.spec.ts`: add Sencha (100 g), then Assam (50 g), and check the cart. Known bug: the cart shows only the last item.
