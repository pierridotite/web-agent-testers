# tom report

Persona: tom, iPhone SE (320x568), WebKit, en-GB. Tried: pick Sencha with 100 g bag, add to cart, look at cart, subscribe to newsletter with tom@example.com.

## Problems (most serious first)

1. No way to place an order. After "Add Sencha to cart" the only feedback is a line of text: "Sencha (100 g) is in your cart." There is no cart icon or count in the header, no cart page (/cart returns HTTP 404, console error), and no checkout or order button anywhere. Expected: a cart view with quantity, total and a checkout step. Page: http://127.0.0.1:40455/ . Screenshots: web-agent-testers/runs/tom/007.png, web-agent-testers/runs/tom/008.png. Confidence: sure about the missing cart page and checkout; the site may only be a demo, but the brief asks for ordering.
2. Newsletter email field has no label, only the placeholder "you@example.com" (flagged by wat bug name 7). Expected: a visible label. Screenshot: web-agent-testers/runs/tom/015.png. Confidence: sure.
3. Newsletter sign-up gives no confirmation text. The button only changes to "Subscribed" and keeps the typed address. Expected: a clear message, and the button should not look like a state change alone. Screenshot: web-agent-testers/runs/tom/013.png. Confidence: medium (the label change may be the intended feedback).
4. The "Sign in" link appears in the footer although the brief says no sign-in is needed. Low importance. Screenshot: web-agent-testers/runs/tom/007.png. Confidence: low.

## What worked well
- Bag size select and add button are clear and large enough (Subscribe button 118x44 px, measured).
- Page is readable on the small phone with no sideways scroll seen.

## Paths saved
- add-to-cart: choose Sencha, 100 g, add to cart, check the cart message. Known bugs: no cart page or checkout (problem 1).
- newsletter-signup: enter tom@example.com and subscribe, check "Subscribed". Known bugs: unlabelled email field (problem 2).
