# Test report: VitePress docs (local copy)

http://127.0.0.1:8104/ · 2026-12-10 · ines (desktop Firefox, es-ES), tom (iPhone SE, en-GB), lena (iPhone 15 Pro Max, de-DE, reduced motion)

Nothing blocked anyone. All three reached their goals.

## Problems, most serious first

### 1. The Spanish pages contain Portuguese words
- **What happens:** `/es/guide/getting-started` shows "Estrutura de Archivos" in the sidebar and "acessar" in "Terminal para acessar VitePress…". Both are Portuguese spellings; in Spanish they are "Estructura" and "acceder".
- **Where:** http://127.0.0.1:8104/es/guide/getting-started
- **Devices:** desktop Firefox (ines)
- **Screenshot:** `runs/ines/004.png`
- **Confidence:** sure

### 2. The language menu does not say that German is missing
- **What happens:** the menu lists English, 简体中文, Português, Русский, Español, 한국어, فارسی and 日本語. There is no German and no note about it, so a German reader can't tell whether German is missing or hidden.
- **Where:** http://127.0.0.1:8104/ (language menu)
- **Devices:** iPhone 15 Pro Max (lena)
- **Screenshot:** `runs/lena/003.png`
- **Confidence:** sure. The site does not offer German, so this is a missing explanation rather than a breakage.

### 3. The Spanish wording is inconsistent
- **What happens:** the Spanish home page says "Qué es VitePress?" without the opening "¿". Its button says "Iniciar", but the page it opens is titled "Iniciando". Another heading uses a full-width "？" ("¿Qué es VitePress？").
- **Where:** http://127.0.0.1:8104/es/ and /es/guide/getting-started
- **Devices:** desktop Firefox (ines)
- **Screenshot:** `runs/ines/` (screenshots 002–004)
- **Confidence:** sure

### 4. Some controls are too small to tap
- **What happens:**
  - the "English" language button is 93×21 px (seen by tom and lena)
  - the language links in its menu are only about 16 px tall (lena)
  - the light/dark theme switch is 40×22 px (ines and lena)
- **Where:** the top bar and mobile menu, on every page
- **Devices:** iPhone SE, iPhone 15 Pro Max, desktop Firefox
- **Screenshot:** `runs/lena/`, `runs/tom/`
- **Confidence:** sure about the measured sizes. How much this hurts is a judgement: 44 px is the usual minimum for touch.

### 5. Two buttons are both named "Menu"
- **What happens:** on doc pages, the top navigation button and the sidebar button are both labelled "Menu". This is confusing for screen readers and for a quick tap.
- **Where:** http://127.0.0.1:8104/guide/routing (and other doc pages)
- **Devices:** iPhone SE (tom)
- **Screenshot:** `runs/tom/`
- **Confidence:** likely

## What works well
- **Spanish (ines):** the language menu switches to Spanish cleanly. `/es/` has Spanish navigation all the way to Getting Started and Deploy. Nothing looked broken in Firefox.
- **Small phone (tom):** Menu → Guide → Routing works, and "On this page" jumps to "Route Rewrites" with the heading fully visible, not hidden under the top bar.
- **Reduced motion (lena):** Getting Started (6180 px) reads to the end with nothing moving on its own and no errors. It ends with the Previous and Next links.

## Tests (`web-agent-testers/tests/`)
| File | Path it guards | Known bugs |
|---|---|---|
| `ines-create-site-es.spec.ts` | Language menu → Español → "Iniciar" → `/es/guide/getting-started`. Checks the `/es/` address and the title "Iniciando \| VitePress". | none |
| `ines-deploy-es.spec.ts` | `/es/guide/getting-started` → "Despliegue" → `/es/guide/deploy` | none. **Weak:** it opens the Spanish page by address, not through the menu, and checks only the final address. Its "GitHub Pages is visible" check failed during the run and was not kept. |
| `tom-routing-section.spec.ts` | Menu → Routing → "On this page" → `#route-rewrites` | none. It checks only the address. Its "Route Rewrites is visible" check failed during the run and was not kept. |
| `lena-language-menu.spec.ts` | Opens the language menu and looks for "Deutsch" | "no German and no explanation". The bug shows as fixed only when a "Deutsch" entry appears; a note about German alone won't clear it. |
| `lena-read-getting-started.spec.ts` | Reads `/guide/getting-started` to the end, checks the title and that "Deployment Guide" is visible | none |

The test names repeat each persona's general goal (for example "tom: Find out what the site offers…") rather than the path they guard. The file names are the reliable label.

The tests were not replayed in this run because `@playwright/test` is not installed here.

## Notes on this run
- Only tom wrote `runs/<persona>/report.md`. ines and lena wrongly believed they were not allowed to, so their part of this report comes from the summaries they returned.
