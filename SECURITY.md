# Security policy

## Supported versions

Security fixes go to the latest release only (0.2.x today). Older versions get none.

## Reporting a vulnerability

Please do not open a public issue for a vulnerability. Report it privately on GitHub: the repository's **Security** tab, then **Report a vulnerability**. Say what an attacker can do, what they need first (a page of the site under test, a crafted trace, a pull request to a repository that uses the action...), and how to reproduce it. A page of the [demo shop](demo-site/) is the easiest to check.

You get an answer within 7 days, and a fix or a written reason within 30 days for anything that leaks a secret or a test account, or makes a tester act outside its commands. Credit goes in the CHANGELOG unless you prefer not to be named.

## What counts

[docs/security.md](docs/security.md) says what a tester may type, where secrets and sign-ins are kept, and what `wat` hides. A vulnerability is a way around it, for example:

- a page of the site under test makes a tester type a secret, open another site, or run something other than `wat` commands;
- a secret or a test account's value reaches a trace, a compiled test, a report or a public CI log;
- a trace or a report makes `wat compile`, the action or the report page read or write outside its folder.

Out of scope: what the model writes in a finding (findings can be wrong), and bugs in the site under test.
