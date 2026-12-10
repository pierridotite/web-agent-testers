# nadia: Desktop Chrome, en-GB, bought a bag of Assam and looked for the opening hours

## Problems, most serious first

1. **The cart counter stays at "Cart (0)" after "Add to cart".** The message says the Assam is in the cart, but the header should say "Cart (1)". Page: http://shop.test/teas/assam.html. Screenshot: web-agent-testers/runs/nadia/004.png. Sure: recorded as a bug.
2. **The contact page has no opening hours.** I expected them next to the address. Page: http://shop.test/contact.html. Screenshot: 011.png. Sure.
3. **The newsletter field has only a placeholder.** wat flagged it on the first screen: no label, only "you@example.com". Screenshot: 001.png. Sure.

## What worked well

The order went through with a made-up email, and the thank-you message is clear.

## Paths saved

- `buy-assam`: buys a 100 g bag of Assam. Known bug: the cart counter.
- `find-contact`: from the delivery page to the contact page. Known bug: no opening hours.
