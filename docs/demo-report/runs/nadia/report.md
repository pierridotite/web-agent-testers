# nadia

nadia, Desktop Chrome (Chromium), en-GB. She tried to buy a 100 g bag of Assam and check the price before paying, then to sign up for the newsletter.

## Problems

1. **The cart counter stays at "Cart (0)" after "Add to cart".** The message under the teas says "Assam (100 g) is in your cart.", but the header still says "Cart (0)". Expected "Cart (1)". The cart page then lists the Assam, so it was added. Page: http://127.0.0.1:4409/, screenshot `003.png`. Sure. Recorded as a bug in buy-assam.
2. **The cart shows no price and no total.** It lists "Assam, 100 g" and asks for an email, then "Place order", with no price, no delivery cost and no total. Page: http://127.0.0.1:4409/cart.html, screenshot `004.png`. Sure. Recorded as a bug in buy-assam.
3. **The price does not change with the bag size.** Assam says 7 EUR with 50 g and with 100 g chosen. Expected a higher price for 100 g, or a price per gram. Page: http://127.0.0.1:4409/, screenshot `003.png`. Not sure: it may be on purpose, but nothing says so.
4. **The newsletter field has only a placeholder.** The screen list flagged it on every screen of the home page: its only name is "you@example.com". Once she typed her email, nothing on screen says what the field is for. After "Subscribe", only the button text changes, to "Subscribed". Page: http://127.0.0.1:4409/, screenshots `008.png` and `009.png`. Sure.

## What worked well

Choosing the bag size and placing the order worked the first time, and the thank-you message is clear.

## Paths saved

- `buy-assam`: chooses 100 g of Assam, adds it, opens the cart, types an email and places the order. Known bugs: the header does not say "Cart (1)" (step 3), the cart has no "Total" (step 4).
- `newsletter`: types an email in the newsletter field and subscribes. No known bug.
