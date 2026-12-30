<div align="center">

<img src="assets/logo.svg" alt="" width="96" height="96">

# web-agent-testers

**AI testers use your website like real people, on desktop and phone. Every path they take becomes a Playwright test.**

[![CI](https://github.com/pierridotite/web-agent-testers/actions/workflows/ci.yml/badge.svg)](https://github.com/pierridotite/web-agent-testers/actions/workflows/ci.yml)
[![Stars](https://img.shields.io/github/stars/pierridotite/web-agent-testers?style=flat)](https://github.com/pierridotite/web-agent-testers/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
![Desktop + phone](https://img.shields.io/badge/browsers-desktop%20%2B%20phone-blue)
![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-orange)
[![Paper](https://img.shields.io/badge/paper-Explore--Compile--Replay-18181B)](https://doi.org/10.5281/zenodo.24565285)

**[Docs](docs/index.md)** · **[Real run](docs/runs/todomvc-react.md)** · **[Example test](examples/todomvc/tests/nadia-plan-the-week.spec.ts)** · **[Personas](plugins/web-agent-testers/personas.json)** · **[Privacy](PRIVACY.md)** · **[Security](docs/security.md)** · **[Contributing](CONTRIBUTING.md)**

<sub>Part of the agent testers built on ECR: [mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers) · **web-agent-testers** · [Explore-Compile-Replay](https://github.com/pierridotite/explore-compile-replay) · [home page](https://pierridotite.github.io/explore-compile-replay/)</sub>

<a href="https://www.linkedin.com/in/pierre-raffalli/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/linkedin-follow-dark.svg"><img src="assets/linkedin-follow-light.svg" alt="Follow Pierre Raffalli on LinkedIn" width="250" height="40"></picture></a>
<a href="https://doi.org/10.5281/zenodo.24565285"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/paper-button-dark.svg"><img src="assets/paper-button-light.svg" alt="Read the ECR paper on Zenodo" width="250" height="40"></picture></a>

</div>

> [!TIP]
> **Testing a phone app?** [mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers) runs persona testers on Android and iOS; Android paths replay as Maestro flows.

<p align="center"><a href="assets/launch-video.mp4"><img src="assets/launch-video.gif" alt="Launch video, 19 seconds. Real screen recordings of three testers using TodoMVC at the same time, sped up between findings: nadia on Desktop Chrome, amelie on a Pixel 7 in French, arjun on a Galaxy S24. Each element is ringed in green just before the tester uses it, and the camera zooms in on each finding when it is found. Then an excerpt of the Playwright test compiled from nadia's path and the replay: 4 passed in 1.3 s, with no model. It ends on the repository address." width="100%"></a><br>
<sub>Real recordings of the <a href="docs/runs/todomvc-react.md">TodoMVC run</a>. <a href="assets/launch-video.mp4">Video (MP4)</a></sub></p>

No test scripts to write. You give a URL to Claude Code. It starts several testers at
once, each a persona with its own browser: a careful buyer on a laptop, a plumber on an
old iPhone SE, a French nurse on Android in dark mode. They use the site like new
visitors, write a report with screenshots, and save each path they took as a plain
Playwright test that replays in CI with no model.

Everything runs in your own Claude Code, on your machine: no runner, no API key, no server.
The testers' turns count on your Claude plan.

## Quick start

In Claude Code:

```
/plugin marketplace add pierridotite/web-agent-testers
/plugin install web-agent-testers@web-agent-testers
/web-agent-testers:test-site http://localhost:3000
```

The first run offers to install Playwright into `~/.web-agent-testers` and three browsers
(Chromium, WebKit, Firefox) into Playwright's own folder, `~/.cache/ms-playwright` on Linux
([other systems](docs/browsers.md#setting-up)). You get `web-agent-testers/REPORT.md` (the
problems, most serious first, merged across personas), one test per path in
`web-agent-testers/tests/`, the screenshots, and `web-agent-testers/report/index.html`: the
run as pages that open in a browser, each problem with its screenshot. Then, with no model:

```
npm install -D @playwright/test && npx playwright install
BASE_URL=https://staging.example.com npx playwright test web-agent-testers/tests
```

Or on every pull request, with the GitHub Action: it replays the tests against your preview
deploy, uploads the report and the screenshots, and sums them up in a comment.

```yaml
- uses: actions/checkout@v4
- uses: pierridotite/web-agent-testers@v0.2.0
  with:
    base-url: https://preview.example.com
```

The job needs `pull-requests: write` for the comment. [action.yml](action.yml) lists the other
inputs: the tests folder, the engines, the report's name. [docs/github-action.md](docs/github-action.md)
has whole workflows, also for a site started in the job.

Test sites you own or may test. Testers use made-up data and are told to stop before any payment.

<details>
<summary>What the demo run finds</summary>

<p align="center"><img src="assets/demo.png" alt="Two testers on the demo shop. Left, nadia on Desktop Chrome adds a tea: the message says it is in the cart but the header still says Cart (0), recorded as a bug. Middle, arjun on a Galaxy S24 taps Add to cart and nothing on his screen changes. Right, the Playwright test compiled from nadia's path, with the bug written as a known-bug check." width="100%"></p>

The [demo shop](demo-site/) has two deliberate bugs: the cart counter stays at 0 after
"Add to cart", and the newsletter field has no label. On desktop, nadia recorded the first
as a bug; `wat` flagged the second on the first screen. On a Galaxy S24, arjun found one
nobody planted: after "Add to cart", the confirmation is below the fold and nothing on his
screen changes. In Firefox, ines recorded the cart counter bug too. The three paths are in
[examples/](examples/) and replay in CI.

A whole run of nadia, tom and arjun on the demo shop, as `wat report` shows it: [docs/demo-report/report/index.html](docs/demo-report/report/index.html) (open it from a clone: GitHub shows HTML files as code).

</details>

## What it does

Each persona uses the site toward its goal and reports what gets in the way: broken
paths, wrong totals, controls with no name, fields with only a placeholder, targets under
24 px, pages that scroll sideways on a phone, console errors and failed requests. Seven
personas come with the plugin, three on desktop (Chrome, Safari, Firefox) and four on
phones, with their language, dark mode, reduced motion or high contrast.

Five accessibility checks are measured on the page, not guessed: a target under 24 x 24
px, a control with no name or only a placeholder, text contrast in light or dark mode, the
page at 200% zoom, and what still moves with reduced motion on. A tester records one like
any other check: it rings what it measured on a screenshot, and the test measures it again
at each replay, as in [nadia's newsletter path](examples/tests/nadia-sign-up-for-news.spec.ts).
With the keyboard only, as paul, each key says where the focus went and whether a person can
see it ([paul's path](examples/tests/paul-add-assam-with-keys.spec.ts)). If you install
axe-core with `wat setup --axe` (in `~/.web-agent-testers`, never in your project), the
testers can also list its rules with `wat axe`.

<details>
<summary>The seven personas</summary>

| Persona | Browser | Setting |
|---|---|---|
| nadia | Desktop Chrome | careful buyer, en-GB |
| paul | Desktop Safari | dark mode, keyboard only |
| ines | Desktop Firefox | teacher, Spanish, no other browser |
| tom | iPhone SE | in a hurry, small screen |
| amelie | Pixel 7 | French, dark mode, one hand |
| lena | iPhone 15 Pro Max | German, reduced motion |
| arjun | Galaxy S24 | impatient, high contrast |

Add your own in [`personas.json`](plugins/web-agent-testers/personas.json). Any
[Playwright device](https://playwright.dev/docs/emulation#devices) works, in its own engine:
iPhone and Safari personas run on WebKit, Safari's engine, not Safari itself, and ines on
Playwright's build of Firefox ([what differs, and what a phone persona does not
reproduce](docs/browsers.md)). A `browser` field (`chromium`, `webkit` or `firefox`) runs a
persona on another engine; Firefox runs desktop devices only. `wat personas` checks every
persona and shows its engine.

</details>

## How it works

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/how-it-works-dark.svg"><img src="assets/how-it-works-light.svg" alt="Three steps. Explore, with a model, on your machine: a URL goes to the test-site skill in your Claude Code, which starts one web-tester agent per persona, here nadia on Desktop Chrome, tom on an iPhone SE and arjun on a Galaxy S24, each with its own browser that it drives through wat. Compile, with no model: each path becomes an ECR trace, such as nadia-buy-assam.trace.json, and the compiler turns it into a Playwright test, nadia-buy-assam.spec.ts. Replay, in CI with no model: npx playwright test replays the tests; checks pass or fail, and known bugs are reported, not failed." width="420"></picture></p>

## Every path becomes a test

A tester that walks through your site took a path no script would have written. Each
action goes through the locator that will be written in the test (a test id, a role and
its name, a label, a placeholder, a text), after the recorder checked on the live page that
this locator finds exactly the element the tester chose. So what was explored is what the
test replays. A problem recorded as a bug becomes part of the test: it shows as `known bug`
while it is there and `bug fixed` once it is gone, without stopping the rest of the path.

The paths follow Explore-Compile-Replay (ECR), my open format for turning an agent's path
into a standard test with no model in the loop. [mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers)
compiles them to Maestro flows for phone apps; this plugin compiles them to Playwright tests
for the web. ECR has its own repository and a paper.

<p align="center">
<a href="https://doi.org/10.5281/zenodo.24565285"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/paper-button-dark.svg"><img src="assets/paper-button-light.svg" alt="Read the ECR paper on Zenodo" width="250" height="40"></picture></a>
<a href="https://github.com/pierridotite/explore-compile-replay"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/ecr-repo-button-dark.svg"><img src="assets/ecr-repo-button-light.svg" alt="Open the ECR repository on GitHub" width="250" height="40"></picture></a>
</p>

<details>
<summary>Cite the paper (BibTeX)</summary>

```bibtex
@misc{raffalli2026ecr,
  title     = {Explore, Compile, Replay: Turning Persona-Driven Agent Explorations into Deterministic Tests},
  author    = {Raffalli, Pierre},
  year      = {2026},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.24565285},
  url       = {https://doi.org/10.5281/zenodo.24565285},
  note      = {Preprint}
}
```

</details>

<details>
<summary>How the testers drive the browser</summary>

Each tester drives a headless browser through `wat`, a small command line in the plugin:
`wat look`, `wat click 14`, `wat fill 6 "text"`, `wat expect visible "Thank you"`,
`wat bug visible "Cart (1)"`, `wat save buy-tea`. After each command it gets a screenshot
and a numbered list of what is on the screen. A secret is typed with `--secret PASSWORD`,
a test account's field with `--account shopper.password`: the trace and the test keep the
name, never the value, and the screenshots hide it. `wat save-signin` keeps a persona's
sign-in for `wat start --signed-in`, in a file only you can read and git ignores; a path
started from it begins with the steps that signed in, so its test signs in too. A one-time
code comes from a command you give, such as one that reads a test mailbox, run again by the
test at replay. What the testers may type, where secrets are kept and what is hidden:
[docs/security.md](docs/security.md). `wat compile --check` fails when a test no longer
matches its trace. Every target, action and check a trace can hold, with the code it
compiles to: [docs/trace.md](docs/trace.md).

</details>

## Real runs

On the [VitePress](https://vitepress.dev) docs, built from their repository at a pinned
commit and served locally, the plugin ran with no human in the loop (`claude -p`): ines in
Firefox in Spanish, tom on an iPhone SE, lena on an iPhone 15 Pro Max in German. In 88 s and
for 0.48 USD, they found Portuguese words in the Spanish guide, Spanish questions with no
opening "¿", and two buttons named "Menu" on phone pages. Of the six problems in their
report, three held when checked again by hand and three were false alarms
([docs/runs/vitepress.md](docs/runs/vitepress.md)). Their four paths replay in CI against
the same build.

On [Excalidraw](https://github.com/excalidraw/excalidraw), built from its repository at a
pinned commit, three personas found that on a phone in French the shape buttons still say
"Diamond" and the "Generate" heading stays in English, in every language. Both are fixed in
[excalidraw/excalidraw#13112](https://github.com/excalidraw/excalidraw/pull/13112), opened
from this run. Their six paths replayed 120 of 120 times with no model, and replay in CI
against the same build ([docs/runs/excalidraw.md](docs/runs/excalidraw.md)).

On the [reveal.js](https://github.com/hakimel/reveal.js) demo deck, served as it is from its
repository at a pinned commit, three personas found that on a phone a link to a slide opens the
first slide and the address loses its slide, now reported with a fix in
[hakimel/reveal.js#3986](https://github.com/hakimel/reveal.js/pull/3986). Their ten paths replayed 200 of 200 times with no
model, and replay in CI ([docs/runs/reveal.md](docs/runs/reveal.md)).

On [draw.io](https://github.com/jgraph/drawio), served as it is from its repository at a
pinned commit, three personas found that on a phone the menu bar becomes unreadable after the
first change. Ten of their paths replayed 200 of 200 times with no model, and replay in CI
([docs/runs/drawio.md](docs/runs/drawio.md)).

On [TodoMVC](https://github.com/tastejs/todomvc) (React), the to-do app web frameworks use
to compare themselves, three personas recorded four paths and found that the checkbox of
every to-do has no accessible name, that "Clear completed" is 19 px high, and that on a
phone the only way to delete a to-do appears after touching the row. The four tests replay
in about 1.5 s with no model, in CI, on every push.

<details>
<summary>The run, persona by persona</summary>

| Persona | Device | Paths | What stood out |
|---|---|---|---|
| nadia | Desktop Chrome | plan the week, drop a task | unnamed checkboxes, delete only under the mouse |
| amelie | Pixel 7, French, dark | remove an item | delete hidden until the row is touched, "Double-click to edit" on a phone |
| arjun | Galaxy S24, high contrast | clear everything | "Clear completed" target 19 px high |

Details, screenshots and what was checked again by hand: [docs/runs/todomvc-react.md](docs/runs/todomvc-react.md).
In this run the tester was Claude in a Claude Code session typing the `wat` commands, as
the plugin's agent does.

</details>

<details>
<summary>Limits of this first version</summary>

- No sign-in through another site. An iframe from another origin is noted, not entered.
- An upload goes through a file field or its label, and a drag drops on the middle of an element.

</details>

**Tested your own site?** [Add it to this list](https://github.com/pierridotite/web-agent-testers/issues/new?template=show-your-site.yml):
the site, the personas and browsers, what the testers found, and a public link (your run,
or the issue you opened in the site's repository). Sites with a bug reported upstream come
first.

## Cost and reliability

What a run of the plugin costs, measured on its Claude Code transcript with `wat cost`:

<!-- To add a run: run wat cost on its session, commit the output as docs/runs/<app>/cost.txt, add a row. -->
| Run | Personas | Time | Cost | Measure |
|---|---|---|---|---|
| [VitePress docs](docs/runs/vitepress.md) | ines, tom, lena | 86 s | 0.48 USD | [cost.txt](docs/runs/vitepress/cost.txt), [result.json](docs/runs/vitepress/plugin-output/result.json) |

The skill, on claude-opus-5-5, cost 0.36 USD of it, and the three testers, on
claude-sonnet-5-5, 0.12 USD together.

How the compiled tests hold, with no model: seven example paths of the demo shop and TodoMVC,
measured on 10 December, each replayed on Chromium and WebKit, and the four desktop ones on
Firefox too. CI replays every example path the same way, 20 times, on each push to main.

| Replays per path and engine | Replays | Failed | Output |
|---|---|---|---|
| 20 | 360 | 0 | [flaky-20.txt](docs/replays/flaky-20.txt) |
| 100 | 1,800 | 0 | [flaky-100.txt](docs/replays/flaky-100.txt) |

Every CI run since 9 December, side by side: about 39,000 replays of these paths with no model, 1 failed (a Firefox replay that passed on the next 59), and 3 jobs stopped before any test because the runner could not install the browsers. One run of the testers has had its cost measured; agent runs have not been repeated yet. [The reliability ledger](docs/reliability.md).

<details>
<summary>How it was measured</summary>

**Cost.** After a run, from the folder where you ran Claude Code:

```sh
node plugins/web-agent-testers/scripts/wat.ts cost           # the newest session of this folder
node plugins/web-agent-testers/scripts/wat.ts cost ~/.claude/projects/<project>/<session>.jsonl
```

It reads the session's transcript, where the skill runs, and each tester's transcript in
`<session>/subagents/`. It counts each reply of the model once, adds up its input, output,
cache read and cache write tokens per persona, and prices them at Anthropic's list prices of
2026-12-10 (the table is in [scripts/cost.ts](plugins/web-agent-testers/scripts/cost.ts)).
The cost is an estimate: what you pay depends on your plan. The time runs from the first line
of the transcript to its last. The VitePress run was made headless
(`claude -p --output-format stream-json --verbose`); the total that `wat cost` gives for it
is the `total_cost_usd` that Claude Code printed at its end, 0.4836944 USD, and so are the
costs per model.

**Replays.** `npm run flaky` replays every example path 20 times on each engine and prints,
per path and engine, how many replays passed; `npm run flaky -- 100` replays 100 times. The
TodoMVC paths need its build served, as [CONTRIBUTING.md](CONTRIBUTING.md) says. CI runs it
20 times on each push to main and by hand (the `flaky` job of
[ci.yml](.github/workflows/ci.yml)). The outputs above were made with two workers on a 4-CPU
machine shared with other jobs: 486 s for the 360 replays.

</details>

## Contributing

Issues and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md). `npm run check`
runs everything offline, `npm run replay` replays the demo paths. The [docs](docs/index.md)
are markdown pages in `docs/`, also built into a site with Jekyll.

## Credits

[Claude Code](https://docs.claude.com/en/docs/claude-code) ·
[Playwright](https://playwright.dev) ·
[TodoMVC](https://github.com/tastejs/todomvc)

## Contributors

Co-maintained by Antonin Rivron ([@AntoninR-cmd](https://github.com/AntoninR-cmd)), who drives the [roadmap to 1.0](https://github.com/pierridotite/web-agent-testers/issues/13).
Thanks to everyone who has contributed. Want to help? [Start here](CONTRIBUTING.md).

<a href="https://github.com/pierridotite/web-agent-testers/graphs/contributors"><img src="https://contrib.rocks/image?repo=pierridotite/web-agent-testers" alt="Contributors" /></a>

Made by Pierre Raffalli · [LinkedIn](https://www.linkedin.com/in/pierre-raffalli/) · [GitHub](https://github.com/pierridotite) · MIT license

## Star history

<a href="https://star-history.com/#pierridotite/web-agent-testers&Date"><picture><source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=pierridotite/web-agent-testers&type=Date&theme=dark"><img src="https://api.star-history.com/svg?repos=pierridotite/web-agent-testers&type=Date" alt="Star History Chart"></picture></a>
