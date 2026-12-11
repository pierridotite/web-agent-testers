# Pebble Tea test report

http://127.0.0.1:45647/, 2026-12-10. Personas: tom (iPhone SE, WebKit, en-GB) and arjun (Galaxy S24, Chromium, en-IN).

## Problems, most serious first

1. **The cart count doesn't change after "Add to cart", and no confirmation appears.** After "Add Sencha to cart", the header still reads "Cart (0)" and nothing confirms the add. "Cart (1)" appears only after you open the cart page. A shopper may tap again or think it failed.
   - Where: http://127.0.0.1:45647/ (tea list)
   - Seen by: tom (iPhone SE) and arjun (Galaxy S24)
   - Screenshots: `runs/tom/003.png`, `runs/arjun/003.png`
   - Confidence: both testers were sure, and I checked tom's screenshot. Neither test records this as a known bug: tom's check for "Cart (1)" was refused because it was false at that moment.
2. **The newsletter email field has no label.** Its only text is the placeholder "you@example.com", which disappears when you type. Screen readers find no name for the field.
   - Where: http://127.0.0.1:45647/ (newsletter section)
   - Seen by: tom and arjun
   - Screenshots: `runs/tom/012.png`, `runs/arjun/011.png`
   - Confidence: sure. Both testers recorded it as a known bug with `wat bug name`.
3. **The newsletter confirmation is easy to miss.** After you subscribe, only the button text changes, to "Subscribed". No message says what happens next.
   - Seen by: tom
   - Screenshot: `runs/tom/011.png`
   - Confidence: minor
4. **The cart and the newsletter are slow to reach on a phone.** The cart is only a header link, and nothing prompts you to open it after adding. The newsletter sits at the very bottom of a long page.
   - Seen by: arjun
   - Confidence: minor, the tester's own judgement

## What works well

- Ordering works on both phones: choosing the bag size (Sencha 100 g), adding to the cart, checking the cart and placing the order. The order shows "Thank you! Your order is on its way." and the cart resets to 0.
- The pages fit the small iPhone SE screen. Text contrast measured 16.97:1 on the Galaxy S24.

## Tests (`tests/`)

- `tom-order.spec.ts`: Sencha 100 g, add to cart, place the order, check the thank-you text. No known bugs.
- `tom-newsletter.spec.ts`: subscribe with a made-up email. Known bug: the email field has no label.
- `arjun-order.spec.ts`: Sencha 100 g, add to cart, place the order, check the thank-you text. No known bugs.
- `arjun-newsletter.spec.ts`: subscribe with a made-up email. Known bug: the email field has no label.

None of the tests guards the cart count bug (problem 1).
