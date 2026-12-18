# Web Agent Testers

AI testers with personas use your website on desktop and phone browsers, the way real people would. Each tester is one persona (a profile, a goal, a device, a language) with its own browser. They report what gets in their way, and every path they take becomes a Playwright test that replays with no model.

Use it in Claude Code: ask to test a site, or run the `test-site` skill with an address, for example a local one such as `http://localhost:3000`. Only test a site you own or are allowed to test.

## What it runs, fetches and sends

- This plugin holds only instructions (one skill, one agent) and no code. The testers run the command line from npm at an exact version: `npx --yes web-agent-testers@0.2.1 <command>`. Its source is the `cli` folder of https://github.com/pierridotite/web-agent-testers, published from GitHub Actions with npm provenance. It has no dependencies.
- `web-agent-testers setup` downloads Playwright 1.63.0 into `~/.web-agent-testers` and its browsers into Playwright's own folder, only after you agree.
- There is no server, no analytics and no account. The browsers run on your machine, and screenshots, traces, tests and reports are written to the `web-agent-testers` folder of your project. What the testers read (screenshots, page text) goes to Anthropic under your own Claude login, like anything else you do in Claude Code. Secrets are read from environment variables you set: what the command prints shows their name, never their value.

Docs: https://github.com/pierridotite/web-agent-testers. Security: https://github.com/pierridotite/web-agent-testers/blob/main/docs/security.md. Privacy: https://github.com/pierridotite/web-agent-testers/blob/main/PRIVACY.md

MIT license.
