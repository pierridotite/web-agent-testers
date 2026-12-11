# Pebble Tea: persona test report

Site http://127.0.0.1:35791/, 2026-12-10. Personas: **paul** (Desktop Safari/WebKit, keyboard only, dark mode, en-US) and **amelie** (Pixel 7/Chromium, dark mode, fr-FR).

## Problems (most serious first)

### 1. The cart count in the header doesn't update after "Add to cart"
- **What happens:** clicking "Add <tea> to cart" (with the mouse, Enter or Space) leaves the header at "Cart (0)". The item is in fact added. The cart page lists it, and the header shows the right count after any page load. The only feedback is a short status line below the teas, which both testers missed. Paul concluded that adding "does nothing".
- **Where:** http://127.0.0.1:35791/ (header `#cart-link`)
- **Devices:** seen by both, Desktop Safari (paul) and Pixel 7 (amelie)
- **Screenshots:** `runs/paul/` and `runs/amelie/` (steps after the add)
- **Confidence:** high. Both testers saw it, and `shop.js` confirms it: `count()` isn't called after an add.
- **Impact:** shoppers think the add failed. They may add the tea again or give up. Paul never went on to check out.

### 2. The newsletter email field has no label
- **What happens:** the only name the field has is the placeholder "you@example.com", which disappears as soon as you type. Screen readers have no proper name for it.
- **Where:** http://127.0.0.1:35791/, under "News, once a season"
- **Devices:** both, Desktop Safari (paul) and Pixel 7 (amelie)
- **Screenshots:** `runs/paul/026.png`, `runs/amelie/011.png`
- **Confidence:** high. Both recorded it as a bug, and the page source confirms it.

### 3. Weak focus ring (minor)
- **What happens:** the keyboard focus indicator on links and buttons is about 3.4:1 against the background. That just passes, but it's hard to follow on a big screen.
- **Where:** http://127.0.0.1:35791/
- **Devices:** Desktop Safari, dark mode (paul)
- **Confidence:** low. The tester estimated it and didn't measure it as a bug.

### Not a site bug
- Paul reported "`/cart` returns 404, no cart page". The cart page is `/cart.html`, and the header "Cart" link goes there and works (amelie used it to order). Paul typed `/cart` by hand.
- The site is only in English, while amelie reads French. This is a design choice, not a defect.

## What works well
- The whole order path works on the phone: pick Assam 100 g, open the cart, enter amelie@example.com and place the order. The page then confirms "Thank you! Your order is on its way."
- The bag-size lists have labels. The newsletter Subscribe button works with the keyboard (Tab, then Enter) and changes to "Subscribed".
- Dark mode text is readable on both devices.

## Tests (`web-agent-testers/tests/`)
- `amelie-order.spec.ts`: choose Assam 100 g, add it, open the cart, enter the email and place the order. No known bugs recorded.
- `amelie-newsletter.spec.ts`: newsletter subscribe. Known bug: email field has no label.
- `paul-add-to-cart.spec.ts`: add Sencha with the keyboard. Known bug: header doesn't show "Cart (1)".
- `paul-newsletter.spec.ts`: newsletter subscribe with the keyboard. Known bug: email field has no label.

Note: neither tester wrote `runs/<persona>/report.md`, so this report is based on their returned summaries, the run logs and the site source.
