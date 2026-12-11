# GitHub Action

The tests the testers write are plain Playwright tests: they replay with no model. This action
replays them on your pull requests, against an address you give it, such as a preview deploy.
It uploads the HTML report and the screenshots of the failures, and sums up the replay in a
comment on the pull request, updated on each push.

```yaml
- uses: actions/checkout@v4
- uses: pierridotite/web-agent-testers@v0.2.0
  with:
    base-url: https://staging.example.com
```

The job needs the `pull-requests: write` permission for the comment.

## On each preview deploy

Hosts that deploy each pull request, such as Vercel, tell GitHub when a deploy is ready (a
`deployment_status` event). This workflow replays the tests on the deploy:

```yaml
# .github/workflows/web-agent-testers.yml
name: web-agent-testers

on: deployment_status

permissions:
  contents: read
  pull-requests: write # the comment

jobs:
  replay:
    # Once the deploy is ready
    if: github.event.deployment_status.state == 'success'
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.deployment.sha }} # the tests of the commit that was deployed
      - uses: pierridotite/web-agent-testers@v0.2.0
        with:
          base-url: ${{ github.event.deployment_status.environment_url }}
```

- The comment goes on the open pull request of the deployed commit.
- `environment_url` is the address of the deploy. If your host leaves it empty, use `target_url`.
- A production deploy starts the workflow too. To skip it, also check
  `github.event.deployment.environment`: the names of the environments depend on your host.
- The job runs the tests of the deployed commit with a token that can comment. If your host
  deploys the pull requests of forks without asking you, their tests run with that token too.

## On each pull request, with the site started in the job

With no preview deploy, start the site in the job and give the action its local address:

```yaml
# .github/workflows/web-agent-testers.yml
name: web-agent-testers

on: pull_request

permissions:
  contents: read
  pull-requests: write

jobs:
  replay:
    runs-on: ubuntu-24.04
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - name: Start the site
        run: |
          (npm start > /dev/null 2>&1 &)
          for i in $(seq 60); do curl -sf http://127.0.0.1:3000 > /dev/null && break; sleep 1; done
      - uses: pierridotite/web-agent-testers@v0.2.0
        with:
          base-url: http://127.0.0.1:3000
```

This repository's [CI](../.github/workflows/ci.yml) replays its example paths this way, on the
demo shop, on TodoMVC and on the VitePress docs.

## The comment

On a pull request that fixed the demo shop's cart counter but reworded its order
confirmation, the comment reads:

<!-- The summary of tests/fixtures/report-demo-broken.json, as action/summary.ts writes it (tests/action.test.ts checks it) -->
> ### web-agent-testers: 1 of 2 paths failed, 1 bug fixed
>
> The tests of `examples/tests` replayed on http://127.0.0.1:4173, with no model.
>
> **Failed**
>
> - **nadia-buy-assam** (Chromium, WebKit) failed at `s6: Places the order`: `Thank you! Your order is on its way.` did not appear.
>
> **Bugs fixed**
>
> - **nadia-buy-assam** (Chromium, WebKit) at `s3: Adds the Assam to her cart`: `Cart (1)` is visible now (check `s3-visible-2`).
>
> For the replay to fail if one comes back, remove `"observed": "failed"` from its check in the trace, then compile the test again (`wat compile`).
>
> <details><summary>Passed</summary>
>
> - **arjun-subscribe** (Chromium, WebKit)
>
> </details>

- **Failed**: the step where each path stopped, with the persona's intent for that step, and
  what went wrong in plain words. A path that failed the same way on several engines is one line.
- **Known bugs still there**: checks that were false when the path was recorded (`wat bug`).
  They are reported, and they do not fail the replay.
- **Bugs fixed**: such checks that are true now.
- Each path shows the engines it replayed on. On GitHub, the comment ends with links to the
  HTML report and to the run.

There is one comment per tests folder: the action finds it again by a hidden marker and
updates it on each push. The same summary is in the job summary. The job fails when a path
fails; to only report, add `continue-on-error: true` to the step.

On a pull request from a fork, the token cannot comment: the action says so in a notice, and
the summary stays in the job summary. The same happens when the job does not have the
`pull-requests: write` permission.

## Inputs

| Input | Default | What it is |
|---|---|---|
| `base-url` | required | The address of the site. Each test opens its pages there (`BASE_URL`). |
| `tests` | `web-agent-testers/tests` | The folder of the compiled tests. |
| `browsers` | empty | The engines to replay every test on, such as `chromium, webkit, firefox`. Empty: each test on its persona's engine. See [Engines](#engines). |
| `comment` | `true` | `false` leaves the summary in the job summary only. |
| `github-token` | `${{ github.token }}` | The token that comments on the pull request. |
| `artifact-name` | `web-agent-testers-report` | The name of the artifact with the HTML report and the screenshots. Give each use of the action in a workflow its own. |

## Outputs

| Output | What it is |
|---|---|
| `passed` | The number of paths that passed on every engine. |
| `failed` | The number of paths that failed on at least one engine. |
| `known-bugs` | The number of known bugs still there. |
| `bugs-fixed` | The number of known bugs that are fixed now. |
| `report-url` | The address of the artifact with the HTML report and the screenshots. |

Give the step an `id` to read them, for example `steps.replay.outputs.failed`.

## Parameters and secrets

A value that a tester typed with `--param` or `--secret` is not in the test. The test reads it
from the environment when it replays, and its first lines say which
(`// Run: EMAIL=... BASE_URL=...`). Give these values to the action as `env`, and the secret
ones from the repository's secrets (Settings, Secrets and variables, Actions):

```yaml
      - uses: pierridotite/web-agent-testers@v0.2.0
        with:
          base-url: https://staging.example.com
        env:
          EMAIL: ci@example.com
          PASSWORD: ${{ secrets.TEST_PASSWORD }}
```

When one is missing, the path fails at the step that needs it, and the comment says
`Set EMAIL to replay this test`. Use a test account with made-up data. GitHub gives no
secrets to the workflows of pull requests from forks: there, a test that needs one fails.

## Engines

By default each test replays on its persona's engine: Chromium for Chrome and Android, WebKit
for Safari and iPhone, Firefox for Firefox. With the `browsers` input, every test replays on
each engine listed, except that a path recorded on a phone does not replay on Firefox:
Playwright has no phone emulation in Firefox. The action installs only the engines it needs,
with their system libraries.

## Playwright and Node

The action uses your project's own `@playwright/test` when the tests find it: run `npm ci`
before the action. Otherwise it installs version 1.63.0, the one the plugin uses, in the
runner's temporary folder, outside your project. It replays with its own Playwright config, so
your project needs none: JSON and HTML reports, a screenshot of each failure, no retries. Its
scripts need Node 22.18 or later; it sets up Node 22 when the runner's Node is older.

## Optional: the testers on a schedule

The replay uses no model. The testers themselves can run in GitHub Actions too: Claude Code
with this plugin, on your own Anthropic API key, for example once a week on a staging site.
They report new problems and record new paths. This is off by default: nothing runs until you
add the workflow below, and then only when you start it.

1. Add a repository secret named `ANTHROPIC_API_KEY` (Settings, Secrets and variables,
   Actions), with an API key from the Claude Console.
2. Add this workflow. You start it from the Actions tab. To run it every week, remove the `#`
   in front of the two `schedule` lines.

```yaml
# .github/workflows/web-agent-testers-explore.yml
name: web-agent-testers explore

on:
  workflow_dispatch:
  # schedule:
  #   - cron: "17 6 * * 1" # Mondays at 06:17 UTC

permissions:
  contents: read

jobs:
  explore:
    runs-on: ubuntu-24.04
    # Stops the run, and what it spends, after an hour
    timeout-minutes: 60
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      # The system libraries of the three browsers: wat setup downloads the browsers, not these
      - run: npx -y playwright@1.63.0 install-deps chromium webkit firefox
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          # The workflow's own token: no GitHub App to install
          github_token: ${{ secrets.GITHUB_TOKEN }}
          plugin_marketplaces: https://github.com/pierridotite/web-agent-testers.git
          plugins: web-agent-testers@web-agent-testers
          prompt: |
            Test https://staging.example.com with the test-site skill of the web-agent-testers
            plugin, with the personas nadia, tom and arjun. Nobody can answer questions in this
            run: if Playwright is not installed, run wat setup without asking.
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: web-agent-testers-explore
          # The reports, traces, tests and screenshots, not the state of the browsers
          path: |
            web-agent-testers/
            !web-agent-testers/run/
```

3. Read `REPORT.md` in the artifact, or `report/index.html`. Commit the tests you want to keep
   to `web-agent-testers/tests/`, with their traces: from then on, the replay checks them on
   each pull request.

- The site must be reachable from GitHub's runners. Use a staging site, not production: the
  testers fill in forms with made-up data, and stop before any payment.
- The action runs Claude Code in auto mode: a safety review decides each command that no
  allow rule covers, the testers' `wat` commands included. If the end of the log shows a
  `permission_denials_count` above 0, allow those commands with `--allowedTools` in
  `claude_args`, as the [action's documentation](https://github.com/anthropics/claude-code-action)
  explains.
- This workflow has not been run from this repository yet.

### Cost

<!-- The measured cost of this workflow goes here once it has run: tokens and dollars, the time, from the log of the step. -->
**Not measured for this workflow yet.** The closest measure is the plugin run with no one at
the keyboard (`claude -p`) on the VitePress docs: three personas, 86 s, 0.48 USD, in
[Cost and reliability](../README.md#cost-and-reliability).

The run is billed to the Anthropic account of the key, by the tokens it uses; it does not
count on a Claude plan. At the end of the run, the log of the step shows Claude Code's own
estimate of its cost (`total_cost_usd`), with its number of turns (`num_turns`) and its time
(`duration_ms`). The Claude Console shows what was billed. Start the workflow by hand once,
and look at both, before you turn on the schedule.
