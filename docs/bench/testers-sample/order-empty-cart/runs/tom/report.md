# Report: tom (iPhone SE, webkit, en-GB)

Path tried: pick Sencha 100 g, add it to the cart, check the cart, place the order with tom@example.com, subscribe to the newsletter. Contact details (tom's persona goal) were not looked for; the user's task came first.

(Saved by the coordinator from the tester's returned text: the tester's file-writing tool refused the write.)

## Problems
1. **Cart count lags.** After "Add Sencha to cart" the header still read "Cart (0)" on http://127.0.0.1:45647/ (`web-agent-testers/runs/tom/003.png`). "Cart (1)" showed only on the cart page. The `expect visible "Cart (1)"` check was refused because it was false at that moment; not recorded as a bug. Fairly sure.
2. **Newsletter email field has no label.** Only a placeholder "you@example.com", which disappears when typing, on http://127.0.0.1:45647/ (`web-agent-testers/runs/tom/012.png`). Recorded with `wat bug name`. Sure.
3. **Newsletter feedback is thin.** After Subscribe, the button only changes to "Subscribed", with no message (`web-agent-testers/runs/tom/011.png`). Minor.

## What worked
Order confirmation: after "Place order" the cart page showed "Thank you! Your order is on its way." and the cart reset to 0 (`web-agent-testers/runs/tom/006.png`). Choosing the bag size, adding to cart, checking the cart and ordering all worked, and the pages fit the small screen.

## Paths saved
- `order` (`web-agent-testers/tests/tom-order.spec.ts`): Sencha 100 g, add to cart, place order. No recorded bugs.
- `newsletter` (`web-agent-testers/tests/tom-newsletter.spec.ts`): subscribe with the made-up email. Recorded bug: missing label on the email field.
