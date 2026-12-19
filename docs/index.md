# web-agent-testers

AI testers use your website like real people, on desktop and phone, from your own Claude Code.
Each tester is a persona with its own browser. Every path they take becomes a plain Playwright
test that replays in CI with no model.

## Pages

- [Getting started](getting-started.md): install the plugin, test a site, replay the tests.
- [Personas](personas.md): the seven testers, what each one changes in the browser, how to
  add one.
- [Browsers](browsers.md): which engine runs each persona, what changes from one engine to
  another, what a phone persona does not reproduce, where the browsers go, how to replay on
  one engine.
- [Commands](commands.md): every `wat` command, its arguments and what it prints: tabs,
  iframes, uploads, drag and drop, dialogs, accessibility checks, sign-in, the HTML report,
  the cost of a run, and the run log.
- [Compiler](compiler.md): how a path becomes a Playwright test.
- [Trace format](trace.md): every action and check of a trace, and the code it compiles to.
- [CI](ci.md): replay the tests on every push, with no model, with the GitHub Action or with
  Playwright alone, and measure flaky paths.
- [GitHub Action](github-action.md): replay the tests on each pull request or preview deploy,
  with a summary on the pull request, and run the testers on a schedule.
- [Security](security.md): what the testers may type, where secrets, accounts and sign-ins are
  kept, what is hidden and what is not.
- [Benchmark](benchmark.md): the seeded bugs of the demo shop, and what the compiled tests
  catch.
- [Reliability](reliability.md): every replay job of every CI run side by side, failures
  included, and what is not measured yet.
- [Scope and support](scope.md): what the project does not do, and the versions supported.
- [FAQ](faq.md): API key, your data, browsers, limits.

## Real runs

- [TodoMVC (React)](runs/todomvc-react.md): three personas, four paths, what they found.
- [VitePress docs](runs/vitepress.md): ines, tom and lena on a documentation site, and what
  the run cost.
- [Excalidraw](runs/excalidraw.md): amelie, nadia and arjun on the whiteboard, two
  untranslated texts fixed upstream, six paths.
- [reveal.js](runs/reveal.md): nadia, amelie and arjun on the demo deck: on a phone, a link to
  a slide opens the first slide; ten paths.
- [The demo shop](demo-report/REPORT.md): nadia, tom and arjun on the demo shop of this
  repository, with their screenshots, run logs, traces and tests, and the
  [HTML report](demo-report/report/index.html) that `wat report` wrote from them. On GitHub,
  open the HTML report from a clone: GitHub shows HTML files as code.

The code, the issues and the [README](../README.md) are on
[GitHub](https://github.com/pierridotite/web-agent-testers).
