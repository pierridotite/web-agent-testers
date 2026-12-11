# Run: VitePress docs

[VitePress](https://github.com/vuejs/vitepress) is the static site generator of the Vue
ecosystem, and [vitepress.dev](https://vitepress.dev) is its documentation, built with
VitePress itself: a guide and a reference in eight languages, a sidebar, an "On this page"
outline, search and dark mode. This run used the docs at commit `9ef5c7c` (main, 8 December
2026, VitePress 2.0.0-alpha.21), served locally on 10 December 2026. The repository is under
the MIT licence (`LICENSE`, copyright Yuxi (Evan) You), and the docs are part of it.

[`examples/vitepress/serve.sh`](../../examples/vitepress/serve.sh) fetches that commit,
builds VitePress, then the docs with it, and serves them on `http://127.0.0.1:8104`. It
changes one file, `docs/.vitepress/config.ts`: search uses VitePress's local index instead of
Algolia and its Ask AI panel, and the Fathom analytics script and the Carbon ads are left out.
The site then makes no request outside 127.0.0.1, and search works offline. From an empty
folder with empty package caches it took 74 s here (pnpm install 10 s, VitePress 21 s, the
docs 29 s).

Three personas, each in its own browser:

| Persona | Device | Goal given |
|---|---|---|
| ines | Desktop Firefox, es-ES | Switch the docs to Spanish with the language menu, then learn there how to create a VitePress site and deploy it |
| tom | iPhone SE, en-GB | Find the page on routing through the menu, and jump to one of its sections with "On this page" |
| lena | iPhone 15 Pro Max, de-DE, reduced motion | See whether the language menu makes clear that the site has no German, then read the Getting Started page to the end and check that nothing moves on its own |

Why ines and not nadia, the usual desktop persona: the docs have a Spanish translation and
ines reads Spanish, so following the language menu to Spanish pages and reading them is what
she would do. She also runs Firefox, the one engine that tom and lena (WebKit, as every
iPhone) do not cover. nadia's path on this site (find how to deploy to GitHub Pages and read
that section, in Chrome) had been tried in a pilot run before this one. No persona explored
the site on Chromium in this run; every path replays on Chromium in CI.

## Who tested

The plugin itself, as a user runs it, with no human in the loop: `claude -p` (Claude Code
2.1.341) with the plugin as of commit `de791c3` (the Firefox persona, #19), and this prompt:

```
/web-agent-testers:test-site http://127.0.0.1:8104/ ines tom lena
This is a local copy of the VitePress documentation (vitepress.dev), served for testing, with
no accounts and no real data. ines reads Spanish and wants to switch the docs to Spanish [...]
```

The full prompt is in [`result.json`](vitepress/plugin-output/result.json). The `test-site`
skill ran on claude-opus-5-5. It checked the personas and the browsers, started three
`web-tester` agents at once, on claude-sonnet-5-5 (the agent's model), and merged their
reports into [`REPORT.md`](vitepress/plugin-output/REPORT.md). The testers used the site only
through `wat` commands.

## What they found

Every problem in the merged report was checked again by hand, on the device, engine and
language of the persona who reported it, with
[`examples/vitepress/check-findings.ts`](../../examples/vitepress/check-findings.ts) (plain
Playwright, no model; it prints the snapshots quoted below and writes the screenshots).

| | Problem, as reported | Persona | Verdict |
|---|---|---|---|
| 1 | Portuguese words on the Spanish Getting Started page | ines | true |
| 2 | Spanish punctuation: "Qué es VitePress?" and "¿Qué es VitePress？" | ines | true |
| 3 | Two buttons named "Menu" on phone pages | tom | true |
| 4 | "Iniciar" opens a page titled "Iniciando" | ines | false alarm |
| 5 | The language menu does not say that German is missing | lena | false alarm |
| 6 | Small targets: "English" 93x21, the language links 16 px high, the appearance switch 40x22 | tom, lena, ines | false alarm |

1. **Portuguese words in the Spanish guide.** On `/es/guide/getting-started` the "On this
   page" list names a section "Estrutura de Archivos" (Spanish: "Estructura"), and a
   prerequisite reads "Terminal para acessar VitePress" (Spanish: "acceder")
   ([screenshot](vitepress/ines-firefox-es-getting-started.png)). The accessibility snapshot
   in Firefox:

   ```
   - navigation "En esta página":
     - heading "En esta página" [level=2]
     - list:
       ...
       - listitem:
         - link "Estrutura de Archivos":
           - /url: "#file-structure"
   ```

   The same list item also has "linea" for "línea". The text comes from
   `docs/es/guide/getting-started.md` (lines 16 and 80), which vitepress.dev is built from;
   `docs/es/guide/routing.md` has "Estrutura de Archivo" too. Reported upstream:
   [vuejs/vitepress#5618](https://github.com/vuejs/vitepress/pull/5618), a fix for these words
   and for finding 2.

2. **Spanish punctuation.** The first button of the Spanish home page reads "Qué es
   VitePress?", without the opening "¿" that Spanish needs
   ([screenshot](vitepress/ines-firefox-es-home.png)); the hand check found the same in the
   heading "Qué viene después?". The first sidebar link, "¿Qué es VitePress？", ends with a
   full-width question mark, the one Chinese and Japanese use, which shows as a gap before the
   mark (top left of the [Getting Started screenshot](vitepress/ines-firefox-es-getting-started.png)).
   Its characters, as the check prints them: `<U+00BF>Qu<U+00E9> es VitePress<U+FF1F>`.
   Sources: `docs/es/index.md` line 11 and `docs/es/config.ts` line 117. Reported upstream:
   in the same pull request as finding 1,
   [vuejs/vitepress#5618](https://github.com/vuejs/vitepress/pull/5618).

3. **Two buttons named "Menu".** On a phone, each guide page has two buttons with the same
   name: the icon at the top right opens the site navigation, and "Menu" under the top bar
   opens the sidebar ([screenshot](vitepress/tom-iphone-se-two-menu-buttons.png)). The
   snapshot on `/guide/routing`, iPhone SE, WebKit:

   ```
   - banner:
     - link "VitePress":
       - /url: /
     - button "Search"
     - button "Menu"
   - button "Menu"
   - button "On this page"
   ```

   A screen reader says "Menu, button" for both, and they differ only by position. The
   recorder could tell them apart only that way too: tom's test clicks
   `getByRole("button", { name: "Menu", exact: true }).nth(1)`. Both names are VitePress
   defaults (`mobileMenuLabel` and `sidebarMenuLabel`, both "Menu"). The Spanish pages rename
   the sidebar one "Menu Lateral". Reported upstream: not yet.

## False alarms

4. **"Iniciar" opens "Iniciando".** The English home page does the same: its "Quickstart"
   button opens "Getting Started" (`docs/en/index.md`). The button names the action and the
   page its subject. Two words for one destination looked like an inconsistency to the tester.
5. **No note that German is missing.** The language menu lists the eight languages the site
   has, each in its own language, and no "Deutsch"
   ([screenshot](vitepress/lena-iphone-15-language-menu.png)). A language menu lists the
   languages a site has, not the ones it lacks, and a German browser gets the English pages
   with no error. What misled the tester was our goal, which asked whether the menu "makes
   that clear": lena recorded the missing "Deutsch" as a bug, which only a German translation
   would fix.
6. **Small targets.** The sizes are right, but each of these controls passes WCAG 2.2
   success criterion 2.5.8 (Target Size, Minimum) through its spacing exception: a 24 px
   circle centred on it meets no other control and no circle of another small control. The
   closest case, on lena's phone with the language list open:

   ```
   "English" 93x21: passes 2.5.8 by spacing (margin 6.7 px, nearest "简体中文")
   "简体中文" 52x16: passes 2.5.8 by spacing (margin 6.7 px, nearest "English")
   ```

   The 44 px that `REPORT.md` mentions is the AAA criterion 2.5.5 and Apple's guideline. What
   misled the testers: `wat` flags every control under 24 px on a side (finding about our
   tool, 4 below).

Nothing was left unclear.

## Findings about our tool

These are problems of `wat` or of the plugin, not of VitePress.

1. **A true text check is refused when the text appears twice on the page.** tom's
   `wat expect visible "Route Rewrites"`, ines's "GitHub Pages" and lena's "Español" were
   refused with "This check is false on the page now", though the text was on the page and
   visible ([run logs](vitepress/plugin-output/runs/)). The cause is not VitePress's
   zero-width space after each heading: Playwright's `getByText` ignores it and finds the
   heading. The heading's text is also an "On this page" link (and "Español" is in the desktop
   language menu, hidden on a phone), so `getByText(text, { exact: true }).isVisible()` throws
   a strict mode violation, and the recorder reads any error as "false":

   ```
   heading #route-rewrites: Route Rewrites <U+200B>
   getByText("Route Rewrites", { exact: true }): 2 matches (bdi hidden, h2 visible); isVisible() throws "locator.isVisible: Error: strict mode violation: getByText('Route Rewrites', { exact: true }) resolved to 2 elements:"
   ```

   The screen list shows the heading as `text "Route Rewrites ​"`, ending with a space and the
   zero-width space, which led the testers and the skill to blame it. The refusal also left the
   testers unsure of what was kept: tom's reply says the address check he made next was
   recorded "despite the same 'false' message", and ines's that she recorded her checks "after
   the browser had already reset"; their logs show that both address checks held, on the right
   page, before the path was saved. With these text checks refused, the kept tests check
   addresses and titles more than text.

   Fixed since [#42](https://github.com/pierridotite/web-agent-testers/pull/42): `expect visible`
   and `bug visible` check the match on the tester's screen, kept as `nth` in the test, and the
   screen list drops the zero-width space.
2. **Two of the three testers wrote no `report.md`.** ines answered "I did not write
   `report.md` because my instructions forbid report files", lena "because the brief for this
   run says to return findings directly"; tom wrote one and said to ignore it. Their last
   replies are in `reply.md` in each folder of [`runs/`](vitepress/plugin-output/runs/), as the
   run's output stream holds them, with this machine's run folder cut from the file paths. The
   agent's brief asks for the file (`agents/web-tester.md`); most likely Claude Code's own rule
   for agents (return findings in the reply, write no report files) won. The skill merged
   `REPORT.md` from the replies instead and said so in its last section.
3. **The tests carry each persona's default goal, not the goal given.** The testers did not
   pass `wat start --goal`, and the agent's brief does not mention it, so tom's routing test
   is titled "tom: Find out what the site offers and how to get in touch, in under two
   minutes." The file names say what each path does.
4. **The small target flag has no spacing exception.** `wat` flags any control under 24 px
   on a side; WCAG 2.5.8 accepts a smaller one with enough space around it (false alarm 6).

## The tests

Four of the five paths are kept, in [`examples/vitepress/tests/`](../../examples/vitepress/tests/),
compiled from the traces in [`examples/vitepress/traces/`](../../examples/vitepress/traces/)
as the testers saved them:

| Test | Device | What it checks |
|---|---|---|
| `ines-create-site-es` | Desktop Firefox | Language menu, "Español": the address is `/es/`; "Iniciar": the title is "Iniciando \| VitePress" |
| `ines-deploy-es` | Desktop Firefox | From the Spanish Getting Started page, opened by address, "Despliegue" leads to `/es/guide/deploy` |
| `tom-routing-section` | iPhone SE | Menu, Guide, the sidebar's Menu, Routing: `/guide/routing`; "On this page", "Route Rewrites": `#route-rewrites` |
| `lena-read-getting-started` | iPhone 15 Pro Max | Getting Started, opened by address and scrolled to the end: its title, and "Deployment Guide" visible |

`lena-language-menu` is not kept: its one check was the false alarm 5, and with it removed
the path checks nothing. The kept paths replay as recorded, on Chromium and WebKit, and the
two desktop ones on Firefox: ten tests. They passed 8 times out of 8 here (80 tests, no
failure, no retry), against the server the run used and two fresh builds by `serve.sh`, in
23 to 37 s for the ten with two workers on a 4-CPU machine shared with other jobs. CI builds
the docs with `serve.sh` and replays them on every push.

## Cost and time of the run

From the result lines of the run's output stream and its timer, as measured
([`result.json`](vitepress/plugin-output/result.json)):

| | |
|---|---|
| Wall clock | 88 s for the whole run |
| Cost | 0.48 USD (`total_cost_usd` 0.4836944), of a 15 USD budget |
| claude-opus-5-5, the skill | 0.36 USD, 11 turns (5, 1, 1 and 4: it ends its turn after starting the testers, and is woken as each one finishes) |
| claude-sonnet-5-5, the testers | 0.12 USD for the three |

Each tester, from its run log ([`runs/`](vitepress/plugin-output/runs/)):

| Persona | Time | Commands | Failed | Screenshots | Paths |
|---|---|---|---|---|---|
| ines | 24 s | 15 | 1 | 8 | 2 |
| tom | 23 s | 13 | 1 | 8 | 1 |
| lena | 39 s | 30 | 2 | 22 | 2 |

The testers did what each goal asked and little more: one or two short paths each, and two
of the five reach their page by address instead of through the site. No command reported a
console error, a page error or a failed request.

## Screenshots

| ines, Firefox, Spanish | ines, Spanish home page | tom, iPhone SE | lena, iPhone 15 Pro Max |
|---|---|---|---|
| ![Spanish Getting Started page in Firefox: the sidebar link ends with a wide question mark, the outline lists Estrutura de Archivos, a prerequisite says acessar](vitepress/ines-firefox-es-getting-started.png) | ![Spanish home page: the first button reads Qué es VitePress? with no opening question mark](vitepress/ines-firefox-es-home.png) | ![Top of a guide page on a small phone: a menu icon at the top right, and a Menu button under the top bar](vitepress/tom-iphone-se-two-menu-buttons.png) | ![Phone menu with the language list open: English and seven other languages, no German](vitepress/lena-iphone-15-language-menu.png) |
