# Contributing

Issues and pull requests are welcome. [docs/scope.md](docs/scope.md) says what the project does not do; report a vulnerability privately ([SECURITY.md](SECURITY.md)). Big pieces of work are tracked as issues labelled
`roadmap`, grouped in milestones and listed in the
[roadmap to 1.0](https://github.com/pierridotite/web-agent-testers/issues/13): pick one,
say so in the issue, and open draft pull requests early.

## Set up

```
npm install
npx playwright install chromium webkit firefox
npm run check        # type check, unit tests, recorder tests, links, traces match their tests
npm run replay       # replays examples/tests against the demo shop, no model: on Chromium and
                     # WebKit, and the desktop paths on Firefox
npm run flaky        # replays every example path 20 times per engine, counts the passes
```

The example tests type values from the environment, as a real project's tests do: set the
made-up ones listed in the `demo` job of `.github/workflows/ci.yml` before `npm run replay`
(the demo shop's accounts, and the command that reads its one-time codes).

On Linux, WebKit and Firefox need system libraries: `sudo npx playwright install-deps webkit firefox`
installs them. `node plugins/web-agent-testers/scripts/wat.ts setup --check` starts the engines
that `wat setup` installs and says what is missing. [docs/browsers.md](docs/browsers.md) says
what differs between the engines, and how to replay on one: `npm run replay -- --project webkit`.

`npm run flaky -- 100` replays 100 times. It includes the TodoMVC paths when `TODOMVC_URL`
gives the address of its gh-pages build, served as the `todomvc` job of the CI does.

## Rules of the code

- The compiler is pure: the same trace gives the same bytes. Change `examples/traces/` and
  run `node plugins/web-agent-testers/scripts/wat.ts compile examples/traces/*.trace.json`.
- Keep the plugin free of dependencies other than Playwright.
- The trace format is ECR's `ecr.trace/0`, with the vocabulary in
  [docs/trace.md](docs/trace.md). A new action or check is a format change: add it to that
  page with the code it compiles to (`tests/docs.test.ts` fails until it is there), and
  describe it in the pull request so it can be proposed to
  [explore-compile-replay](https://github.com/pierridotite/explore-compile-replay) too.
- Personas live in `plugins/web-agent-testers/personas.json`. A new one needs a reason a
  real person would use the site differently (device, browser, language, setting, habit).
  `wat personas` checks them.
- A claim in the README or in `docs/runs/` needs proof in the repo: a trace, a test, a
  screenshot, or a script that gives the number.
- A new `wat` command, flag or `WAT_` variable gets its place in `docs/commands.md`, and a new
  page of `docs/` a link in `docs/index.md`: `npm test` checks both.
- Never commit secrets, sign-in state or real user data. Tests use made-up data.

## Pull requests

- One topic per pull request, with a test for each behaviour change.
- `npm run check` and CI green before review.
- Short English commit messages.

## Maintainers

- Pierre Raffalli ([@pierridotite](https://github.com/pierridotite)): architecture, releases.
- Antonin Rivron ([@AntoninR-cmd](https://github.com/AntoninR-cmd)): co-maintainer, the [roadmap to 1.0](https://github.com/pierridotite/web-agent-testers/issues/13).
