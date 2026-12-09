<div align="center">

<img src="assets/logo.svg" alt="" width="96" height="96">

# web-agent-testers

**AI testers use your website like real people, on desktop and phone. Every path they take becomes a Playwright test.**

[![CI](https://github.com/pierridotite/web-agent-testers/actions/workflows/ci.yml/badge.svg)](https://github.com/pierridotite/web-agent-testers/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-orange)
![Playwright](https://img.shields.io/badge/tests-Playwright-2EAD33)
[![Paper](https://img.shields.io/badge/paper-Explore--Compile--Replay-18181B)](https://doi.org/10.5281/zenodo.24565285)

**[Quick start](#quick-start)** · **[Personas](plugins/web-agent-testers/personas.json)** · **[Example test](examples/tests/nadia-buy-assam.spec.ts)** · **[Privacy](PRIVACY.md)** · **[Contributing](CONTRIBUTING.md)**

<a href="https://www.linkedin.com/in/pierre-raffalli/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/linkedin-follow-dark.svg"><img src="assets/linkedin-follow-light.svg" alt="Follow Pierre Raffalli on LinkedIn" width="160" height="54"></picture></a>

</div>

<p align="center"><img src="assets/demo.png" alt="Two testers on the demo shop. Left, nadia on Desktop Chrome adds a tea: the message says it is in the cart but the header still says Cart (0), recorded as a bug. Middle, arjun on a Galaxy S24 taps Add to cart and nothing on his screen changes. Right, the Playwright test compiled from nadia's path, with the bug written as a known-bug check." width="100%"></p>

A Claude Code plugin. You give it a URL. It starts several testers at once, each one a
persona with its own browser: a careful buyer on a laptop, a plumber on an old iPhone SE,
a French nurse on Android in dark mode. They use the site like new visitors, write a
report with screenshots, and save each path as a plain Playwright test that replays in
CI with no model.

Everything runs in your own Claude Code, on your machine. No runner, no API key, no server.

## Quick start

In Claude Code:

```
/plugin marketplace add pierridotite/web-agent-testers
/plugin install web-agent-testers@web-agent-testers
/web-agent-testers:test-site http://localhost:3000
```

The first run asks to download Playwright and two browsers (Chromium and WebKit) into
`~/.web-agent-testers`. Then you get:

- `web-agent-testers/REPORT.md`: the problems, most serious first, merged across personas
- `web-agent-testers/tests/*.spec.ts`: one Playwright test per path
- `web-agent-testers/traces/*.trace.json`: what each tester did, step by step
- `web-agent-testers/runs/<persona>/`: screenshots and each tester's own report

Test sites you own or may test. Testers fill forms with made-up data and are told to stop before any payment.

## Replay with no model

```
npm install -D @playwright/test && npx playwright install
BASE_URL=https://staging.example.com npx playwright test web-agent-testers/tests
```

A test fails when the site stops behaving the way the persona saw it, and names the step.
A problem the tester recorded as a bug does not fail the test: it shows as a `known bug`
annotation while it is there, and as `bug fixed` once it is gone.

<details>
<summary>How it works</summary>

- Each tester drives a headless browser through `wat`, a small command line in the plugin
  (`wat look`, `wat click 14`, `wat fill 6 "text"`, `wat expect visible "Thank you"`,
  `wat bug visible "Cart (1)"`, `wat save buy-tea`). After each command it gets a
  screenshot and a numbered list of what is on the screen.
- Before an action runs, the recorder finds the most readable locator for the element
  (test id, role and name, label, placeholder, text) and checks on the live page that it
  finds exactly that element. The action then runs through that locator, so what was
  explored is what the test replays.
- Each path is saved as an [Explore-Compile-Replay](https://github.com/pierridotite/explore-compile-replay)
  trace, then compiled to a test. The compiler is pure (same trace, same bytes), maps each
  step to one `test.step`, and writes secrets by name only (`--secret PASSWORD` reads
  `$PASSWORD` at record and at replay time).
- `wat compile --check` fails when a test no longer matches its trace.

</details>

<details>
<summary>Personas</summary>

| Persona | Device | Setting |
|---|---|---|
| nadia | Desktop Chrome | careful buyer, en-GB |
| paul | Desktop Safari | dark mode, keyboard only |
| tom | iPhone SE | in a hurry, small screen |
| amelie | Pixel 7 | French, dark mode, one hand |
| lena | iPhone 15 Pro Max | German, reduced motion |
| arjun | Galaxy S24 | impatient, high contrast |

Edit [`personas.json`](plugins/web-agent-testers/personas.json) to add your own. Any
[Playwright device](https://playwright.dev/docs/emulation#devices) works.

</details>

<details>
<summary>Limits of this first version</summary>

- One tab per tester. Pages the site opens in a new tab are reported, not followed.
- No file upload, no drag and drop, no iframes, no sign-in through another site.
- The cost of a run is whatever your Claude plan spends on the testers' turns. It has not
  been measured yet.
- iPhone personas use WebKit, which is Safari's engine, not Safari itself.

</details>

## Related

- [mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers): the same idea for iOS and Android apps, on GitHub Actions.
- [Explore-Compile-Replay](https://github.com/pierridotite/explore-compile-replay): the pattern both use. Explore once with an agent, compile to a standard test, replay with no model. [Paper](https://doi.org/10.5281/zenodo.24565285).

## Contributors

Thanks to everyone who has contributed. Want to help? [Start here](CONTRIBUTING.md).

<a href="https://github.com/pierridotite/web-agent-testers/graphs/contributors"><img src="https://contrib.rocks/image?repo=pierridotite/web-agent-testers" alt="Contributors" /></a>

Made by Pierre Raffalli · [LinkedIn](https://www.linkedin.com/in/pierre-raffalli/) · [GitHub](https://github.com/pierridotite) · MIT license
