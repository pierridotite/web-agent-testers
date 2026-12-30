# Run: draw.io

[draw.io](https://github.com/jgraph/drawio) is the diagram editor also served as
app.diagrams.net. This run used the repository at commit `c469b6c` (dev, 29 December 2026,
draw.io 33.0.9), served locally as it is: the repository holds the built editor in
`src/main/webapp`, so nothing was installed or built. The editor was opened offline, at
`/?offline=1&stealth=1`. [`examples/drawio/serve.sh`](../../examples/drawio/serve.sh) does the
same from an empty folder and serves it on `http://127.0.0.1:8110/`.

Three personas, each in its own browser, all on Chromium:

| Persona | Device | Goal given |
|---|---|---|
| nadia | Desktop Chrome, en-GB | Draw a small flowchart, restyle a shape, find a shape with search, undo and redo, export as PNG |
| amelie | Pixel 7, fr-FR, dark mode | Draw two linked shapes on her phone, switch to French, rename the diagram, open the export dialog |
| arjun | Galaxy S24, en-IN, high contrast | Build a diagram mostly with the keyboard, use the shortcuts, open and close menus and dialogs |

## Who tested

Three `web-tester` agents on claude-sonnet-5-5, started from a Claude Code session, each
following the plugin's agent brief and using the editor only through `wat` commands, as in the
[Excalidraw run](excalidraw.md). No cost measure for this run. `wat` cannot drag on the
canvas, so shapes were joined with Alt+Shift+Arrow.

## What they found

| | Problem, as reported | Persona | Verdict |
|---|---|---|---|
| 1 | On a phone, the menu bar becomes unreadable after the first change | amelie, arjun | true, checked again by hand |
| 2 | The Shapes button does not open with Enter, and Escape does not close its popup | arjun | not checked again by hand |
| 3 | The zoom and file name fields of the export dialogs and the icon link at the bottom have no accessible name | nadia, amelie, arjun | not checked again by hand |
| 4 | Shape names stay in English in French | amelie | not checked again by hand |
| 5 | A new shape lands on top of the selected one | nadia, amelie | may be by design |
| 6 | The page is 4 px wider than the screen | amelie, arjun | measured, minor |

1. **On a phone, the menu bar becomes unreadable after the first change.** The
   "Unsaved changes. Click here to save." button appears at the end of the menu bar, which does
   not wrap: the menus shrink below the width of their names and their texts run into each
   other ("View", "Arrange" and "Settings" overlap), and the button itself runs past the right
   edge of the screen. Checked again with Playwright on a Pixel 7 (412 px wide), in English and
   in French, and on a 320 px phone: before the change "Arrange" is 69 px wide for 69 px of
   text, after it 45 px for 57 px, and the button ends at 418 px.
   ([English](drawio/pixel7-menu-bar-after-first-edit.png),
   [French](drawio/pixel7-fr-menu-bar-after-first-edit.png)). No report of it was found upstream.

## The tests

Fifteen paths were recorded. Ten of them replayed 20 of 20 times on Chromium with no model; four
replayed 0 of 20 times and one 7 of 20 (they type labels key by key on the canvas or check a
focus ring, and need another look). The ten that replay are Playwright tests in
[`examples/drawio/tests/`](../../examples/drawio/tests/) and
[`examples/drawio/chromium-only/tests/`](../../examples/drawio/chromium-only/tests/), compiled
from the traces beside them. CI serves the editor at the same commit and replays them on every
push, on Chromium and WebKit, and the desktop ones on Firefox, except the three in
`chromium-only`, replayed on Chromium only: on WebKit the second label of
`amelie-dessiner-deux-formes` is not typed onto the canvas, on WebKit and Firefox the Save
button of `nadia-export-png`'s export dialog does not appear, and on WebKit
`nadia-shape-search` passed once and failed once (the "Unsaved changes" status did not appear
in time). Not looked into yet.

![Pixel 7: the menu bar after the first change](drawio/pixel7-menu-bar-after-first-edit.png)
