# Getting started

## What you need

- [Claude Code](https://docs.claude.com/en/docs/claude-code).
- Node.js 22.18 or later, with npm. `wat`, the command line the testers use, is TypeScript
  that Node runs directly.
- A site you own or may test, on your machine or on a staging address.

## Install the plugin

In Claude Code:

```
/plugin marketplace add pierridotite/web-agent-testers
/plugin install web-agent-testers@web-agent-testers
```

## Test a site

Start your site, then give its address to the plugin:

```
/web-agent-testers:test-site http://localhost:3000
```

The first run checks the personas and the browsers, with `wat personas` and
`wat setup --check`. If Playwright is not there, the plugin asks before it runs `wat setup`,
which downloads Playwright into `~/.web-agent-testers` and three browsers (Chromium, WebKit
and Firefox) into Playwright's own folder ([where](browsers.md#setting-up)), once, then starts
each of them to check that it works. When one does
not start, the message says what to install. On Linux it is a command with `sudo`, which you
run yourself, then `wat setup --check` again. Until then, the plugin uses only personas of the
browsers that start. See [`wat setup`](commands.md#wat-setup).

Then three testers start at the same time, each with its own browser: nadia on Desktop
Chrome, tom on an iPhone SE and arjun on a Galaxy S24. To choose others, name them after the
address:

```
/web-agent-testers:test-site http://localhost:3000 amelie lena
```

[Personas](personas.md) lists the seven. Name ines when the site must work in Firefox. Each
tester uses the site toward its persona's goal, saves each path it takes with the checks that
matter, and writes a report. When they are all done, the plugin merges their reports into one,
and writes the run as HTML pages with [`wat report`](commands.md#wat-report).

No site at hand? The repository has a demo shop with two planted bugs. In a terminal, with
only Node:

```
git clone https://github.com/pierridotite/web-agent-testers wat-demo
node wat-demo/tests/serve-demo.ts 4173
```

Then test `http://127.0.0.1:4173/`. The shop has 24 more bugs that are off until an address
asks for them: `http://127.0.0.1:4173/?bug=cart-total-wrong` switches one on for the visit,
`?bug=` switches them off. Their ids and what each one breaks are in
[bench/bugs.json](../bench/bugs.json). A run of three testers on this shop, with its report, is
in [the demo report](demo-report/REPORT.md).

## What you get

Everything is written to `web-agent-testers/` in your project:

| Path | What it is |
|---|---|
| `REPORT.md` | the problems, most serious first, merged across personas, and the list of tests |
| `runs/<persona>/report.md` | the report of one tester |
| `runs/<persona>/001.png`, ... | a screenshot after each command |
| `runs/<persona>/log.jsonl` | the [run log](commands.md#the-run-log): one line per command, with its time, element, page, screenshot and trace step |
| `runs/<persona>/run.json` | the run in short: device, engine, start and end, numbers of commands, screenshots and failed commands, paths saved |
| `traces/<persona>-<path>.trace.json` | each path, as an Explore-Compile-Replay trace |
| `tests/<persona>-<path>.spec.ts` | each path, as a Playwright test |
| `report/index.html` | the run as HTML pages that open from the disk: the findings with their screenshots, a site map, one page per persona ([`wat report`](commands.md#wat-report)) |
| `accounts.json` | yours, when the site has a sign-in: the test accounts, as names of environment variables ([wat accounts](commands.md#wat-accounts)) |
| `fixtures/` | yours: made-up files a tester may upload, which the tests upload again |
| `signin/` | sign-ins saved by `wat save-signin`: cookies, never to commit (it holds its own `.gitignore`) |
| `run/` | the browsers' state while they run |

Testing again in the same folder adds to each persona's run log and screenshots. Commit
`traces/`, `tests/`, and `accounts.json` and `fixtures/` if you have them. Add `web-agent-testers/runs/`, `web-agent-testers/run/` and
`web-agent-testers/report/` to `.gitignore`: they hold screenshots, run logs, browser state,
and pages made from them.

## Replay with no model

The tests are plain Playwright tests. In your project:

```
npm install -D @playwright/test && npx playwright install
BASE_URL=http://localhost:3000 npx playwright test web-agent-testers/tests
```

A test fails when the site no longer behaves as the persona saw it. A problem the tester
recorded as a bug does not fail it: the test reports it as `known bug` while it is there, and
as `bug fixed` once it is gone. A value the tester typed from the environment, such as an
email or a password, is read from the environment again:
`EMAIL=nadia@example.com npx playwright test web-agent-testers/tests`.

Next: [replay in CI](ci.md), or [drive a browser yourself](commands.md).
