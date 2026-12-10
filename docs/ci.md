# CI

The tests are plain Playwright tests. CI needs Node, `@playwright/test` and the browsers: no
plugin, no model, no API key.

## The command

Add `@playwright/test` to your project once, with `npm install -D @playwright/test`. Then, in
CI:

```
npm ci
npx playwright install --with-deps chromium webkit firefox
BASE_URL=https://staging.example.com npx playwright test web-agent-testers/tests
```

`BASE_URL` is the address of the site to test. Without it, each test opens the address its
path was recorded on. `--with-deps` installs the browsers' Linux libraries too. Install the
engines your personas use only: Chromium for Chrome and Android, WebKit for Safari and
iPhones, Firefox for Firefox.

## The GitHub Action

This repository is also a GitHub Action that runs the replay on a pull request, or on each
preview deploy, and sums it up there:

```yaml
- uses: actions/checkout@v4
- uses: pierridotite/web-agent-testers@v0.2.0
  with:
    base-url: https://staging.example.com
```

It installs what the tests need, replays them with no model, uploads the HTML report and the
screenshots, posts one comment on the pull request, updated on each push, and fails the job
when a test failed. Its inputs, outputs, the comment, and workflows for a preview deploy or a
site started in the job: [GitHub Action](github-action.md).

## Engines and projects

With no Playwright config, each test runs on the engine of its persona: Chromium for nadia,
amelie and arjun, WebKit for paul, tom and lena, Firefox for ines, or the engine a persona's
[`browser` field](personas.md#engines) names. To run every path on several engines, give the
config one project per engine: a project's `browserName` wins over the persona's engine.
Playwright does not emulate phones in Firefox, so a firefox project leaves out the paths
recorded on a phone. This repository replays its examples on the three engines, and sorts the
paths by the device each test names, in [playwright.config.ts](../playwright.config.ts):

```ts
const tests = join(import.meta.dirname, "examples/tests");

const phonePaths = readdirSync(tests).filter((file) => {
  const device = /\.\.\.devices\["([^"]+)"\]/.exec(readFileSync(join(tests, file), "utf8"))?.[1];
  return device !== undefined && devices[device]?.isMobile === true;
});

export default defineConfig({
  testDir: "examples/tests",
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "firefox", use: { browserName: "firefox" }, testIgnore: phonePaths },
  ],
});
```

The persona's screen, touch, language and settings come from the test itself, on every
engine. To replay on one engine, see [Browsers](browsers.md#replaying-on-one-engine).

## Parameters and secrets

A value the tester typed with `--param` or `--secret` is read from the environment. Set it in
the job, and a secret from the repository's secrets:

```yaml
- run: npx playwright test web-agent-testers/tests
  env:
    BASE_URL: https://staging.example.com
    EMAIL: ci@example.com
    PASSWORD: ${{ secrets.STAGING_PASSWORD }}
```

The `// Run:` line at the top of each test lists the values it needs. A missing one fails the
test with `Set PASSWORD to replay this test`.

## Known bugs in the report

A known bug does not fail the job: the test passes with a `known bug` annotation while the bug
is there, and with a `bug fixed` annotation once the check holds. The `list` reporter does not
print annotations. The HTML report shows them on each test, and the JSON report has them under
`annotations`. To keep the HTML report of each run:

```yaml
- run: npx playwright test web-agent-testers/tests --reporter=list,html
- uses: actions/upload-artifact@v4
  if: ${{ !cancelled() }}
  with:
    name: playwright-report
    path: playwright-report/
```

## Tests match their traces

`wat compile --check` fails when a test no longer matches its trace: a test edited by hand,
or a trace changed without compiling again. It needs Node 22.18 or later and the plugin's
scripts, no browser. This repository runs it on every push, in `npm run check`. In your
project, run it with the version of the plugin that compiled the tests, for example from a
clone:

```
git clone https://github.com/pierridotite/web-agent-testers "$RUNNER_TEMP/wat"
node "$RUNNER_TEMP/wat/plugins/web-agent-testers/scripts/wat.ts" compile --check web-agent-testers/traces/*.trace.json
```

## Example: the TodoMVC job

This repository's CI replays the four [TodoMVC paths](runs/todomvc-react.md) on every push.
The job serves a pinned copy of TodoMVC, then replays the paths through the action on
Chromium, WebKit and Firefox: the phone paths are left out on Firefox. From
[ci.yml](../.github/workflows/ci.yml):

```yaml
todomvc:
  runs-on: ubuntu-24.04
  timeout-minutes: 15
  permissions:
    contents: read
    pull-requests: write
  steps:
    - uses: actions/checkout@v4
    - uses: actions/setup-node@v4
      with:
        node-version: 22
        cache: npm
    # With npm ci: the action uses the project's own @playwright/test
    - run: npm ci
    - name: Serve TodoMVC (the gh-pages build, pinned)
      run: |
        git clone --depth 50 -b gh-pages https://github.com/tastejs/todomvc "$RUNNER_TEMP/todomvc"
        git -C "$RUNNER_TEMP/todomvc" checkout 07f3c4bcbd38e2a10c996493e9a541755f042f1b
        (cd "$RUNNER_TEMP/todomvc" && python3 -m http.server 8080 --bind 127.0.0.1 > /dev/null 2>&1 &)
        sleep 2
    - name: Replay the four TodoMVC paths on Chromium, WebKit and Firefox (no model)
      uses: ./
      with:
        base-url: http://127.0.0.1:8080
        tests: examples/todomvc/tests
        browsers: chromium, webkit, firefox
        artifact-name: replay-todomvc
```

## Flaky paths

A path that passes once may fail the next time: a page still loading, an animation, a timer.
`npm run flaky`, in a clone of this repository, replays every example path 20 times on each
engine of the replay configs, with no retry, and prints how many replays passed:

```
npm run flaky                      20 replays of each path on each engine
npm run flaky -- 100 --workers 4   100 replays; the words after the number go to Playwright
```

It serves the demo shop itself. The TodoMVC paths need its build served as the TodoMVC job
does, and its address in `TODOMVC_URL`. The end of a run, from
[flaky-20.txt](replays/flaky-20.txt):

```
TodoMVC: each path replayed 20 times per engine, in 215 s
  amelie-remove-an-item   chromium 20/20  webkit 20/20
  arjun-clear-everything  chromium 20/20  webkit 20/20
  nadia-drop-a-task       chromium 20/20  webkit 20/20  firefox 20/20
  nadia-plan-the-week     chromium 20/20  webkit 20/20  firefox 20/20

No replay failed.
```

A path that failed gets a line per engine with the first line of its error, and the line of
the test. The count of known bugs says in how many replays a known bug was reported: fewer
than all means that its check held in some of them. It exits with code 1 when a replay
failed. The `flaky` job of [ci.yml](../.github/workflows/ci.yml) runs
`npm run flaky -- 20 --workers 2` on each push to main, and by hand with Run workflow: it
takes several minutes, so pull requests skip it. A run with 100 replays:
[flaky-100.txt](replays/flaky-100.txt).
