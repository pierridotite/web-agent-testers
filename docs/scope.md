# Scope and support

## What it does not do

- **Replace your E2E suite.** Checkout, payment, sign-in and data integrity need tests you write and maintain. The testers explore; a compiled Playwright test only checks the path a tester took.
- **Gate a release from the agent run.** Agent runs are not deterministic and a finding can be wrong. Keep them out of your required checks. A compiled test that passed is deterministic and can run in CI with no model.
- **Guarantee coverage**, or test performance, load or the security of your site.
- **Sign in through another site** (OAuth or SSO on a third-party domain): `wat` refuses to type a secret there.
- **Run without maintenance.** Briefs, test accounts and compiled tests follow your site.

## Supported versions

| Part | Version | Status |
|---|---|---|
| Node.js | 22.18 or newer | tested in CI on 22 |
| Playwright | 1.63.0, pinned | tested |
| Browsers | Playwright's Chromium, WebKit and Firefox | tested in CI; phone personas on Chromium and WebKit only (Firefox has no phone emulation) |
| Claude Code | a current release, with plugins | the plugin runs in your own Claude Code; not pinned |
| GitHub Action | `ubuntu-24.04` runners | tested on every push |

Measured cost and replay stability: [README, Cost and reliability](../README.md#cost-and-reliability). Security: [SECURITY.md](../SECURITY.md) and [docs/security.md](security.md).

## Exit cost

The plugin adds nothing to your site. Uninstall it from Claude Code; the compiled tests are plain Playwright tests and keep running without it, and traces are JSON files you can delete.
