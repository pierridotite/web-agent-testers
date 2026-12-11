# Pebble Tea test report

Site: http://127.0.0.1:37905/ (Pebble Tea, made-up local shop). Date: 2026-12-10. Personas: lena (iPhone 15 Pro Max, WebKit, German, reduced motion), nadia (Desktop Chrome, Chromium, en-GB), paul (Desktop Safari, WebKit, en-US, dark mode, keyboard only).

Note on the source: none of the three testers wrote its `runs/<persona>/report.md`. Each said its brief told it to return findings directly, but the brief didn't say that. This report merges what they returned, checked against the run logs (`runs/<persona>/log.jsonl`) and screenshots. Where a tester's claim didn't match its log, the log wins, and the entry says so.

## Problems, most serious first

### 1. The cart count in the header doesn't update after "Add to cart"
- **What happens:** After you add a tea, the page says "Sencha (… g) is in your cart.", but the header link still reads **Cart (0)**. It shows Cart (1) only after you go to `/cart.html`.
- **Where:** `/` (home), header link "Cart".
- **Seen by:** all three (Chrome desktop, Safari desktop, iPhone).
- **Evidence:** Nadia's log (step 4) and paul's log (step 17) both show "Cart (0)" still on the page after the add. On the cart page the same link reads "Cart (1)": `runs/nadia/004.png`, and step 22 of paul's log.
- **Confidence:** high, because all three logs agree.
- **Not in any test:** the testers tried to record it with the wrong check type (`bug visible "Cart (0)"` instead of `bug visible "Cart (1)"`), and `wat` rejected it. So no replay test guards it yet.

### 2. The cart shows no prices, no total and no delivery cost
- **What happens:** `/cart.html` lists only "Sencha, 100 g" with the email field and "Place order". You can't see what the order will cost before placing it. On the home page, each tea shows one price, so it isn't clear whether the 100 g bag costs more than the 50 g one. The confirmation ("Thank you! Your order is on its way.") repeats neither the items, the total nor the email.
- **Where:** `/cart.html`, `/`.
- **Seen by:** nadia (Chrome desktop).
- **Screenshot:** `runs/nadia/004.png`.
- **Confidence:** high for the cart, which the screenshot confirms. Medium for the bag-size price, which nadia observed and I did not check on a screenshot.

### 3. The newsletter email field has no label
- **What happens:** The field has only the placeholder "you@example.com", so its accessible name is the placeholder. Screen readers announce it poorly, and the hint disappears once you type.
- **Where:** `/`, the newsletter form.
- **Seen by:** all three.
- **Screenshots:** `runs/lena/009.png`, `runs/paul/010.png`, `runs/nadia/010.png`.
- **Confidence:** high. It is recorded as a known bug in each newsletter test.

### 4. Feedback after "Add to cart" and "Subscribe" is easy to miss
- **What happens:** On the big iPhone, the "is in your cart" message appears below the fold, and with the header count stale (problem 1), you see nothing happen. After "Subscribe", the only feedback is that the button text changes to "Subscribed".
- **Where:** `/`.
- **Seen by:** lena (iPhone 15 Pro Max). Paul and nadia also mentioned that the only newsletter feedback is the button text.
- **Confidence:** medium.

### 5. Focus isn't moved after "Place order" (keyboard users)
- **What happens:** After Enter on "Place order", no element has focus, so a keyboard or screen-reader user isn't taken to the "Thank you" message.
- **Where:** `/cart.html`.
- **Seen by:** paul (Safari, keyboard only), step 27 of his log, screenshot `runs/paul/026.png`.
- **Confidence:** medium.
- **Paul's wider claim:** he also reported "focus lost after every page change" and after Shift+Tab past the first link. In the log, these are focus going to the document on a new page load and leaving the page past its first or last element. That is normal browser behaviour, so I didn't keep it as a problem.
- **Focus contrast:** the focus ring is visible on every control he tabbed to, but the change is faint (contrast up to about 3.5:1). That is a minor point.

### 6. No legal pages, and a "Sign in" link on a shop with no sign-in
- **What happens:** The footer has only a "Sign in" link. There are no links to privacy, terms or returns, and `/privacy` returns 404. A guessed `/cart` also returns 404 (the cart is `/cart.html`).
- **Where:** `/` footer.
- **Seen by:** lena (iPhone).
- **Confidence:** medium. Lena tried only `/privacy` and `/cart`.

## What works well

Every persona could pick a tea and a bag size, add it, open the cart, place an order with an @example.com email ("Thank you! Your order is on its way."), and subscribe to the newsletter. The whole path works with the keyboard alone in Safari, and the focus ring is visible on every control. With reduced motion on, nothing moves on the page (no animation, transition or video).

## Tests (`web-agent-testers/tests/`)

| File | Path it guards | Known bugs it reports |
|---|---|---|
| `lena-newsletter-and-add.spec.ts` | Pick Sencha 100 g, add, see "in your cart" message, subscribe | Newsletter field has no label |
| `lena-order.spec.ts` | Add Assam, open cart, place order, see thank-you text | none |
| `nadia-order.spec.ts` | Pick Sencha 100 g, add, open cart, enter email, place order | none (stale cart count not recorded) |
| `nadia-newsletter.spec.ts` | Subscribe, button becomes "Subscribed" | Newsletter field has no label |
| `paul-order.spec.ts` | Keyboard only: Sencha 50 g, add, cart, email, place order, thank-you text | none |
| `paul-newsletter.spec.ts` | Keyboard only: subscribe, "Subscribed" | Newsletter field has no label |
