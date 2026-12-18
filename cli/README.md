# web-agent-testers (command line)

The command line of [web-agent-testers](https://github.com/pierridotite/web-agent-testers): AI testers with personas use your website on desktop and phone browsers, report what goes wrong, and turn every path into a Playwright test that replays with no model.

This package is what the web-agent-testers Claude Code plugin runs. The plugin calls it with an exact version, such as `npx --yes web-agent-testers@0.2.1 personas`. You can also run it yourself:

```
npx --yes web-agent-testers@0.2.1 help
```

What it installs and where: `web-agent-testers setup` downloads Playwright into `~/.web-agent-testers` and its browsers into Playwright's own folder, only when you run it. The package itself has no dependencies.

Docs, personas, security and privacy: https://github.com/pierridotite/web-agent-testers

MIT license.
