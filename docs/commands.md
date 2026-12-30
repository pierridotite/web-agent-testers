# Commands

`wat` is the command line in the plugin. Each tester drives its own browser with it, and
`wat compile` turns traces into tests. The plugin runs it as
`node "${CLAUDE_PLUGIN_ROOT}/scripts/wat.ts" <command>`. From a clone of this repository, run
`node plugins/web-agent-testers/scripts/wat.ts <command>`. Below it is written `wat`.

Files go to `web-agent-testers/` in the current folder.

## A short session

On the [demo shop](../demo-site/), served with `node tests/serve-demo.ts 4412`. The screens
printed after `select`, `click` and `save` are left out.

```
$ wat start http://127.0.0.1:4412/ --as nadia
nadia opened http://127.0.0.1:4412/ on Desktop Chrome in chromium 158.0.8127.88, en-GB
screenshot: web-agent-testers/runs/nadia/001.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4412/ "Pebble Tea - loose leaf tea"  tab 1 of 1  steps in this path: 1
the page does not scroll
[1] link "Pebble Tea"
[2] link "Cart (0)"
[3] text "Loose leaf tea, sent in two days"
...
[12] text "Bag size"
[13] combobox "Bag size" value "50 g" options: 50 g | 100 g
[14] button "Add Assam to cart"
...
[21] textbox "you@example.com" (no label: only a placeholder)
[22] button "Subscribe"
$ wat select 13 "100 g" --why "She wants the bigger bag"
$ wat click 14 --why "Adds the Assam to her cart"
$ wat expect visible "Assam (100 g) is in your cart."
check recorded on the last step: {"kind":"visible","target":{"text":"Assam (100 g) is in your cart."}}
$ wat bug visible "Cart (1)"
bug recorded on the last step: {"kind":"visible","target":{"text":"Cart (1)"}}
$ wat save buy-assam
trace: web-agent-testers/traces/nadia-buy-assam.trace.json
test: web-agent-testers/tests/nadia-buy-assam.spec.ts
The browser is back on the start page with a fresh session, for the next path:
$ wat stop
stopped nadia
```

## Set up

### wat setup

```
wat setup
wat setup --check
```

Installs Playwright 1.63.0 with npm into `~/.web-agent-testers`, has it download Chromium,
WebKit and Firefox into its own folder ([which](browsers.md#setting-up)), then starts each
engine once, headless, as `wat start` would, and says which personas use it. Run it once.
With `--check`, it installs nothing and only starts the engines:

```
Checking that the browsers start (Playwright 1.63.0 in /home/you/.web-agent-testers/node_modules/playwright):
chromium: starts (nadia: Desktop Chrome, amelie: Pixel 7, arjun: Galaxy S24)
webkit: starts (paul: Desktop Safari, tom: iPhone SE, lena: iPhone 15 Pro Max)
firefox: starts (ines: Desktop Firefox)
Ready: Chromium, WebKit and Firefox start.
```

When an engine does not start, it says what to do, and exits with code 1 once all are
checked. A browser that is not downloaded gets the command that downloads it, with the full
paths of your Node and of the Playwright `wat` uses, so that it can be pasted as it is:

```
firefox: does not start (ines: Desktop Firefox)
  Its browser is not downloaded (Executable doesn't exist at .../firefox-1543/firefox/firefox). Download it with:
    "/usr/bin/node" "/home/you/.web-agent-testers/node_modules/playwright/cli.js" install firefox
  Then check again with: wat setup --check
1 of 3 browser engines do not start: the personas that need them cannot test until they do.
```

On Linux, WebKit and Firefox need system libraries. When some are missing, it names them and
gives the `install-deps` command that installs them on Debian or Ubuntu (WSL included), with
`sudo`, or the
[Playwright page](https://playwright.dev/docs/browsers#install-system-dependencies) for other
systems. `wat start` gives the same message when the persona's engine does not start.

`wat` uses the first Playwright it finds: the folder in `WAT_PLAYWRIGHT`, the `playwright`
package of the project in the current folder, then the one `wat setup` installed.

```
wat setup --axe
```

With `--axe`, it installs axe-core 4.14.1 into `~/.web-agent-testers` (`WAT_HOME`), never into
your project, for [`wat axe`](#wat-axe). It is an option: nothing else needs it.

### wat personas

```
wat personas
```

Prints the personas: id, device, engine, language and profile, then the goal. Three of the
seven:

```
nadia    Desktop Chrome     chromium en-GB  Accountant, 41, on a laptop at work, compares offers carefully and reads the small print.
         goal: Understand what the site offers and its price, then do the main action end to end.
ines     Desktop Firefox    firefox  es-ES  Teacher, 38, reads Spanish, prepares her lessons on the school's desktop computer, where Firefox is the only browser.
         goal: Do the main action end to end, and report anything that looks broken or does not respond in Firefox.
tom      iPhone SE          webkit   en-GB  Plumber, 46, checks websites on an old small iPhone between jobs, has little time.
         goal: Find out what the site offers and how to get in touch, in under two minutes.
```

It checks each persona too. One with a mistake is printed as `error:` and what to change, and
`wat personas` then exits with code 1; the others can be used. See [Personas](personas.md).

### wat accounts

```
wat accounts
```

Lists the test accounts of `web-agent-testers/accounts.json` and says, for each field, whether
its environment variable is set. It never prints a value. With the demo shop's
[accounts.json](../examples/accounts.json), and only the first account's variables set:

```
Test accounts in web-agent-testers/accounts.json (each field's environment variable; wat never prints a value):
  shopper: email SHOP_EMAIL (set), password SHOP_PASSWORD (set)
  regular: email REGULAR_EMAIL (NOT SET), password REGULAR_PASSWORD (NOT SET), code REGULAR_CODE_COMMAND (a command, NOT SET)
Type a field with: wat fill N --account shopper.email
3 variable(s) not set: set them in the environment wat runs in. The fields that are set can be used.
```

It exits with code 1 while a variable is not set. The file holds variable names only: `wat`
refuses a value in it. A field with `"command": true` names a command that prints the value,
such as the latest one-time code of a test mailbox. Where accounts, secrets and sign-ins are
kept, and what is hidden: [Security](security.md).

### wat help

`wat help`, or `wat` alone, prints the list of commands. An unknown command prints it too,
and exits with code 2.

## Browsers

### wat start

```
wat start <url> --as <persona>
```

Opens the address in a new headless browser for the persona, says on which device and engine,
then prints the screen as `wat look` does:

```
nadia opened http://127.0.0.1:4412/ on Desktop Chrome in chromium 158.0.8127.88, en-GB
```

The address starts with `http://` or `https://`, and every path of this browser starts there.
The browser keeps running between commands, until `wat stop`.

These flags change the persona for this browser only:

| Flag | Changes |
|---|---|
| `--goal "..."` | the goal, and so the title of the tests |
| `--device "Pixel 7"` | the Playwright device; `desktop` is short for Desktop Chrome |
| `--browser firefox` | the engine, `chromium`, `webkit` or `firefox`, instead of the device's own ([engines](personas.md#engines)) |
| `--locale fr-FR` | the language |
| `--dark` | dark mode |
| `--reduce-motion` | reduced motion |
| `--increase-contrast` | high contrast |
| `--profile "..."` | the profile, for an id that is not in `personas.json` |
| `--signed-in` | starts from the sign-in saved by [`wat save-signin`](#wat-save-signin) |

An id that is not in `personas.json` starts as "A visitor" on Desktop Chrome, with the goal
"Use the main feature of the site", changed by the flags above. A persona id is lowercase
letters, digits and dashes. If this persona's browser already runs, it is stopped first, and a
path it did not save is lost. A persona that already has a [run log](#the-run-log) in this
folder goes on with it: new screenshots are numbered after the earlier ones.

A persona with a mistake, such as an unknown device or a phone on Firefox, is refused before
any browser starts, with what to change. When the persona's engine does not start, `wat` says
what to install, as [`wat setup`](#wat-setup) does. For anything else, it prints the end of the
browser's log, `web-agent-testers/run/<persona>.log`.

### wat stop

```
wat stop [--as <persona>] [--all]
```

Closes the persona's browser and prints `stopped nadia`. `--all` closes every browser started
from this folder. A path not saved with `wat save` is lost.

A browser that ended on its own, or was killed, does not block `wat stop` or a new
`wat start`: they forget it. The page commands say what to do:

```
$ wat look
The browser of nadia does not answer (TypeError): start it again with "wat start"
$ wat stop
stopped nadia
```

## Read the screen

### wat look

```
wat look
```

Prints the screen again and does nothing: no step is recorded. Every page command prints the
same kind of screen:

```
screenshot: web-agent-testers/runs/nadia/003.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4412/ "Pebble Tea - loose leaf tea"  tab 1 of 1  steps in this path: 3
scrolled 0 of 25 px
[1] link "Pebble Tea"
[2] link "Cart (0)"
...
[13] combobox "Bag size" value "100 g" options: 50 g | 100 g
[14] button "Add Assam to cart" (focused)
...
[20] text "Assam (100 g) is in your cart."
[21] text "News, once a season"
[22] textbox "you@example.com" (no label: only a placeholder)
[23] button "Subscribe"
```

- `screenshot`: a new screenshot after each command, and the size of the screen in CSS pixels.
- `page`: the address, the title, the tab you are in and how many are open, and the number of
  steps in the path so far.
- `other tab:` one line per other open tab, with its number, address and title
  ([tabs](#tabs)).
- How far the page is scrolled, or `the page does not scroll`. When the page is wider than the
  screen:
  `WARNING: the page is wider than the screen (600 px for 375 px): it scrolls sideways, or shows zoomed out`.
- One line per element a person can see on the screen now, in page order: controls (`link`,
  `button`, `textbox`, `combobox`, `checkbox`, `field`...) and texts. Hidden, covered and
  off-screen elements are left out. A number is valid until the next command.
- After an element: its `value`, the `options` of a list, `(focused)`,
  `(small target WxH)` for a control under 24 px wide or high (a link inside a sentence is
  left out, as WCAG 2.5.8 does), `(no label: only a placeholder)`, the format a date, time,
  colour or number field takes, such as `(date: fill with YYYY-MM-DD, such as 2026-12-24)`
  ([wat fill](#wat-fill)), and `(in frame "Gift card")` for an element of an iframe
  ([iframes](#iframes)).
- `not listed: the iframe "..." (...) is from another origin`, for an iframe it cannot read.
- `accessibility: N control(s) with no name:` and their numbers, when controls have no
  accessible name, and `accessibility: N iframe(s) with no title`.
- `SINCE THE LAST SCREEN:` what happened meanwhile: page errors, console errors, HTTP errors
  (status 400 and over), failed requests, and a tab the site opened or closed. A message seen
  again with other numbers in it is counted once.

### Iframes

The elements of an iframe from the same site are listed with the others, marked with the
title of the iframe, and the commands use them the same way. An iframe from another origin,
such as a payment form on its provider's domain or a `sandbox` iframe, cannot be read: the
screen says so, and the screenshot shows it. On the gift card page of the demo shop:

```
$ wat start http://127.0.0.1:4412/gift.html --as nadia
...
[3] text "Give tea"
[4] text "A gift card for our teas, sent by email."
[5] text "Amount" (in frame "Gift card")
[6] combobox "Amount" value "10 EUR" options: 10 EUR | 25 EUR | 50 EUR (in frame "Gift card")
[7] text "Their email" (in frame "Gift card")
[8] textbox "Their email" (in frame "Gift card")
[9] button "Add the gift card to the cart" (in frame "Gift card")
[10] text "Where our tea grows"
not listed: the iframe "Map of our tea gardens" (about:srcdoc) is from another origin
```

The test finds the iframe by its title, then the element in it
([frames](compiler.md#iframes)).

## Act

Each of these commands adds one step to the path, then prints the new screen. N is a number
from the last screen. Before it acts, `wat` picks the locator the test will use and checks on
the page that it finds exactly this element, then acts through it
([locators](compiler.md#locators)). An action that fails is not recorded.

### wat click

```
wat click N
```

Clicks element N.

### wat hover

```
wat hover N
```

Moves the mouse over element N, for menus and buttons that only show under the mouse.

### wat fill

```
wat fill N "text"
wat fill N --secret PASSWORD
wat fill N --param EMAIL ["text"]
```

Replaces the text of field N. `wat fill N ""` empties it.

A date, time, month, week, colour, number or range field takes one format whatever the
persona's language, and the screen says which. `fill` refuses another one before it types:

```
$ wat fill 6 "24/12/2026"
failed: A date field takes YYYY-MM-DD, such as 2026-12-24 (the screen shows it in the persona's format, fill takes this one)
$ wat fill 6 "2026-12-24"
...
[6] field "Delivery day" value "2026-12-24" (date: fill with YYYY-MM-DD, such as 2026-12-24) (focused)
```

The formats: date `YYYY-MM-DD`, time `HH:MM` on 24 hours, date and time `YYYY-MM-DDTHH:MM`,
month `YYYY-MM`, week `YYYY-Www`, colour `#rrggbb`, number, and for a slider a number between
its bounds, on its steps ([why](browsers.md#what-changes-from-one-engine-to-another)).

- `--secret NAME` types the value of the environment variable `NAME`. The trace and the test
  keep the name, never the value, and the test reads it again at replay.
- `--param NAME` does the same for a value that is not secret, such as an email: it types the
  value of `NAME`, or the text given after it when `NAME` is not set.
- `--account shopper.password` types a field of a test account ([wat accounts](#wat-accounts)),
  as a secret. The screen shows `value "[secret SHOP_EMAIL]"`, and a password field
  `value "(hidden)"`.

### wat select

```
wat select N "option"
```

Chooses the option with this text in list N, as the screen shows it after `options:`.

### wat check

```
wat check N
```

Ticks checkbox or radio button N.

### wat uncheck

```
wat uncheck N
```

Unticks checkbox N.

### wat press

```
wat press Enter
wat press Shift+Tab
wat press ControlOrMeta+a
wat press /
```

Presses a key on the element that has focus: `Enter`, `Escape`, `Tab`, `Backspace`, `Space`,
`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `PageUp`, `PageDown`, or one
character of a US keyboard, such as `/`. Modifiers come first, joined with `+`: `Shift`,
`Control`, `Alt` and `ControlOrMeta`. `Tab` moves to the next control, as a keyboard user does,
and `Shift+Tab` to the one before.

Two keys are refused, with what to do instead, so that the test replays the same everywhere:

```
$ wat press Meta+a
failed: Write ControlOrMeta instead of Meta (ControlOrMeta+a): it is Cmd on a Mac and Ctrl elsewhere, so the test replays on every system
$ wat press ArrowUp
failed: Keys inside a date field differ between browsers: in Chromium and Firefox, Tab and the arrows move between the parts of the date; in WebKit, Tab leaves the field. Type the value with "wat fill" (YYYY-MM-DD, such as 2026-12-24), then go on with a command on another element (fill, select, check, click), or press Enter to send the form.
```

The second one is for any key but Enter while a date, time, month or week field has focus.

After a key, the screen says where the focus went and whether a person can see it:

```
[9] button "Save my ranking" (focused)
focus: [9] button "Save my ranking", shown: 784 px around it change with the focus, by up to 18.2:1
```

### wat scroll

```
wat scroll down|up|left|right
wat scroll down N
```

Scrolls the page by 60% of the screen's height (or width), down when no direction is given.
With a number, it scrolls the box element N is in, such as a side pane or a toolbar, and the
test scrolls the same box. When the page itself cannot scroll that way, `wat scroll` scrolls
the largest box on the screen that can, records it as a scroll of that box, and says so under
`SINCE THE LAST SCREEN`.

### wat back

```
wat back
```

Goes back to the previous page, like the browser's Back button.

### wat goto

```
wat goto /path
```

Opens a page of the site under test by its path: `/cart.html`, `/search?q=tea`, `/#/active`.
An address on another site is refused: follow the site's own links to leave it.

### wat upload

```
wat upload N <file> [<file> ...]
```

Gives file field N, or its label, files from `web-agent-testers/fixtures/`. Put made-up files
there, never a real document. The screen marks a file field with how to use it:

```
$ wat upload 5 tea-photo.png --why "She sends the photo of her Assam"
...
[5] text "Choose a photo" value "tea-photo.png" (file picker: "wat upload 5 <file>")
[6] text "Chosen: tea-photo.png (24 x 24 pixels)"
...
$ wat upload 5 passwords.txt
failed: There is no file "passwords.txt" in /home/you/shop/web-agent-testers/fixtures: put a made-up file there (never a real document), then upload it
```

A field that takes one file refuses several. The test reads the same file from the
`fixtures/` folder next to its `tests/` folder:
`await page.getByText("Choose a photo", { exact: true }).setInputFiles(fixture("tea-photo.png"));`.

### wat drag

```
wat drag N M
```

Drags element N and drops it on the middle of element M. The screen marks what can be
dragged. On the ranking page of the demo shop:

```
[5] text "Assam" (draggable: "wat drag 5 <number to drop it on>")
[6] text "Sencha" (draggable: "wat drag 6 <number to drop it on>")
[7] text "Rooibos" (draggable: "wat drag 7 <number to drop it on>")
$ wat drag 7 5 --why "Rooibos is her favourite"
...
[5] text "Rooibos" (draggable: "wat drag 5 <number to drop it on>")
[6] text "Assam" (draggable: "wat drag 6 <number to drop it on>")
[7] text "Sencha" (draggable: "wat drag 7 <number to drop it on>")
```

The test does the same with `dragTo`.

### wat dialog

```
wat dialog accept
wat dialog accept "text"
wat dialog dismiss
```

Answers the dialog the page shows: an alert, a confirmation, a prompt, or the question a page
asks before it is left. `accept` is OK (or Leave), after typing the text in a prompt;
`dismiss` is Cancel (or Stay). The text takes `--secret`, `--param` and `--account` as
`wat fill` does. While a dialog is open, the page waits for the answer and other commands are
refused with what to do. A dialog in another tab is closed as a test would close it, and the
screen says so. `wat expect dialog "message"` checks what the last dialog said. In the trace
and the test: [dialog](trace.md#dialog).

## Tabs

A link with `target="_blank"` or a chat window opens a new tab. The tester stays where it is,
and the screen says that the tab opened and how to go to it. Each tab has a number, from 1, in
the order the tabs opened. On the help page of the demo shop:

```
$ wat click 5 --why "She reads the delivery terms before ordering"
screenshot: web-agent-testers/runs/nadia/002.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4412/help.html "Help - Pebble Tea"  tab 1 of 2  steps in this path: 2
the page does not scroll
other tab: [2] http://127.0.0.1:4412/terms.html "Delivery terms - Pebble Tea" ("wat tab 2" goes to it)
...
[5] link "delivery terms" (focused)
...
SINCE THE LAST SCREEN:
  the site opened tab 2 (/terms.html): "wat tab 2" goes to it
```

### wat tab

```
wat tab N
```

Goes to tab N. The steps after it act in that tab, and the test does the same:

```
$ wat tab 2
screenshot: web-agent-testers/runs/nadia/003.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4412/terms.html "Delivery terms - Pebble Tea"  tab 2 of 2  steps in this path: 3
the page does not scroll
other tab: [1] http://127.0.0.1:4412/help.html "Help - Pebble Tea" ("wat tab 1" goes to it)
[1] link "Pebble Tea"
[2] link "Cart (0)"
[3] text "Delivery terms"
[4] text "Free delivery from two bags. One bag costs 4 EUR to send."
...
```

It waits a few seconds for a tab the site is still opening. A tab that is not open, or the tab
you are in, is refused.

### wat close

```
wat close
```

Closes the tab you are in, and goes on in tab 1. The only tab cannot be closed: save the path
instead.

When the site closes the tab you are in, such as a chat window that closes once the message is
sent, the path goes on in tab 1 too, and this is recorded as a step:

```
$ wat click 4
screenshot: web-agent-testers/runs/nadia/009.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4412/help.html "Help - Pebble Tea"  tab 1 of 1  steps in this path: 9
...
[9] text "Thanks for your message. We answer by email within a day."
SINCE THE LAST SCREEN:
  the site closed tab 2, the one you were in: you are back in tab 1 (recorded as a step)
```

The whole path is in [examples/traces/nadia-read-the-terms.trace.json](../examples/traces/nadia-read-the-terms.trace.json),
and its test in [examples/tests/](../examples/tests/nadia-read-the-terms.spec.ts).

## Check

A check is added to the last step of the path, and the test checks it at the same point. A
text is the whole text of an element, exactly. When several elements have that text, `visible`
checks the one on your screen and says which; to check another one, give its number instead:
`wat expect visible 12`. The options of a closed drop-down list are not visible.

### wat expect

```
wat expect visible N
wat expect visible "text"
wat expect hidden "text"
wat expect url /path
wat expect title "text"
wat expect dialog "message"
wat expect focused N
```

Records something that is true now and must stay true:

- `visible`: element N, or an element with this text, is visible on the page (scrolled into
  view or not).
- `hidden`: no element with this text, or found like element N, is visible.
- `url`: the page's path and query. A `#hash` counts only when you give one.
- `title`: the page's title.
- `dialog`: what the last dialog of the page said.
- `focused`: element N, or the element with this text, has the keyboard focus.

It prints `check recorded on the last step:` and the check. It is refused when the check is
false now: if it should be true, it is a bug.

#### Accessibility checks

```
wat expect size N
wat expect name N
wat expect contrast N
wat expect zoom
wat expect motion [N]
```

They are measured on the page, and print what was measured and a screenshot where it is
ringed: green holds, red fails, amber not measured.

- `size`: control N is at least 24 x 24 px (WCAG 2.5.8).
- `name`: control N has a name that is not only a placeholder.
- `contrast`: the text of element N has the contrast its size needs.
- `zoom`: at 200% zoom, nothing scrolls sideways, is cut off, or covers another text.
- `motion`: with reduced motion on, nothing moves, on the page or in element N.

```
$ wat expect contrast 4
measured: contrast 16.97:1 (#18181b on #fafafa), 16 px text needs 4.5:1
screenshot: web-agent-testers/runs/nadia/009.png (what was measured is ringed: green holds, red fails, amber not measured)
check recorded on the last step: {"kind":"textContrast","target":{"text":"Send us a photo of your tea. Each month we show a few of them on this page."}}
$ wat expect zoom
measured: at 200% zoom, the 1280 x 720 px screen laid out as 640 x 360 px: no sideways scrolling, nothing cut off, no texts over each other
screenshot: web-agent-testers/runs/nadia/013.png (what was measured is ringed: green holds, red fails, amber not measured)
check recorded on the last step: {"kind":"zoom"}
$ wat expect name 8
failed: Element 8 is a text: the name check is for a control (a link, a button, a field)
```

`wat bug size N` and the others record what fails. A check that could not be measured is not
recorded. The test measures the same way
([accessibility checks](trace.md#accessibility-checks)).

### wat axe

```
wat axe [N]
```

Runs axe-core on the page, or inside element N, and lists the rules it breaks with the
elements of the screen. It records nothing. It needs [`wat setup --axe`](#wat-setup):

```
$ wat axe
axe-core 4.14.1, on the whole page: 1 rule(s) broken
- serious: Elements must meet minimum color contrast ratio thresholds (color-contrast): [5] text "Choose a photo"; [10] button "Send the photo"
  https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=axeAPI
axe-core checks the code of this screen against its rules. Look at the screenshot before you report one, and record what matters to the persona with a check (wat bug name N, size N, contrast N).
```

### wat bug

```
wat bug visible "Cart (1)"
wat bug hidden "Loading"
```

Records something that should be true and is not: the cart still shows 0, an error message
does not appear. It takes the same forms as `wat expect`, prints
`bug recorded on the last step:` and the check, and is refused when the check is true now. In
the test it is a [known bug](compiler.md#known-bugs): reported while it is there, without
failing the test, and reported again once it is fixed.

## Paths and tests

### wat save

```
wat save <path-name>
```

Writes the path recorded since `wat start` or the last save as a trace,
`traces/<persona>-<path-name>.trace.json`, compiles its test,
`tests/<persona>-<path-name>.spec.ts`, then starts a new path: the browser goes back to the
start address with a fresh session, with no cookies and no storage. A path name is lowercase
letters, digits and dashes, such as `add-to-cart`. A path needs at least one step after
opening the site.

```
trace: web-agent-testers/traces/nadia-buy-assam.trace.json
test: web-agent-testers/tests/nadia-buy-assam.spec.ts
The browser is back on the start page with a fresh session, for the next path:
```

### wat save-signin

```
wat save-signin
```

Keeps the sign-in of this browser, once the tester has signed in, for
`wat start --signed-in`. The path goes on.

```
$ wat save-signin
sign-in saved: web-agent-testers/signin/nadia.json
It holds the site's cookies, which are credentials: only you can read it, and git ignores its folder.
Start signed in with: wat start <url> --as nadia --signed-in
This path goes on; a path started signed in begins with its steps, so its test signs in the same way.
$ wat stop
stopped nadia
$ wat start http://127.0.0.1:4412/account.html --as nadia --signed-in
nadia opened http://127.0.0.1:4412/account.html on Desktop Chrome in chromium 158.0.8127.88, en-GB, signed in
screenshot: web-agent-testers/runs/nadia/005.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4412/account.html "Your account - Pebble Tea"  tab 1 of 1  steps in this path: 5
the page does not scroll
[1] link "Pebble Tea"
[2] link "Cart (0)"
[3] text "Your account"
[4] text "Signed in as [secret SHOP_EMAIL]"
[5] button "Sign out"
```

A path started signed in begins with the sign-in steps, here 4, and `wat save` starts the next
path signed in again. The secrets the sign-in typed must be set. More in
[Security](security.md#where-secrets-and-sign-ins-are-kept).

### wat compile

```
wat compile [trace.json ...]
wat compile --check [trace.json ...]
```

Compiles traces to Playwright tests, with no browser and no model: the traces given, or every
trace of `web-agent-testers/traces/`. Each test goes to the `tests/` folder next to the
trace's folder:

```
nadia-buy-assam.trace.json -> web-agent-testers/tests/nadia-buy-assam.spec.ts (6 steps)
```

Run it after changing a trace by hand. With `--check`, it writes nothing: it names each test
that is missing or differs from what its trace compiles to, and exits with code 1, so that CI
can run it ([CI](ci.md#tests-match-their-traces)):

```
stale: web-agent-testers/tests/nadia-buy-assam.spec.ts (compile nadia-buy-assam.trace.json again)
1 test(s) do not match their trace
```

A trace that is not valid stops it with the place and the reason, such as
`trace.steps[0]: the first step opens a page (goto)`.

### wat report

```
wat report [run folder]
```

Writes the run as HTML pages, with no browser and no model, into `report/` in the run folder,
`web-agent-testers/` by default, and prints the path of the first page:

```
$ wat report
web-agent-testers/report/index.html
```

`index.html` has the personas, a site map of the pages each persona went through, drawn from
the [run log](#the-run-log), the findings of `REPORT.md` most serious first with their
screenshots (of each tester's `report.md` when there is no `REPORT.md`), which test reports
each finding, and the paths saved as tests. Each persona has a
page of its own, `report/<persona>.html`: each path screen by screen, its findings, and its
tests. The pages open from the disk: no server, no script, no file from elsewhere, light and
dark. Everything the site or a tester wrote is shown as text, never as markup.

A folder with no run in it is refused:

```
$ wat report empty-folder
No run in /home/you/shop/empty-folder: give the folder wat writes to (web-agent-testers/ by default), with runs/ and traces/ in it
```

The [demo report](demo-report/report/index.html) is a run of nadia, tom and arjun on the demo
shop.

### wat cost

```
wat cost [session.jsonl | project folder]
```

Reads the transcript Claude Code wrote for a run (the newest session of the current folder
by default) and prints the tokens, time and estimated cost of the skill and of each tester.
On the [VitePress run](runs/vitepress.md):

```
Who          Model              Turns  Input  Output  Cache read  Cache write  Time  Cost (USD)
coordinator  claude-opus-5-5        9     18   5,609     279,908       24,128  86 s      0.3613
ines         claude-sonnet-5-5      7     14   1,805      43,797       11,827  32 s      0.0520
tom          claude-sonnet-5-5      9     18   1,657      61,585        4,906  29 s      0.0350
lena         claude-sonnet-5-5      8     16   1,649      55,801        5,312  45 s      0.0354
Total                              33     66  10,720     441,091       46,173  86 s      0.4837
```

The whole output is in [cost.txt](runs/vitepress/cost.txt). The cost is an estimate from
Anthropic's list prices, written in the script: a Claude plan bills in its own way.

## The run log

`wat` keeps a log of each persona's run in `web-agent-testers/runs/<persona>/`, next to its
screenshots: what the tester did, when, and on which screen, for a report or to measure a run
afterwards. There is nothing to run: each command adds to it.

### log.jsonl

One JSON object per line, written when a command ends. A click of ines on the demo shop, on
several lines here:

```json
{
  "at": "2026-12-10T02:29:42.369Z",
  "n": 2,
  "command": "click",
  "args": { "n": 19, "why": "Rooibos has no caffeine, for the evening" },
  "target": "[19] button \"Add Rooibos to cart\"",
  "ok": true,
  "url": "http://127.0.0.1:4412/",
  "title": "Pebble Tea - loose leaf tea",
  "screenshot": "002.png",
  "step": "s2",
  "flags": { "unnamed": 0, "placeholderOnly": 1, "small": 0, "sideways": false }
}
```

| Field | What it holds |
|---|---|
| `at`, `n` | when the command ended, and its number for this persona, from 1 |
| `command`, `args` | the command and its arguments as the tester gave them. A value read from the environment (`--secret NAME`, `--param NAME`) is logged as `{"param": "NAME"}` |
| `target` | the element the command used, as the screen showed it |
| `ok`, `error` | `false` and the message the tester saw, when the command failed |
| `url`, `title` | the page after the command |
| `screenshot` | the screenshot taken after it, in the same folder |
| `step` | the trace step it recorded. `expect` and `bug` add `oracle`, `check` and `observed` (`held` or `failed`) |
| `path`, `trace`, `test` | for `save`: the path name and the files written, from `web-agent-testers/` |
| `events`, `flags` | what went wrong since the previous screen, and how many controls the screen flagged: no name, only a placeholder, small target, and whether the page scrolls sideways |

A command that failed:

```
{"at":"2026-12-10T02:29:45.836Z","n":7,"command":"click","args":{"n":99},"ok":false,"error":"There is no element 99 on the screen any more: run \"wat look\" and use a number from the new list","url":"http://127.0.0.1:4412/","title":"Pebble Tea - loose leaf tea"}
```

### run.json

The run in short, written again after every command. The same run, after `wat stop`:

```json
{
  "persona": "ines",
  "device": "Desktop Firefox",
  "engine": "firefox",
  "locale": "es-ES",
  "site": "http://127.0.0.1:4412/",
  "started": "2026-12-10T02:29:34.809Z",
  "ended": "2026-12-10T02:29:46.280Z",
  "commands": 8,
  "screenshots": 3,
  "failed": 1,
  "paths": [
    "add-rooibos"
  ]
}
```

A new `wat start` for the same persona in the same folder goes on with its run: a new `start`
line in the log, the earlier counts kept in `run.json`, new screenshots numbered after the
earlier ones. The value of a secret is never written: wherever the page shows it (address,
title, text, an error), the log has `[secret NAME]` instead.

## Flags of every page command

- `--as <persona>`: the browser to use. It is needed when several run; with one running, it is
  that one. `WAT_AS` sets it for every command.
- `--why "..."`: on an action, why the persona does it, in their words. The trace keeps it as
  the step's intent, and the test names the step after it: `s2: She wants the bigger bag`.

## Environment variables

| Variable | Use |
|---|---|
| `WAT_AS` | the persona of page commands, as `--as` |
| `WAT_OUT` | the output folder, `web-agent-testers` in the current folder by default |
| `WAT_HOME` | where `wat setup` installs Playwright, `~/.web-agent-testers` by default |
| `WAT_PLAYWRIGHT` | a folder with the Playwright package to use |
| `WAT_VIDEO` | `1` when `wat start` runs: films the tester's screen into `runs/<persona>/video/` and rings each element just before it is used. The trace does not change. |

## Inside

### wat serve

Started by `wat start`, in the background: it keeps the persona's browser open between
commands, behind a small server on 127.0.0.1 that only answers requests carrying its key. The
key is in a file of your user, with a new name at each start, and the server deletes it when
it ends. Every other page command is a short process that reads the key and talks to the
server. You do not run it yourself.
