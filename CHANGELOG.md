# Changelog

## Unreleased

- `docs/reliability.md`: every replay job of every CI run side by side (about 39,000 replays, 1 failed, 3 jobs stopped by the runner), written by `node bench/ci-history.ts` from the public CI logs; `npm test` checks the page against its data.
- `npm run bench:testers -- <bug ids>` runs the plugin with no human on the demo shop with each seeded bug on, with the personas `bench/bugs.json` names for it, and scores the merged report: found or missed, false alarms, time and cost. A sample of 6 bugs is in `docs/benchmark.md`.
- The baseline words of `bench/bugs.json` are narrower: a finding about the Subscribe button's label, a faint focus ring or a button that changes its text no longer counts as a known issue of the shop.
- The brief the `test-site` skill gives each tester asks it to write its `runs/<persona>/report.md` before it answers, and the tester's page says to write it even when the brief says to report what it finds: in the benchmark sample, some testers only returned their findings.
- Docs in `docs/`: getting started, personas, commands, compiler, CI and FAQ, built into a site with Jekyll that GitHub Pages publishes once a maintainer turns Pages on.
- A "How it works" diagram in the README, in light and dark: explore with a model, compile and replay with none.

## 0.2.0 - 2026-12-11

- `wat drag N M` drags element N and drops it on element M, and the list marks the elements a page made draggable. New trace action `drag`, compiled to `dragTo`.
- `docs/trace.md` shows every target, action and check of a trace with an example and the code it compiles to, and a test checks each example against the compiler. It also holds the text proposed to Explore-Compile-Replay for the new actions and `frame`.
- The action replays each test on its persona's engine (the one its test names, else its device's), or on every engine of the `browsers` input, except a path recorded on a phone on Firefox.
- CI replays the example paths (demo shop, TodoMVC, VitePress) through this action, on Chromium, WebKit and Firefox, so this repository's pull requests get its comments.
- `docs/github-action.md`, linked from the README: the action on each preview deploy or with the site started in the job, its inputs and outputs, parameters and secrets, and an optional workflow, off by default, that runs the testers with your own Anthropic API key.
- `npm run bench:replay` replays the example paths against the demo shop with each seeded bug on, and prints which bugs they catch, by which test and step. The results, and what compiled tests cannot catch, are in `docs/benchmark.md`.
- `node tests/serve-demo.ts <port> --bug <id>[,<id>]` serves the demo shop with seeded bugs on in every page, with nothing in the address.
- Testers see the browser's dialogs (alert, confirm, prompt) instead of Playwright closing them: the type and message in the output, drawn on the screenshot, and in the run log. `wat dialog accept ["text"] | dismiss` answers one, and the compiled test answers it the same way. `wat expect dialog "message"` checks what the last one said. New trace action and check `dialog`.
- `wat scroll down|up|left|right N` scrolls the box element N is in (a form in its pane, a toolbar that scrolls sideways), as a wheel over it does. With no element, when the page itself cannot scroll that way, it scrolls the largest box on the screen and says so. The screen lists the boxes that scroll, and the elements that come into view in them. A trace `scroll` may have a `target`; the test scrolls the same box.
- A checkbox or a radio that its label is drawn over (a styled box over a hidden input, as in many shops' filters) is clicked, checked and unchecked through the label, as a person does, instead of timing out. The screen says so, and no longer flags the hidden input as a small target. No change to the trace format: the step is recorded on the label's text.
- `wat expect visible "text"` holds for a text that is on the page several times (a heading and its link in the sidebar), and `wat bug` refuses it, as both now check one of them: the one on the tester's screen (else the first visible one), kept as `nth` so that the test checks the same one. The screen list drops zero-width spaces and soft hyphens, as Playwright does when it compares texts, and a title check compares spaces as `toHaveTitle` does.
- `wat expect` and `wat bug` measure five accessibility checks: `size N` (a target under 24 x 24 px), `name N` (a control with no name, or a field with only a placeholder), `contrast N` (text under 4.5:1, or 3:1 when large, on the colours the browser drew, in light or dark mode), `zoom` (at 200% zoom the page scrolls sideways, cuts something off or draws texts over each other) and `motion [N]` (something still moves with reduced motion on). New trace checks `targetSize`, `accessibleName`, `textContrast`, `zoom` and `reducedMotion`.
- Each accessibility check prints what it measured and the path of a screenshot with the element ringed: green when it holds, red when it fails, amber when it cannot be measured (a text on an image). The run log keeps the measure, and `wat report` shows it next to the check, with the ringed screenshot as the proof of a bug.
- The compiled test measures these checks again with `expect.poll`, on a copy of the measures written into the test, so that it needs Playwright alone. One recorded as a bug is a known bug, like the others.
- The screen list also says which fields have only a placeholder and which targets are under 24 px, and which check records them.
- The action's summary describes the accessibility checks, and says what a failing one measured.
- An example path: nadia signs up for the news, with the newsletter field's missing label recorded as a known bug by the name check.
- After `wat press`, the screen says where the keyboard focus is and whether a person can see it, from the screen around the element compared with and without the focus: shown, barely shown, not shown, lost, off the screen, or under a fixed header, footer or banner. The run log keeps it.
- A new check `wat expect|bug focused N`, the element has the keyboard focus, that compiles to `toBeFocused()`. New trace check `focused`.
- The tester's brief says how a keyboard-only persona moves, what to report about the focus, and where to record it.
- An example path: paul adds a tea with the keyboard only, replayed in CI on Chromium, WebKit and Firefox.
- `wat setup --axe` installs axe-core 4.14.1 in WAT_HOME, never in the project, and `wat axe [N]` runs it on the persona's page: the rules broken, the worst first, with the numbers of the elements. Without it, `wat axe` says how to install it.
- A test proves the contrast check on the seeded bug `dark-low-contrast`: paul, in dark mode, measures the tea notes at 2.29:1 and records a bug; nadia, in light mode, measures the same note at 7.72:1; the compiled test reports the known bug, and "bug fixed" on the shop without the flag. The example path `paul-dark-tea-notes` replays it in CI.
- The benchmark's baseline lists the white text of the demo shop's green buttons (3.29:1), found by the contrast check and by axe-core: reporting it is neither a find nor a false alarm.
- `docs/benchmark.md` has the replay score with the 15 example paths: 15 of 24 seeded bugs caught, against 11 with 6 paths. The new checks catch `small-subscribe-button`, `button-text-cut` and `motion-ignores-reduce`, and paul's keyboard path catches `tab-order-wrong` and `add-needs-mouse`. The four sign-in paths catch none: no seeded bug is on their way.
- The demo shop has a sign-in page and an account page, with two made-up accounts checked in the page. One asks for a one-time code, which the demo server puts in a test mailbox (`GET /test-mailbox/latest`), never a real inbox.
- Test accounts: `web-agent-testers/accounts.json` names the environment variable of each field, `wat fill N --account shopper.password` types it, and `wat accounts` lists the accounts and whether each variable is set. `wat` refuses a value written in the file.
- A secret (`--account`, `--secret`) is never in what `wat` prints, the run log, the trace or the test: `wat` shows `[secret NAME]` where a page shows one, in any case, and refuses a check or a locator that would write one in the trace.
- Screenshots hide secrets under Playwright's mask: the fields typed from one, and every element or field that shows one. `WAT_VIDEO=1` refuses to type a secret, as a video cannot hide it.
- `wat start` refuses an address with a user name or password in it, which it would print and log.
- `wat save-signin` keeps a persona's sign-in (Playwright's storage state and the steps that signed in) in `web-agent-testers/signin/<persona>.json`, readable by its owner only, in a folder with a `.gitignore` of `*`. `wat start --signed-in` starts from it; a path started that way begins with the steps that signed in, so its test signs in again with the values from the environment.
- One-time codes: an account field `{ "env": "SHOP_CODE_COMMAND", "command": true }` names a variable that holds a command printing the latest code, from a test mailbox such as Mailpit. `wat fill N --account shopper.code` runs it, and the compiled test runs it again at replay, once the site asks for the code: no code is stored. In the trace, such a param has `"command": true`.
- `wat` types a secret on the site under test only, not on another site a page links to.
- The demo shop's code command, `tests/demo-mailbox.ts`, and three new example paths: a sign-in saved then reused to sign out (nadia), a sign-in with a one-time code (tom, on WebKit), a wrong password then the right one (arjun). CI replays them with the demo's made-up accounts in the environment.
- `docs/security.md`: what the testers may type, where secrets and sign-ins are kept, what is hidden and what is not, such as the HTML report the GitHub Action uploads, which shows what each test typed.

## 0.1.0 - 2026-12-11

First public release.

- `npm run check` checks that every relative link, image and anchor in the markdown files leads somewhere, in CI too.
- The example paths (demo shop and TodoMVC) replay on WebKit as well as Chromium, in CI too.
- A test records a path as an iPhone persona on WebKit and replays its compiled test on WebKit with no edit.
- `wat setup` checks that Chromium and WebKit start and says which personas use each. When one does not, it says what to do: on Linux, the exact command that installs the missing system libraries. `wat setup --check` runs the check alone.
- `wat start` gives the same message when the persona's browser engine does not start.
- A workflow started by hand runs `wat setup` on Linux, macOS and Windows.
- A persona's `browser` field (`chromium`, `webkit` or `firefox`) runs it on that engine instead of its device's; `wat start --browser` does it for one run. Firefox runs desktop devices only.
- `wat personas` checks every persona and shows its engine; `wat start` refuses a bad persona with the same message, and says which engine it opened.
- A path recorded on another engine than its device's keeps it in the trace (`persona.context.browser`), and its test asks for it with `defaultBrowserType`, so a replay config's projects can still choose.
- `wat` keeps a run log per persona in `runs/<persona>/`: `log.jsonl`, one line per command, and `run.json`, a summary (start and end time, numbers of commands, screenshots and failed commands, paths saved). A secret is logged by its name only.
- A new `wat start` for a persona resumes its run: the log goes on, and new screenshots are numbered after the earlier ones instead of overwriting them.
- A seventh persona: ines, a teacher who reads Spanish, on Desktop Firefox. `wat setup` downloads Firefox too, and checks that it starts.
- The replay configs have a firefox project that replays the desktop paths (Playwright does not support phone emulation in Firefox), in CI too.
- An example path recorded by ines in Firefox, and a test that records a path as ines and replays its compiled test on Firefox with no edit.
- Testers follow the tabs a site opens (a link to a new tab, a popup): `wat tab N` goes to one, `wat close` closes it, and when a popup closes itself the tester is back in the first tab. The compiled test follows the same tabs, and waits for a popup to close itself (`switchTab` with `closed: true`). New trace actions `switchTab` and `closeTab`.
- The screen list shows the elements of same-origin iframes, at their place on the screen, and notes the iframes it cannot read (another origin). A target in an iframe keeps the iframe (`frame`, by title, name or position) and compiles to `page.frameLocator(...)`.
- Demo shop: 24 seeded bugs for the benchmark, each switched on with `?bug=<id>` for the visit and described in `bench/bugs.json`. With no flag the shop is unchanged.
- `wat report` writes the run as HTML pages that open from the disk, in light and dark: an overview with the findings, most serious first, each with its screenshot and the check that failed, and one page per persona with each path as a strip of screenshots. The `test-site` skill runs it after merging the reports.
- GitHub Action (`pierridotite/web-agent-testers@v0.1.0`): replays the compiled tests against a URL such as a preview deploy, uploads the HTML report and the screenshots, and sums up on the pull request: paths passed, paths failed with the failing step, known bugs still there, bugs fixed.
- CI replays the example paths through this action, so this repository's pull requests get its comment.
- `wat press` takes combinations and characters: `Shift+Tab`, `ControlOrMeta+a`, `Alt+ArrowDown`, `/`. A trace's `press.key` can hold them too. `Meta` is refused for `ControlOrMeta`, which is Cmd on a Mac and Ctrl elsewhere.
- The list shows what a date, time, month, week, colour or slider field takes in `wat fill` (`date: fill with YYYY-MM-DD`). `wat fill` refuses another format with a message that gives the right one, instead of Playwright's "Malformed value", the same in every engine.
- Inside a date or time field, `wat press` refuses keys other than Enter: Chromium moves between the parts of the date there, WebKit leaves the field.
- On a phone page wider than the screen, the warning now shows in Chromium too, with both widths, and the list leaves out what is off the screen to the right.
- A new demo page, `delivery.html` (a date, a time slot, a gift-wrap box, a long list), and an example path recorded on it by paul with the keyboard alone, on WebKit, replayed on every engine.
- A test compares Chromium and WebKit on the demo pages: what differs (date fields, month fields, colour fields in the Tab order, control sizes, fonts on Linux) and what is the same.
- `docs/browsers.md`: the engine of each persona and why, what differs between engines for a tester, what an iPhone persona does not reproduce, setup on each system, and how to replay on one engine.
- README, PRIVACY.md and the `test-site` skill no longer say the browsers go into `~/.web-agent-testers`: only Playwright does, the browsers go into Playwright's own folder (`~/.cache/ms-playwright` on Linux).
- A persona whose browser died (a crash, a restart of the machine) can be started again: `wat start` and `wat stop` no longer stop on "does not answer". Each start has a key file of its own, removed when the browser ends, so a key left by an earlier browser on the same port is no longer taken for the new one. A browser that refuses the key gets a message that says to start it again.
- The report's overview has a site map: one card per screen, and the route of each persona as a line of its own colour and dash, drawn from the run log. It also shows which findings have a test (a bug recorded on a saved path) and which have none yet.
- `docs/demo-report/`: a run of nadia, tom and arjun on the demo shop, with their reports, traces, tests and screenshots, and the pages `wat report` wrote from them. The README links to it.
- On pushes to main and by hand, CI replays every example path (demo shop and TodoMVC) 20 times on each engine: Chromium and WebKit, and Firefox for the desktop paths. `npm run flaky` repeats the measure and prints, per path and engine, how many replays passed.
- A real run on the VitePress docs (`docs/runs/vitepress.md`): the plugin run by `claude -p` with ines, tom and lena, each finding checked by hand, its cost and time, and four paths that CI replays against the docs built at a pinned commit.
- `wat cost` reads a run's Claude Code transcript and prints, per persona and for the coordinator, the model, turns, input, output and cache tokens, time, and an estimated cost from list prices.
- The README has a "Cost and reliability" section: what a run cost, how the example paths replay 20 and 100 times, and how both were measured.
- `wat upload N <file>` gives a file field (or the styled label in front of a hidden one) a made-up file of `web-agent-testers/fixtures/`. The trace keeps the file name (new action `upload`); the compiled test finds the file in the `fixtures` folder next to its own folder.

The first, private version (9 December 2026):

- Claude Code plugin: the `test-site` skill starts one `web-tester` agent per persona, in parallel, and merges their reports.
- Six personas: two on desktop (Chrome, Safari), four on phones (iPhone SE, iPhone 15 Pro Max, Pixel 7, Galaxy S24), with language, dark mode, reduced motion and high contrast.
- `wat`: one headless Playwright browser per persona. Every click, fill or selection goes through a locator checked to find exactly the element the tester chose.
- Each path is saved as an Explore-Compile-Replay trace and compiled to a plain Playwright test. A check recorded as a bug is reported as a known bug until it is fixed.
- Demo shop with two seeded bugs, two example paths, and CI that replays them with no model.
