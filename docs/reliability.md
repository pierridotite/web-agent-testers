# Reliability ledger

Does the same thing give the same result when it runs again? This page puts the repeated runs side by side, failures included.

## Compiled tests, replayed with no model

Every CI run replays the compiled example paths with no model: once per engine in the `demo`, `todomvc`, `vitepress` and `excalidraw` jobs, and 20 times per path and engine in `flaky` on pushes to `main`. So the CI history is the same replays repeated, push after push. `bench/ci-history.ts` reads every CI run and the log of each replay job; the data is in [runs/data/ci-history.json](runs/data/ci-history.json).

```sh
node bench/ci-history.ts fetch    # needs gh: adds the CI runs since the last fetch
node bench/ci-history.ts render   # rewrites the tables below, offline
```

`npm test` checks that the tables match the data. A test here is one replay of one path on one engine.

<!-- reliability:start -->

From 2026-12-09 to 2026-12-18: every replay job of every CI run (pushes, pull requests, attempts included).

| Job | What it replays | Jobs | Failed | Tests run | Tests failed | Failed jobs that ran no test |
|---|---|---|---|---|---|---|
| `flaky` | every example path 20 times per engine | 47 | 1 | 35,140 | 1 | 0 |
| `demo` | the demo shop paths, once per engine | 90 | 0 | 2,189 | 0 | 0 |
| `todomvc` | the TodoMVC paths, once per engine | 124 | 1 | 1,164 | 0 | 1 |
| `vitepress` | the VitePress docs paths, once per engine | 72 | 2 | 700 | 0 | 2 |
| `excalidraw` | the Excalidraw paths, once per engine | 4 | 0 | 48 | 0 | 0 |

Every failed job, with its cause:

| Date | Job | Run | Event | Tests failed | Why |
|---|---|---|---|---|---|
| 2026-12-11 | `vitepress` | [48808602652](https://github.com/pierridotite/web-agent-testers/actions/runs/48808602652) | pull_request | none ran | installing the browsers failed: packages.microsoft.com answered 403 to apt on the runner |
| 2026-12-11 | `todomvc` | [48814092813](https://github.com/pierridotite/web-agent-testers/actions/runs/48814092813) | pull_request | none ran | installing the browsers failed: packages.microsoft.com answered 403 to apt on the runner |
| 2026-12-11 | `vitepress` | [48836957442](https://github.com/pierridotite/web-agent-testers/actions/runs/48836957442) | push | none ran | installing the browsers failed: packages.microsoft.com answered 403 to apt on the runner |
| 2026-12-11 | `flaky` | [48847179686](https://github.com/pierridotite/web-agent-testers/actions/runs/48847179686) | push | nadia-sign-out (firefox) | one replay of 800 timed out waiting for the Sign out button on Firefox (repeat 15 of 20); the other 59 replays of that path in the job passed, and every later run passed: a flaky replay |

<!-- reliability:end -->

## What the tables say

- In about 39,000 replays over 337 jobs, one replay failed on an unchanged build: `nadia-sign-out` on Firefox, 19 of 20 in that job, and every replay of it since has passed. That is a flaky replay, not a bug of the site.
- The three other failed jobs never ran a test: installing the browsers failed on the runner, because `packages.microsoft.com` answered 403 to `apt` on 11 December. Nothing in the repo had changed.
- The sites replayed here are the demo shop, which this repo serves itself, and builds pinned to one commit (TodoMVC, VitePress, Excalidraw). A pinned build never changes, so these numbers say how stable a replay is, not how a test holds up when the site changes.

Earlier one-off measures with the same tests: [flaky-20.txt](replays/flaky-20.txt) (360 replays, 0 failed) and [flaky-100.txt](replays/flaky-100.txt) (1,800 replays, 0 failed), and the six Excalidraw paths replayed 20 times each on Chromium, 120 of 120 ([the run](runs/excalidraw.md)).

## The agent side, not repeated yet

The testers themselves (the part that calls a model) have run a few times only, and never twice with the same inputs: what one run costs is measured on one sample ([VitePress docs](runs/vitepress.md), 0.48 USD), and whether two runs find the same bugs is not known. For the same measures on phones, with repeated agent runs, see the [mobile-agent-testers ledger](https://github.com/pierridotite/mobile-agent-testers/blob/main/docs/reliability.md).
