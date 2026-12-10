# Commands

`wat` is the command line in the plugin. Each tester drives its own browser with it, and
`wat compile` turns traces into tests. The plugin runs it as
`node "${CLAUDE_PLUGIN_ROOT}/scripts/wat.ts" <command>`. From a clone of this repository, run
`node plugins/web-agent-testers/scripts/wat.ts <command>`. Below it is written `wat`.

Files go to `web-agent-testers/` in the current folder.

## A short session

On the [demo shop](../demo-site/), served with `node tests/serve-demo.ts 4173`. The screens
printed after `select`, `click` and `save` are left out.

```
$ wat start http://127.0.0.1:4173/ --as nadia
nadia opened http://127.0.0.1:4173/ on Desktop Chrome in chromium 158.0.8127.88, en-GB
screenshot: web-agent-testers/runs/nadia/001.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4173/ "Pebble Tea - loose leaf tea"  steps in this path: 1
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

Installs Playwright 1.63.0 with npm into `~/.web-agent-testers`, downloads Chromium, WebKit
and Firefox, then starts each engine once, headless, as `wat start` would, and says which
personas use it. Run it once. With `--check`, it installs nothing and only starts the
engines:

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
nadia opened http://127.0.0.1:4173/ on Desktop Chrome in chromium 158.0.8127.88, en-GB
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

## Read the screen

### wat look

```
wat look
```

Prints the screen again and does nothing: no step is recorded. Every page command prints the
same kind of screen:

```
screenshot: web-agent-testers/runs/nadia/003.png (1280x720; read it to see the screen)
page: http://127.0.0.1:4173/ "Pebble Tea - loose leaf tea"  steps in this path: 3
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
- `page`: the address, the title, and the number of steps in the path so far.
- How far the page is scrolled, or `the page does not scroll`. When the page is wider than the
  screen: `WARNING: the page scrolls sideways on this screen`.
- One line per element a person can see on the screen now, in page order: controls (`link`,
  `button`, `textbox`, `combobox`, `checkbox`...) and texts. Hidden, covered and off-screen
  elements are left out. A number is valid until the next command.
- After an element: its `value`, the `options` of a list, `(focused)`,
  `(small target WxH)` for a control under 24 px wide or high (a link inside a sentence is
  left out, as WCAG 2.5.8 does), and `(no label: only a placeholder)`.
- `accessibility: N control(s) with no name:` and their numbers, when controls have no
  accessible name.
- `SINCE THE LAST SCREEN:` what went wrong meanwhile: page errors, console errors, HTTP errors
  (status 400 and over), failed requests, and a tab the site opened. A message seen again with
  other numbers in it is counted once.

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

- `--secret NAME` types the value of the environment variable `NAME`. The trace and the test
  keep the name, never the value, and the test reads it again at replay.
- `--param NAME` does the same for a value that is not secret, such as an email: it types the
  value of `NAME`, or the text given after it when `NAME` is not set.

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
```

Presses a key on the element that has focus: `Enter`, `Escape`, `Tab`, `Backspace`, `Space`,
`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `PageUp` or `PageDown`.
`Tab` moves to the next control, as a keyboard user does.

### wat scroll

```
wat scroll down|up
```

Scrolls the page by 60% of the screen's height, down when no direction is given.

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

## Check

A check is added to the last step of the path, and the test checks it at the same point. A
text is the whole text of one element, exactly. When several elements have that text, give the
number of the one you mean instead: `wat expect visible 12`.

### wat expect

```
wat expect visible N
wat expect visible "text"
wat expect hidden "text"
wat expect url /path
wat expect title "text"
```

Records something that is true now and must stay true:

- `visible`: element N, or an element with this text, is visible on the page (scrolled into
  view or not).
- `hidden`: no element with this text, or found like element N, is visible.
- `url`: the page's path and query. A `#hash` counts only when you give one.
- `title`: the page's title.

It prints `check recorded on the last step:` and the check. It is refused when the check is
false now: if it should be true, it is a bug.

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
commands, behind a small server on 127.0.0.1 that only answers requests carrying a key from a
file of your user. Every other page command is a short process that talks to it. You do not
run it yourself.
