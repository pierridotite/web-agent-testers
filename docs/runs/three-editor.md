# Run: three.js editor

The [three.js](https://github.com/mrdoob/three.js) editor is the scene editor that ships in the
three.js repository and is served as threejs.org/editor. This run used the repository at commit
`631b2cb` (dev, 2 January 2027, r189dev), served locally as it is: the repository holds the
built library, so nothing was built. The editor imports three modules from cdn.jsdelivr.net,
which the test network did not reach, so the same versions were fetched from npm and GitHub and
the editor's import map pointed at them.
[`examples/three-editor/serve.sh`](../../examples/three-editor/serve.sh) does the same from an
empty folder and serves it on `http://127.0.0.1:8111/editor/`.

Three personas, each in its own browser, all on Chromium:

| Persona | Device | Goal given |
|---|---|---|
| nadia | Desktop Chrome, en-GB | Build a small scene, move, rotate and rename an object, undo and redo, delete, export |
| amelie | Pixel 7, fr-FR, dark mode | Add two objects on her phone, change a property, check the French interface |
| arjun | Galaxy S24, en-IN, high contrast | Get an object on screen fast, colour it, add a script, play the scene, start a new project |

## Who tested

Three `web-tester` agents on claude-sonnet-5-5, started from a Claude Code session, each
following the plugin's agent brief and using the editor only through `wat` commands, as in the
[Excalidraw run](excalidraw.md). No cost measure for this run.

Most of the goals were not reached, because of `wat`, not the editor: it could not click the
items of a submenu (Add > Mesh, Light, Camera; File > New, Export), the menu items that hold a
shortcut hint (Edit > Undo, Delete), or the Project and Settings tabs, whose text is upper-cased
by CSS. The testers worked with empty groups and keyboard shortcuts instead. These are limits
of `wat` to fix.

## What they found

| | Problem, as reported | Persona | Verdict |
|---|---|---|---|
| 1 | In French, Open, Save, View, Environment and Center stay in English, and "Projète" is misspelt | amelie | true, checked in the source: a fix is ready |
| 2 | The inactive Project tab (1.71:1) and the version label (1.65:1) are barely legible | nadia, arjun | measured |
| 3 | The transform fields, the move/rotate/scale buttons and the scene selects have no accessible name | nadia, amelie, arjun | not checked again by hand |
| 4 | The move/rotate/scale toolbar disappears once the scene or an object is selected | arjun | not checked again by hand |
| 5 | No Play control found | arjun | not checked: the Project tab could not be opened |
| 6 | The File menu is open on the first load, the Add menu stays open after a pick | amelie, arjun | false alarm: the pointer of the tool rests on the menu bar |

1. **In French, part of the editor stays in English.** With a French browser the editor starts in
   French, but the File menu shows "Open" and "Save", the menu bar "View", the Scene panel
   "Environment", the Edit menu "Center", and the animations panel "Play", "Stop" and "Time
   Scale". In `editor/js/Strings.js` these keys of the `fr` table still hold the English text,
   and the shadow checkbox reads "Projète" where French writes "Projette"
   ([screenshot](three-editor/pixel7-fr-file-menu-open-save-in-english.png)). Translating the
   remaining strings of one language was already accepted upstream for Korean
   ([mrdoob/three.js#35694](https://github.com/mrdoob/three.js/pull/35694)). A patch for French
   was checked with Playwright: "Ouvrir", "Enregistrer", "Affichage", "Environnement" and
   "Échelle de temps" then show.

## The tests

Ten paths were recorded. Nine replayed 20 of 20 times on Chromium with no model, 180 of 180;
`nadia-autosave-reload` replayed 0 of 20, because it reloads a scene that the recording's own
browser had saved before, and a replay starts with an empty browser. The nine are Playwright
tests in [`examples/three-editor/tests/`](../../examples/three-editor/tests/), compiled from the
traces in [`examples/three-editor/traces/`](../../examples/three-editor/traces/). CI serves the
editor at the same commit and replays them on every push, on Chromium and WebKit, and the
desktop ones on Firefox.

![Pixel 7 in French: the File menu with Open and Save in English](three-editor/pixel7-fr-file-menu-open-save-in-english.png)
