# Run: Excalidraw

[Excalidraw](https://github.com/excalidraw/excalidraw) is the open-source whiteboard behind
excalidraw.com. This run used the app at commit `9743fa5` (main, 18 December 2026), built
with upstream's own Docker build (`pnpm build:app:docker`, no change to the repository) and
served locally on 18 December 2026.
[`examples/excalidraw/serve.sh`](../../examples/excalidraw/serve.sh) does the same from an
empty folder and serves the app on `http://127.0.0.1:8105`.

Three personas, each in its own browser, all on Chromium:

| Persona | Device | Goal given |
|---|---|---|
| nadia | Desktop Chrome, en-GB | Open the main menu, switch to dark mode, change the canvas background, read the keyboard shortcuts |
| amelie | Pixel 7, fr-FR, dark mode | Use the app in French, open the library, check that the toolbar and menus are in French |
| arjun | Galaxy S24, en-IN, high contrast | Try the tools and the export image dialog, then clear the canvas |

## Who tested

Three `web-tester` agents on claude-sonnet-5-5, started from a Claude Code session, each
following the plugin's agent brief and using the app only through `wat` commands. Not the
`test-site` skill through `claude -p` as in the [VitePress run](vitepress.md), so this run
has no cost measure. Collaboration, share links and the AI features need servers that were
not there, and the testers were told to leave them alone.

## What they found

| | Problem, as reported | Persona | Verdict |
|---|---|---|---|
| 1 | The shape buttons of the phone toolbar say "Diamond" in French | amelie | true, fixed upstream in a PR |
| 2 | The "Generate" heading of "More tools" stays in English | amelie | true, fixed in the same PR |
| 3 | The main menu button has no accessible name | nadia, amelie, arjun | true, already reported upstream |
| 4 | The 1x/2x/3x scale radios of the export dialog have no name | arjun | not checked again by hand |
| 5 | The canvas background swatches are 22x22 px, named only by their hex code | nadia | not checked again by hand |
| 6 | Fonts fail to load | nadia, amelie, arjun | the test network, not the app |

1. **"Diamond" in French.** On a phone the rectangle, diamond and ellipse share one popover.
   Its buttons take their name from the tool's type (`capitalizeString(type)` in
   `ToolPopover.tsx`), not from its translated title, so in every language they read
   "Rectangle", "Diamond", "Ellipse". Checked again with Playwright on a Pixel 7 in fr-FR:
   `["Rectangle", "Diamond", "Ellipse"]` before the fix, `["Rectangle", "Losange", "Ellipse"]`
   after.
2. **"Generate" in English.** The heading is written as plain text in `Toolbar.tsx` and
   `MobileToolbar.tsx`, with no translation key
   ([screenshot](excalidraw/amelie-pixel7-fr-generate.png)).

   Both are fixed in [excalidraw/excalidraw#13112](https://github.com/excalidraw/excalidraw/pull/13112),
   opened from this run.
3. **The main menu button has no name** ([screenshot](excalidraw/nadia-desktop-menu.png)).
   It is the only way to export or reset the canvas. Already reported upstream as
   [#11297](https://github.com/excalidraw/excalidraw/issues/11297).
4. Not bugs: arjun once tapped "Live collaboration" instead of "Reset the canvas", a mistake
   of his own numbering, and closed it. The fonts come from a CDN that the test network did
   not reach.

## The tests

Six paths, six Playwright tests in [`examples/excalidraw/tests/`](../../examples/excalidraw/tests/),
compiled from the traces in [`examples/excalidraw/traces/`](../../examples/excalidraw/traces/).
The problems the testers measured are written in them as known bugs: the path goes on, and
the test says when one is fixed. Replayed 20 times each on Chromium with no model: 120 of
120 passed. CI builds the app at the same commit and replays them on every push, on Chromium and WebKit, and the desktop ones on Firefox.

| | |
|---|---|
| ![Phone in French: the Generate heading in English](excalidraw/amelie-pixel7-fr-generate.png) | ![Phone: the export dialog and its scale radios](excalidraw/arjun-galaxy-export-scale.png) |
