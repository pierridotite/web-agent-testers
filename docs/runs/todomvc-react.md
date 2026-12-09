# Run: TodoMVC (React)

[TodoMVC](https://github.com/tastejs/todomvc) is the to-do app that web frameworks use to
compare themselves, and a classic target for browser tests. This run used its React
version, served locally from the project's `gh-pages` branch (commit `07f3c4b`), on
9 December 2026.

Three personas, each in its own browser:

| Persona | Device | Goal given |
|---|---|---|
| nadia | Desktop Chrome, en-GB | Plan her week: add tasks, tick the done ones, remove the ones she drops |
| amelie | Pixel 7, fr-FR, dark mode | Keep her shopping list for the night shift, and remove what she no longer needs |
| arjun | Galaxy S24, en-IN, high contrast | Add his tasks fast, tick them all, and clear the list |

The tester was Claude (Opus 5.5) in a Claude Code session, typing the same `wat`
commands the plugin's `web-tester` agent uses. No other tool touched the page.

## What they found

Checked again by hand with Playwright's accessibility snapshot after the run.

1. **The checkbox of each to-do has no accessible name.** The label next to it is not
   linked to it (no `for`, not wrapping it), so a screen reader announces "checkbox" and
   nothing else. All three personas saw it on every item. `wat` flagged it on the first
   screen with items: `accessibility: 3 control(s) with no name`.
2. **"Clear completed" is 19 px high**, under the 24 px minimum target size of WCAG 2.2
   (2.5.8). arjun had to hit it on a phone.
3. **On a phone, the way to delete a to-do is hidden.** The x appears only after the row is
   touched; on a desktop, only under the mouse. amelie found it by touching the row
   ([screenshot](todomvc/amelie-pixel7-delete-after-tap.png)).
4. **"Double-click to edit a todo"** is the only hint, also on phones, where there is no
   double-click.
5. Not bugs, but worth knowing: the app ignores the browser's language (French) and its
   dark mode setting. TodoMVC is English-only and light by design.

## The tests

Four paths, four Playwright tests in [`examples/todomvc/tests/`](../../examples/todomvc/tests/),
compiled from the traces in [`examples/todomvc/traces/`](../../examples/todomvc/traces/).
They replay in about 1.5 seconds, with no model. CI replays them on every push against a
fresh copy of TodoMVC.

The locators the recorder chose are TodoMVC's own `data-testid` attributes where they
exist (`getByTestId("todo-item-toggle")`), and roles and names elsewhere.

## Screenshots

| nadia, desktop | amelie, Pixel 7 | arjun, Galaxy S24 |
|---|---|---|
| ![Desktop: three to-dos, the first one ticked](todomvc/nadia-desktop-ticked.png) | ![Phone: the x shows only on the touched row](todomvc/amelie-pixel7-delete-after-tap.png) | ![Phone: all ticked, the thin Clear completed button](todomvc/arjun-galaxy-clear-completed.png) |
