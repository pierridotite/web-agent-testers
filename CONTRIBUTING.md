# Contributing

Issues and pull requests are welcome.

```
npm install
npx playwright install chromium
npm run check        # type check, unit tests, recorder test, traces match their tests
npm run replay       # replays examples/tests against the demo shop, no model
```

- The compiler is pure: the same trace gives the same bytes. Change `examples/traces/` and
  run `node plugins/web-agent-testers/scripts/wat.ts compile examples/traces/*.trace.json`.
- Keep the plugin free of dependencies other than Playwright.
- Personas live in `plugins/web-agent-testers/personas.json`. A new one needs a reason a
  real person would use the site differently (device, language, setting, habit).
