# tom

tom, iPhone SE (WebKit), en-GB. He tried to find how to get in touch with the shop, then to add a tea to the cart, with little time.

## Problems

1. **No way to contact the shop.** He scrolled the home page to the end: no phone number, no address, no link to a contact page. The footer only says the shop is made up. Then he tried /contact.html: the server answered HTTP 404 "Not found", and the console showed "Failed to load resource: the server responded with a status of 404 (Not Found)". Pages: http://127.0.0.1:4409/ and http://127.0.0.1:4409/contact.html, screenshots `004.png` and `005.png`. Sure. Recorded as a bug in find-contact.
2. **"Add to cart" changes nothing on his screen.** He tapped "Add Sencha to cart": no message in view, and the header still said "Cart (0)", so he could not tell if it worked. The message is below the fold on this small screen. Expected "Cart (1)" in the header. The cart page then listed "Sencha, 50 g". Page: http://127.0.0.1:4409/, screenshot `007.png`. Sure. Recorded as a bug in add-to-cart.
3. **The newsletter field has only a placeholder.** The screen list flagged it once it was in view: its only name is "you@example.com". Page: http://127.0.0.1:4409/, screenshot `003.png`. Sure.

## What worked well

The pages fit the small screen: no sideways scrolling and no target flagged as too small.

## Paths saved

- `find-contact`: scrolls to the end of the home page, then opens /contact.html. Known bug: no "Contact" on the home page (step 4).
- `add-to-cart`: adds a Sencha and opens the cart. Known bug: the header does not say "Cart (1)" (step 2).
