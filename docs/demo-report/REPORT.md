# Test report: Pebble Tea, the demo shop

http://127.0.0.1:4409/, the demo shop of this repository (`node tests/serve-demo.ts 4409`), 10 December 2026: nadia on Desktop Chrome, tom on iPhone SE (WebKit), arjun on Galaxy S24.

## Problems

1. **The cart counter stays at "Cart (0)" after "Add to cart".** The tea is added: the cart page lists it and counts it. But on the page where it is added, the header still says "Cart (0)" instead of "Cart (1)". Page: http://127.0.0.1:4409/. Seen by nadia (Desktop Chrome, `runs/nadia/003.png`), tom (iPhone SE, `runs/tom/007.png`) and arjun (Galaxy S24, `runs/arjun/002.png`). Sure: all three recorded it as a bug.
2. **On a phone, "Add to cart" changes nothing on screen.** The message that the tea is in the cart shows below the fold, and the header still says "Cart (0)", so tom and arjun could not tell if the tap worked. Page: http://127.0.0.1:4409/. iPhone SE and Galaxy S24, `runs/tom/007.png` and `runs/arjun/002.png`. Sure.
3. **No way to contact the shop.** The home page has no phone number, no address and no link to a contact page, and /contact.html answers HTTP 404 "Not found", with an error in the console. Pages: http://127.0.0.1:4409/ and http://127.0.0.1:4409/contact.html. Seen by tom on iPhone SE, `runs/tom/004.png` and `runs/tom/005.png`. Sure.
4. **The cart shows no price and no total.** It lists the teas and asks for an email, then "Place order". Page: http://127.0.0.1:4409/cart.html. Seen by nadia on Desktop Chrome, `runs/nadia/004.png`. Sure.
5. **The cart says nothing about the free delivery.** The home page says "Free delivery from two bags.", but with two bags in the cart there is no delivery line. Page: http://127.0.0.1:4409/cart.html. Seen by arjun on Galaxy S24, `runs/arjun/009.png`. Sure that the cart does not say it; the delivery may still be free.
6. **The newsletter field has only a placeholder.** Its only name is "you@example.com", and `wat` flagged it on the home page. Once an email is typed, nothing says what the field is for, and after "Subscribe" only the button text changes. Page: http://127.0.0.1:4409/. Seen by nadia on Desktop Chrome (`runs/nadia/008.png`, `runs/nadia/009.png`) and tom on iPhone SE (`runs/tom/003.png`). Sure.
7. **The price does not change with the bag size.** Assam says 7 EUR with 50 g and with 100 g chosen. Page: http://127.0.0.1:4409/. Seen by nadia on Desktop Chrome, `runs/nadia/003.png`. Not sure: it may be on purpose.

## What works well

Choosing a bag size, the cart and the order work on the three devices, and the thank-you message is clear. On the phones, the pages fit the screen: no sideways scrolling and no target flagged as too small.

## The tests

- `tests/nadia-buy-assam.spec.ts`: buys 100 g of Assam and places the order. Known bugs: no "Cart (1)" after adding, no "Total" in the cart.
- `tests/nadia-newsletter.spec.ts`: subscribes to the newsletter. No known bug.
- `tests/tom-find-contact.spec.ts`: scrolls to the end of the home page, then opens /contact.html. Known bug: no "Contact" on the home page.
- `tests/tom-add-to-cart.spec.ts`: adds a Sencha and opens the cart. Known bug: no "Cart (1)" after adding.
- `tests/arjun-fast-buy.spec.ts`: adds a Sencha, opens the cart and places the order. Known bug: no "Cart (1)" after adding.
- `tests/arjun-buy-two.spec.ts`: adds a Sencha and an Assam, then opens the cart. Known bug: no "Free delivery" in the cart.
