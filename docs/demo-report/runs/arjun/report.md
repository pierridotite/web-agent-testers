# arjun

arjun, Galaxy S24 (Chromium), en-IN, more contrast on. He tried to order as fast as he could, then to get the free delivery with two bags.

## Problems

1. **"Add to cart" changes nothing on screen.** He tapped "Add Sencha to cart": no message in view, and the header still said "Cart (0)". Expected "Cart (1)". The cart page then listed "Sencha, 50 g", so it had worked. Page: http://127.0.0.1:4409/, screenshot `002.png`. Sure. Recorded as a bug in fast-buy.
2. **The cart says nothing about the free delivery.** The home page says "Free delivery from two bags." With two bags in the cart, the cart shows no delivery line, no price and no total. Expected "Free delivery" in the cart. Page: http://127.0.0.1:4409/cart.html, screenshot `009.png`. Sure that the cart does not say it; the delivery may still be free. Recorded as a bug in buy-two.

## What worked well

He placed an order in four steps from the home page, and the thank-you message is clear.

## Paths saved

- `fast-buy`: adds a Sencha, opens the cart, types an email and places the order. Known bug: the header does not say "Cart (1)" (step 2).
- `buy-two`: adds a Sencha and an Assam, then opens the cart. Known bug: no "Free delivery" in the cart (step 4).
