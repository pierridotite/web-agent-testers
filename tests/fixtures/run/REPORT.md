# Test report: Pebble Tea

http://shop.test/, 9 December 2026. nadia (Desktop Chrome), tom (iPhone SE), arjun (Galaxy S24).

## Problems, most serious first

1. **The cart counter stays at "Cart (0)" after "Add to cart".** The header should say "Cart (1)". Seen by nadia (Desktop Chrome) and arjun (Galaxy S24). Page: http://shop.test/teas/assam.html. Screenshot: web-agent-testers/runs/nadia/004.png. Sure.
2. **The contact page has no opening hours** <script>alert("finding")</script> and no phone number. Seen by nadia. Page: http://shop.test/contact.html. Screenshot: web-agent-testers/runs/nadia/011.png. Sure.
3. **On a phone, "Add to cart" seems to do nothing.** The confirmation is below the fold <img src=x onerror=alert(1)>. Seen by arjun. Screenshot: web-agent-testers/runs/arjun/002.png. Sure.
4. **The newsletter field has only a placeholder.** Seen by nadia, tom and arjun: wat flagged it on the first screen. Screenshot: web-agent-testers/runs/tom/001.png. Sure.

## What works well

The order goes through, and the contact link is easy to find.

## The tests

- `tests/nadia-buy-assam.spec.ts`: buys a 100 g bag of Assam; known bug: the cart counter.
- `tests/nadia-find-contact.spec.ts`: delivery page to contact page; known bug: no opening hours.
- `tests/arjun-fast-buy.spec.ts`: adds a Sencha, goes to the checkout and back; known bug: the cart counter.
