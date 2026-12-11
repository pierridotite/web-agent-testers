paul, Desktop Safari, en-US, keyboard only: add tea to cart, cart, newsletter.
Problems:
1. Add to cart does nothing: Enter and Space on "Add Sencha to cart" (100 g) leave Cart (0); cart page (/cart.html) says "Your cart is empty." Order could not be placed. Screenshots runs/paul/010.png, 017.png. Fairly sure.
2. Following the Cart link by keyboard: focus LOST on the new page (no element focused). /cart.html.
3. Newsletter email field has only a placeholder, no label (bug name 21). Subscribe gives only a button text change to "Subscribed", no clear message.
4. Focus indicators are visible but low contrast (about 2.7-3.5:1).
Worked: Tab order is logical; bag size select works by keyboard; newsletter subscribe works.
Paths: add-to-cart (bug: Cart (1) never appears), cart-link, newsletter.
