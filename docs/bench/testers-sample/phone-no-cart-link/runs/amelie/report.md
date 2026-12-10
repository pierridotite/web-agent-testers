# amelie report
Persona: amelie, Pixel 7 (412x839), Chromium, fr-FR, dark mode. Tried: browse teas, pick bag size, add to cart, compare a second tea, subscribe to newsletter.

## Problems (most serious first)
1. No checkout or order step found. The only cart feedback is a single line under the products. No cart link, no checkout button, no order form on the page. Page: http://127.0.0.1:40455/ (screenshot runs/amelie/006.png). Confidence: high on what is visible; may exist elsewhere but not reachable from the start page.
2. The cart shows only one item. After adding Sencha (100 g), then Assam (50 g), the message reads "Assam (50 g) is in your cart." and the Sencha line is gone. Expected both to stay. Screenshot runs/amelie/014.png. Confidence: high.
3. Cart message gives no quantity or total and is far from the buttons (below the three teas, needs scrolling to see it). Screenshot runs/amelie/006.png. Confidence: medium.
4. Newsletter email field has only a placeholder as its label ("you@example.com"); screen reader gets no name. Measured by `bug name`. Screenshot runs/amelie/009.png. Confidence: high.
5. At 200% zoom the page scrolls sideways: product cards are 220 px wide on a 206 px screen. Screenshot runs/amelie/010.png. Confidence: medium (200% zoom on a phone is a stress case).
6. Subscribe gives feedback only by changing the button to "Subscribed"; no confirmation sentence. Screenshot runs/amelie/008.png. Confidence: medium.

## Worked well
Bag-size selects and add buttons are clear; the Subscribe flow is quick and the button shows the state change.

## Paths saved
- add-to-cart-and-subscribe: pick Sencha 100 g, add to cart, subscribe newsletter. Known bugs: no checkout; no order placed; newsletter field unlabelled; zoom sideways scroll.
- compare-teas-cart: add Sencha then Assam, check cart message. Known bug: first item disappears from cart message.
