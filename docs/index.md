# web-agent-testers

AI testers use your website like real people, on desktop and phone, from your own Claude Code.
Each tester is a persona with its own browser. Every path they take becomes a plain Playwright
test that replays in CI with no model.

## Pages

- [Getting started](getting-started.md): install the plugin, test a site, replay the tests.
- [Personas](personas.md): the seven testers, what each one changes in the browser, their
  engines, how to add one.
- [Commands](commands.md): every `wat` command, its arguments, what it prints, and the run log.
- [Compiler](compiler.md): how a path becomes a Playwright test.
- [CI](ci.md): replay the tests on every push, with no model.
- [FAQ](faq.md): API key, your data, browsers, limits.
- Trace format: a page is coming. Until then, [trace.ts](../plugins/web-agent-testers/scripts/trace.ts)
  describes every action and check.

## Real runs

- [TodoMVC (React)](runs/todomvc-react.md): three personas, four paths, what they found.

The code, the issues and the [README](../README.md) are on
[GitHub](https://github.com/pierridotite/web-agent-testers).
