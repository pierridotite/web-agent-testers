# nadia, Desktop Chrome, en-GB: browsed teas, ordered Assam, subscribed to newsletter.

## Problems
1. Wrong bag size in cart (serious). I chose Assam 100 g, clicked "Add Assam to cart"; message and cart say "Assam, 50 g". Order is placed with the wrong size. http://127.0.0.1:32919/cart.html, screenshot web-agent-testers/runs/nadia/004.png. Sure.
2. No prices in cart: no line price, no total, no delivery cost, and no price difference between 50 g and 100 g on the home page (price shown, "8 EUR", does not say per which size). Hard for an accountant to check what she pays. Sure.
3. Newsletter email field has only a placeholder, no label (bug name check recorded). Screenshot 008.png. After Subscribe, only the button text changes to "Subscribed"; no clear confirmation message.
4. Cart "Place order" confirmation says "on its way" with no order summary or total.

## Worked well
Add to cart, cart count update, order with email, thank-you message.

## Paths
- order-assam: select 100 g, add, cart, place order. Bug: cart shows 50 g.
- newsletter: subscribe with nadia@example.com. Bug: unlabeled field.
