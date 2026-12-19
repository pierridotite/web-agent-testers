# Run: reveal.js

[reveal.js](https://github.com/hakimel/reveal.js) is the HTML presentation framework, and
`demo.html` is its demo deck: about forty slides on its own features, with vertical slides,
fragments, code, a table, themes and transitions. This run used the repository at commit
`e240e17` (main, 19 December 2026, after 6.0.2), served locally as it is: the repository holds
its built files, so nothing was installed or built.
[`examples/reveal/serve.sh`](../../examples/reveal/serve.sh) does the same from an empty folder
and serves the deck on `http://127.0.0.1:8107/demo.html`.

Three personas, each in its own browser, all on Chromium:

| Persona | Device | Goal given |
|---|---|---|
| nadia | Desktop Chrome, en-GB | Go through the deck to present it, use the overview, find a slide with search, read the code slide |
| amelie | Pixel 7, fr-FR, dark mode | Read the whole deck on her phone with one hand, the code and table slides included, and get back to the start |
| arjun | Galaxy S24, en-IN, high contrast | Jump straight to the slides on themes and transitions, try one of each, and get back |

## Who tested

Three `web-tester` agents on claude-sonnet-5-5, started from a Claude Code session, each
following the plugin's agent brief and using the deck only through `wat` commands, as in the
[Excalidraw run](excalidraw.md). No cost measure for this run. The images the deck loads from
another site were not reachable from the test network.

## What they found

| | Problem, as reported | Persona | Verdict |
|---|---|---|---|
| 1 | A link to a slide lands on the wrong slide on a phone | arjun | true, and worse than reported: reported upstream with a fix |
| 2 | No on-screen arrows on a phone | amelie | by design: below 435 px the deck turns into a page that scrolls |
| 3 | After switching to the White theme, the text is dark on a dark page | arjun | only on a phone, and the theme links are a hack of the demo deck itself |
| 4 | The search box has only a placeholder, the logo link has no name once its image fails | nadia, arjun | not checked again by hand |
| 5 | The search shortcut did not open search the first time | nadia | not a bug: the shortcut is Shift+F with Ctrl or Cmd |

1. **On a phone, a link to a slide opens the first slide, and the address loses its slide.**
   arjun typed `#/transitions` and found himself one slide early. Checked again with
   Playwright on a Pixel 7: below 435 px wide (`scrollActivationWidth`) reveal.js turns on its
   scroll view while it starts, and that writes the first slide to the address before the
   address is read. `demo.html#/3` opens slide 1 and the address becomes `demo.html`
   ([screenshot of `demo.html#/transitions`](reveal/pixel7-link-to-a-slide-opens-slide-1.png)); the same link opens slide 3
   on a desktop. Changing the address after the deck has loaded works. Reported as
   [hakimel/reveal.js#3985](https://github.com/hakimel/reveal.js/issues/3985), with a fix and a
   test in [#3986](https://github.com/hakimel/reveal.js/pull/3986), opened from this run. Landing one slide early
   on slides past the middle of the deck is a different problem, already reported upstream as
   [#3815](https://github.com/hakimel/reveal.js/issues/3815).

## The tests

Ten paths, ten Playwright tests in [`examples/reveal/tests/`](../../examples/reveal/tests/),
compiled from the traces in [`examples/reveal/traces/`](../../examples/reveal/traces/).
Replayed 20 times each on Chromium with no model: 200 of 200 passed. CI serves the deck at the
same commit and replays them on every push, on Chromium and WebKit, and the desktop ones on
Firefox.

![Pixel 7: the code slide of the deck](reveal/amelie-pixel7-code-slide.png)
