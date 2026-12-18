# Privacy

web-agent-testers collects no data. There is no server, no analytics and no account.

- The plugin is a skill and an agent that run in your own Claude Code, on your machine.
  They run the `web-agent-testers` command line, which npx downloads from npm at the exact
  version the plugin names (its source is the `cli` folder of this repository). The testers are Claude Code agents: what they read (screenshots, page text)
  goes to Anthropic under your own Claude login and Anthropic's terms, like anything else
  you do in Claude Code.
- The browsers run headless on your machine. Screenshots, run logs, traces, tests and
  reports are written to `web-agent-testers/` in your project, and nowhere else.
- `wat setup` downloads Playwright from npm, once, into `~/.web-agent-testers`, and its
  browsers from Playwright's servers into Playwright's own folder, `~/.cache/ms-playwright`
  on Linux ([other systems](docs/browsers.md#setting-up)).
- A value typed with `--secret NAME` or `--account NAME.FIELD` is read from your
  environment. Traces, tests and run logs keep the name only, what `wat` prints shows
  `[secret NAME]` instead, and screenshots hide it.
- `wat save-signin` writes the browser's cookies and storage for the site under test to
  `web-agent-testers/signin/<persona>.json`, a file only your user can read, in a folder
  git ignores. It stays on your machine; delete the folder to forget the sign-ins.
- A one-time code command (an account field with `"command": true`) runs on your machine
  when a tester types the code, and wherever the compiled test replays. What it prints is
  typed, never shown or stored.
- Replaying the compiled tests calls no model.
- `wat cost` reads Claude Code's transcript of a session on your machine, prints token counts
  and a cost, and sends nothing.

Questions: open an issue at https://github.com/pierridotite/web-agent-testers/issues
