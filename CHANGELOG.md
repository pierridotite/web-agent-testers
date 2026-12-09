# Changelog

## Unreleased

- `npm run check` checks that every relative link, image and anchor in the markdown files leads somewhere, in CI too.
- The example paths (demo shop and TodoMVC) replay on WebKit as well as Chromium, in CI too.
- A test records a path as an iPhone persona on WebKit and replays its compiled test on WebKit with no edit.

First version.

- Claude Code plugin: the `test-site` skill starts one `web-tester` agent per persona, in parallel, and merges their reports.
- Six personas: two on desktop (Chrome, Safari), four on phones (iPhone SE, iPhone 15 Pro Max, Pixel 7, Galaxy S24), with language, dark mode, reduced motion and high contrast.
- `wat`: one headless Playwright browser per persona. Every click, fill or selection goes through a locator checked to find exactly the element the tester chose.
- Each path is saved as an Explore-Compile-Replay trace and compiled to a plain Playwright test. A check recorded as a bug is reported as a known bug until it is fixed.
- Demo shop with two seeded bugs, two example paths, and CI that replays them with no model.
