# Browsers

Each persona runs in one of the three browser engines that Playwright drives: Chromium,
WebKit or Firefox. This page says which and why, what changes for a tester from one engine
to another, what a phone persona does not reproduce, and how to set up and replay. It was
checked with Playwright 1.63, the version `wat setup` installs. The behaviour it describes
is tested in [tests/engines.test.ts](../tests/engines.test.ts) unless it says otherwise.

## Which engine each persona runs on

| Persona | Device | Engine |
|---|---|---|
| nadia | Desktop Chrome | Chromium |
| paul | Desktop Safari | WebKit |
| ines | Desktop Firefox | Firefox |
| tom | iPhone SE | WebKit |
| amelie | Pixel 7 | Chromium |
| lena | iPhone 15 Pro Max | WebKit |
| arjun | Galaxy S24 | Chromium |

Playwright's [device list](https://playwright.dev/docs/emulation#devices) gives each device
an engine: Safari and iPhone devices open in WebKit, Safari's engine; Chrome and Android
devices in Chromium; Firefox devices in Firefox. wat opens each persona in its device's
engine, and the compiled test asks for the same device, so it replays there too. A
persona's `browser` field, or `wat start --browser`, picks another engine. Firefox runs
desktop devices only: Playwright has no phone emulation in Firefox. `wat personas` and
`wat setup --check` show the engine of each persona.

## What changes from one engine to another

Most of what a tester does is the same in Chromium and WebKit: the element list of the demo
pages, the Tab order of links, buttons and fields, `fill`, `select`, `scroll down`, and keys
such as Shift+Tab, Space on a checkbox, the arrows in a select, ControlOrMeta+a and Enter.
What differs:

- **Date and time fields.** Chromium splits them into parts (month, day, year) that Tab and
  the arrows go through; in WebKit the field is one stop, and Tab leaves it. Firefox goes
  through the parts like Chromium (checked by hand, not in the tests). A key there would
  replay differently on another engine, so wat refuses keys other than Enter inside these
  fields: fill the field, then go on with another element.
- **Field formats.** `fill` takes one format whatever the persona's language: `2026-12-24`
  for a date that an en-GB screen shows as 24/12/2026. The list says which:
  `[6] field "Delivery day" (date: fill with YYYY-MM-DD, such as 2026-12-24)`.
- **Month and week fields.** Only Chromium has them. WebKit and Firefox show a text field
  that takes anything, so wat checks the format itself.
- **Colour fields** are not in WebKit's Tab order.
- **Control sizes.** WebKit draws some controls taller: here, the demo shop's select is 48 px
  high in WebKit and 40 px in Chromium, with the same CSS, and unstyled buttons are taller
  too. The bottom of the screen can fall on another element, and a target too small in one
  engine may be large enough in the other.
- **Fonts on Linux.** Text in no named font is serif in Chromium and sans-serif in WebKit:
  the screenshots differ, and text wraps at other places.
- **Keys that scroll.** On a 1280x720 screen, Space scrolls 630 px in Chromium and 576 px in
  WebKit, ArrowDown 40 px and 80 px. `wat scroll` moves the page by 60% of the window in
  every engine.
- **Phone pages wider than the screen.** Chromium gives the page a wider window (600 px for
  a 600 px page on a 375 px screen), WebKit keeps the screen's width. wat warns in both:
  `WARNING: the page is wider than the screen (600 px for 375 px): it scrolls sideways, or shows zoomed out`.

Links are in the Tab order in Playwright's WebKit, as in Chromium. Safari itself, with its
default settings, skips links when you press Tab: Option+Tab reaches them, as does Tab once
"Press Tab to highlight each item on a webpage" is on in Safari's Advanced settings. A path
that paul records by tabbing through links needs one of these in Safari.

## What a phone persona does not reproduce

An iPhone persona is Playwright's WebKit with an iPhone's screen size, pixel density, user
agent and touch screen. It is not iOS and not Safari:

- WebKit is built for the machine wat runs on. On Linux, it draws text in the machine's
  fonts, not the iPhone's, and `navigator.platform` is `Linux x86_64`.
- The screen keeps its size: no address bar or toolbar that hides when the page scrolls, and
  no on-screen keyboard when a field takes focus. A field hidden by the keyboard, or a bar
  that jumps when the toolbar hides, does not show.
- wat clicks, it does not tap: the page gets a mouse click in the middle of the element and
  no touch events. There is no swipe, pinch, long press or double tap; `wat scroll` scrolls
  with a script.
- On Linux, `navigator.maxTouchPoints` is 0 while `(pointer: coarse)` matches: a site that
  looks for touch with the first sees no touch screen.
- No Safari features: no content blockers or extensions, no saved passwords, addresses or
  cards to fill in, and no Apple Pay (`ApplePaySession` is not defined).
- Playwright's iPhone SE is the first one, from 2016: 320x568 px, with iOS 10 in its user
  agent.

An Android persona is Chromium with a phone's screen in the same way: not Android, and not
Chrome for Android.

## Setting up

`wat setup` installs Playwright into `~/.web-agent-testers` (`%USERPROFILE%\.web-agent-testers`
on Windows; `WAT_HOME` sets another folder), then has it download Chromium, WebKit and
Firefox. Playwright puts the browsers in its own folder, shared with the other projects on
the machine that use the same Playwright version:

| System | Folder |
|---|---|
| Linux | `~/.cache/ms-playwright`, or `$XDG_CACHE_HOME/ms-playwright` when it is set |
| macOS | `~/Library/Caches/ms-playwright` |
| Windows | `%LOCALAPPDATA%\ms-playwright`, normally `%USERPROFILE%\AppData\Local\ms-playwright` |

`PLAYWRIGHT_BROWSERS_PATH` puts them in another folder. Deleting `~/.web-agent-testers`
leaves the browsers: `node ~/.web-agent-testers/node_modules/playwright/cli.js uninstall`,
run first, removes those that no other Playwright on the machine uses.

Then `wat setup` starts each engine once. `wat setup --check` does only that, and installs
nothing:

```
chromium: starts (nadia: Desktop Chrome, amelie: Pixel 7, arjun: Galaxy S24)
webkit: starts (paul: Desktop Safari, tom: iPhone SE, lena: iPhone 15 Pro Max)
firefox: starts (ines: Desktop Firefox)
```

- **Linux.** The engines need system libraries that a fresh system may not have. When some
  are missing, `wat setup --check` names them and the personas that cannot run, and prints
  the command that installs them, such as
  `sudo "/usr/bin/node" "/home/me/.web-agent-testers/node_modules/playwright/cli.js" install-deps webkit`.
  It uses apt, so it works on Debian and Ubuntu. On another system, see
  [Playwright's system dependencies](https://playwright.dev/docs/browsers#install-system-dependencies).
- **Windows with WSL.** WSL is Linux: install and run wat inside it, as above.
- **macOS and Windows.** There are no system packages to install: Playwright's `install-deps`
  does nothing there, except on Windows Server, where it turns on Media Foundation for
  Chromium. If an engine does not start, `wat setup --check` says which and what Playwright
  said: run `wat setup` again.

## Replaying on one engine

In this repository, every example path replays on Chromium and WebKit, and the desktop paths
on Firefox. To replay on one engine, name its project:

```
npm run replay -- --project webkit
```

Playwright refuses `--browser` when the configuration has projects. In your own project,
with no configuration, each compiled test opens in its persona's engine, and
`npx playwright test web-agent-testers/tests --browser webkit` replays them all in WebKit.
Firefox cannot replay the phone paths.
