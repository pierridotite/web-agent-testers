# FAQ

## Do I need an API key?

No. The testers are Claude Code agents, in your own Claude Code, on your machine: no runner,
no API key, no server. Their turns count on your Claude plan. Replaying the tests calls no
model.

## Where does my data go?

What the testers read, screenshots and page text, goes to Anthropic under your own Claude
login, like anything else you do in Claude Code. The browsers run on your machine, and
screenshots, run logs, traces, tests and reports are written to `web-agent-testers/` in your
project. The plugin has no server, no analytics and no account. A value typed with
`--secret NAME` is read from your environment: traces, tests and run logs keep the name only.
More in [PRIVACY.md](../PRIVACY.md).

## Which browsers?

Playwright's Chromium, WebKit and Firefox, headless, on your machine. `wat setup` downloads
them once into Playwright's own folder, `~/.cache/ms-playwright` on Linux
([other systems](browsers.md#setting-up)). Desktop Chrome and Android personas run on
Chromium, iPhone and Desktop Safari personas on WebKit, Safari's engine, not Safari itself,
and ines on Playwright's build of Firefox. A persona's `browser` field picks another engine;
Firefox runs desktop devices only. A phone is emulated: its screen size, pixel density, touch
and user agent, not a real device. [Browsers](browsers.md) says what differs between engines
and what a phone persona does not reproduce.

## What if a browser does not start?

`wat setup --check` starts each engine and says what to do for one that does not: the command
that downloads it, or on Linux the system libraries it lacks and the `sudo` command that
installs them. You run that command yourself: the plugin does not. Until the engine starts,
the plugin tests with the personas of the other engines. See
[`wat setup`](commands.md#wat-setup), and [setting up](browsers.md#setting-up) for Linux, WSL,
macOS and Windows.

## Will two runs give the same paths?

No. Each tester explores, so two runs take different paths and may find different problems.
A saved path does not change: its test replays the same steps and checks every time, with no
model.

## Which model do the testers use?

The `web-tester` agent runs on Sonnet, as set in its file,
[web-tester.md](../plugins/web-agent-testers/agents/web-tester.md). The `test-site` skill,
which starts the testers and merges their reports, runs on your session's model.

## Can a tester sign in?

Yes, with a test account. List its fields in `web-agent-testers/accounts.json`, each with the
name of the environment variable that holds it, and set the variables before you start Claude
Code. The tester types a field with `wat fill N --account shopper.password`, or any secret with
`wat fill N --secret NAME`. The trace and the test keep the name, and the test reads the value
again at replay. A one-time code can come from a command that prints it. `wat save-signin`
keeps a sign-in, and `wat start --signed-in` starts from it
([accounts](commands.md#wat-accounts), [sign-in](commands.md#wat-save-signin)). Use accounts
that reach no real data and no money: [Security](security.md). Sign-in through another site is
not supported yet.

## What does a run cost?

`wat cost` reads the transcript Claude Code wrote and prints the tokens and estimated cost of
the skill and of each tester ([wat cost](commands.md#wat-cost)). The run on the VitePress docs,
three testers, cost about 0.48 USD at list prices ([the run](runs/vitepress.md)).

## Will testers pay, or use my data?

They are told not to. They use made-up data, such as `nadia@example.com`, and stop before any
step that would charge money or send a message to a real person, and say so in their report.
Test sites you own or may test, on a local or staging address when the site takes real orders.

## Do the tests need the plugin?

No. They are plain Playwright tests: `@playwright/test` and the browsers are enough. See
[CI](ci.md).

## What happens when the site changes?

A test fails at the first step or check that no longer works, and Playwright's report names
that step. Record the path again, or change the trace and run `wat compile`. Do not edit the
test by hand: `wat compile --check` reports it as stale.

## What does it not do yet?

- No sign-in through another site.
- An iframe from another origin, such as a payment form on its provider's domain, is noted on
  the screen, not entered: the tester sees it on the screenshot only.
- An upload goes through a file field or its label, and a drag drops on the middle of an
  element.
