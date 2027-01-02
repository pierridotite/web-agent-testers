# Real runs

Each page in this folder documents a run of `web-agent-testers` on an open-source web app, built and served locally at a pinned commit. The paths kept from each run are plain Playwright tests under [`examples/`](../../examples/) and replay in CI on every push with no model ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)).

## Runs

| App | Run | Commit | Personas | Tests | CI job | Upstream |
|---|---|---|---|---|---|---|
| TodoMVC (React) | [todomvc-react.md](todomvc-react.md) | `07f3c4b` | nadia, amelie, arjun | 4 | `todomvc` | none |
| VitePress docs | [vitepress.md](vitepress.md) | `9ef5c7c` | ines, tom, lena | 4 | `vitepress` | [vuejs/vitepress#5618](https://github.com/vuejs/vitepress/pull/5618) |
| Excalidraw | [excalidraw.md](excalidraw.md) | `9743fa5` | nadia, amelie, arjun | 6 | `excalidraw` | [excalidraw/excalidraw#13112](https://github.com/excalidraw/excalidraw/pull/13112), [#11297](https://github.com/excalidraw/excalidraw/issues/11297) |
| reveal.js | [reveal.md](reveal.md) | `e240e17` | nadia, amelie, arjun | 10 | `reveal` | [hakimel/reveal.js#3985](https://github.com/hakimel/reveal.js/issues/3985), [#3986](https://github.com/hakimel/reveal.js/pull/3986) |
| draw.io | [drawio.md](drawio.md) | `c469b6c` | nadia, amelie, arjun | 10 (7 all engines, 3 Chromium) | `drawio` | none |
| three.js editor | [three-editor.md](three-editor.md) | `631b2cb` | nadia, amelie, arjun | 9 | `three-editor` | none |

## Findings

Summary of the findings reported in each run, using the verdicts recorded in the run pages above:

| Run | True | False alarm | Unclear / not checked | Total |
|---|---|---|---|---|
| [TodoMVC (React)](todomvc-react.md) | 4 | 1 | 0 | 5 |
| [VitePress docs](vitepress.md) | 3 | 3 | 0 | 6 |
| [Excalidraw](excalidraw.md) | 3 | 1 | 2 | 6 |
| [reveal.js](reveal.md) | 1 | 2 | 2 | 5 |
| [draw.io](drawio.md) | 2 | 0 | 4 | 6 |
| [three.js editor](three-editor.md) | 2 | 1 | 3 | 6 |
| **Total** | **15** | **8** | **11** | **34** |

- **True**: confirmed again by hand or measured directly (accessibility snapshot, Playwright check, or screenshot in the run doc).
- **False alarm**: includes behaviour confirmed to be by design (such as TodoMVC being English-only and light, or reveal.js hiding arrows below 435 px) and failures caused by the offline test network (Excalidraw CDN fonts).
- **Unclear / not checked**: findings reported by the testers that have not yet been verified again by hand, are demo-only, or may be by design.

Replay stability across CI runs is tracked in the [reliability ledger](../reliability.md).
