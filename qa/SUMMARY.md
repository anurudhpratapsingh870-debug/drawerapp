# Calque Studio — Live QA & UX Summary (STEP A Complete)

**Date:** 2026-12-19  
**Scope:** 10 studios + 12 marketing/product routes + 3 public viewer routes (`/deck-live/:id`, `/room/:id`, `/embed/:id`)  
**Audits Executed:**
- **46 real `axe-core` scans** (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `best-practice` across 23 routes × Light & Dark — raw JSON in `qa/_reports/axe/`)
- **14 real `Lighthouse` reports** (`13` desktop routes + `1` mobile `/` — raw JSON in `qa/_reports/lighthouse/`)
- **139 inspected/captured PNG screenshots** (`7–30` states per studio; honest breakdown in `/qa/progress.md`)
- **`schema` `Split`-mode capture fixed & reproduced** (`schema_split_race_desktop.png`, `schema_split_default_desktop.png`, `schema_split_dark_desktop.png`, `schema_split_default_tablet.png`)
- **Zero app source code modifications** (`axe-core`, `@axe-core/playwright`, and `lighthouse` installed isolated in `/tmp/qa-tools`).

---

## Executive Severity Rollup (**69 Bugs Total**)

| Severity | Count | Key Highlights |
| --- | :---: | --- |
| **Blocker / Critical** | **3** | `BUG-HUD-001` (blank desktop canvas), `BUG-SCH-001` (`768px` tablet clip), **`BUG-SYS-001`** (`axe-core` **critical** `aria-allowed-attr`: `29` tab nodes across 6 studios) |
| **Major** | **25** | `workspace` (5), `landing` (4), `schema` (3), `frame` (3), `trace` (2), `deck` (2), `flow` (1), `huddle` (1), Shared `BUG-SYS-*` (4) |
| **Minor** | **32** | Spread across all 10 studios + `BUG-SYS-004` (`landmark-one-main`/`region`) |
| **Polish** | **9** | Typography, copy grammar, branding, 404 theme parity, owner truncation |
| **Total** | **69** | **+19 new bugs uncovered in STEP A** |

> **Important Note on `trace` Small Targets:** In the initial pass, `trace` reported `0/14` small targets because the measurement ran while the loading skeleton was still up. After waiting for full hydration in STEP A, settled `trace` has **`30/50` small targets `< 44px` on desktop (`31/50` tablet)**.

> **Important Note on Git:** The workspace currently has **no `.git` directory**. Before starting STEP B Wave 1, we need to run `git init` and commit the baseline so every wave gets its own clean branch and small commits.

---

## Shared Root-Cause Bugs (`BUG-SYS-*`) — Highest Leverage Fixes

| ID | Severity | `axe-core` / Lighthouse Evidence | Shared Root Cause & Scope |
| --- | --- | --- | --- |
| **`BUG-SYS-001`** | **Critical** — **Fixed** (`2c601bb`, `8c1867c`) | Before: `aria-allowed-attr` (`29` nodes) + Lighthouse a11y (`flow 82`, `schema 85`, `atlas 86`, `deck 86`, `plan 87`). After: **`0` critical nodes across all 6 studios**; Lighthouse A11y **`schema 85 → 91`**, **`flow 82 → 88`**. | Removed `aria-pressed` from `role="tab"` in shared `StudioSegmentedControl.tsx` (+ regression test `wave1Regressions.test.ts`). |
| **`BUG-SYS-002`** | **Major** (axe: serious) — **Fixed** (`8a99491`, `c8ff757`) | Before: `aria-prohibited-attr` (`16` nodes across all studios L/D). After (`qa/_waves/wave3/axe-after.json`): **`0` violations across all 40 runs**. | Added explicit `role="status"` to shared `StudioSyncIndicator.tsx` chip (+ regression test `wave3Regressions.test.ts`). |
| **`BUG-SYS-003`** | **Major** (axe: serious) — **Fixed** (`8a99491`, `7d96933`, `c8ff757`) | Before: `label-content-name-mismatch` (`70` nodes across landing, `/roadmap`, `/pricing`, `workspace`, `schema`, `huddle` L/D). After (`qa/_waves/wave3/axe-after.json`): **`0` violations across all 40 runs**. | Aligned visible button text with `aria-label` across marketing CTAs, Roadmap votes, Workspace Inbox, and Studio headers. |
| **`BUG-SYS-004`** | **Minor** (axe: moderate) — **Fixed** (Wave 4, no `.git`) | Before: `landmark-one-main` (`10`) & `region` (`172`). After (`qa/_waves/wave4/after/axe-summary.json`): **`0` violations across all 16 routes × Light & Dark = 32 scans (`axeSummary: {}`)**; Lighthouse A11y reached **`100`** on `home`, `home-mobile`, `workspace`, `schema`, `plan`, `huddle`, `frame`, `atlas`, `deck` (`flow: 96`). | Added `<main>` landmark wrappers across marketing pages (`MarketingViews.tsx`), workspace, studios, and public routes (`DeckPublicRoutes.tsx`). |
| **`BUG-SYS-005`** | **Major** (axe: serious) — **Fixed** (`fc4845b`, `8a99491`, `7d96933`, `c8ff757`) | Before: `color-contrast` (`82` nodes across `atlas`, `/sketch` dark, `/` light, `schema` dark, `/pricing` dark, `deck`, `flow`, `trace`). After (`qa/_waves/wave3/axe-after.json`): **`0` `color-contrast` violations across all 40 Light/Dark scans**. | Raised semantic contrast tokens in `src/index.css` & `schema-eraser.css`, fixed Atlas palette (`atlasEngine.ts`), removed translucent `velum-ambient-sheen` on HeroInteractiveCanvas, and raised dark kicker/muted contrast. |
| **`BUG-SYS-006`** | **Major** (Perf) — **Fixed** (`c7e208b`, `bc80500`, `e6d87eb`) | Prod `vite preview` before → after: `/` desktop `91→100` (`TBT 240→10ms`), `/` mobile `73→77` (`TBT 1,770→310ms`), `workspace` `88→97` (`LCP 1.9→1.2s`), `schema` `87→91` (`guestCalls 15→1`), `trace` `87→89` (`LCP 2.0→1.6s`), `huddle` `82→89`, `flow` `90→86` (`FCP 0.8→0.4s`, `UnusedJS 687→476KiB`). | Removed monolithic `studio-engines` chunk (`162 KiB` gzip → per-studio lazy chunks), added `15s` guest-auth retry cooldown (`clientAuth.ts`), capped WS exponential backoff (`collabClient.ts`), and preloaded active shell in `App.tsx`. *(Honest note: `before` preview ran a non-`NODE_ENV=production` `vendor-react` build at `126 KiB` gzip vs `66 KiB` in `after` `NODE_ENV=production`, contributing part of the byte/TBT drop alongside the chunk split & retry fixes.)* |

---

## Real Lighthouse Baseline Scorecard (Dev Server `http://localhost:3000`, `preset=desktop` except noted)

| Route | Perf | A11y | Best Pract. | SEO | FCP | LCP | TBT | CLS | Speed Index | Total Weight |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (desktop) | `63` | `96` | `100` | `92` | `0.4 s` | `0.4 s` | `930 ms` | `0.008` | `4.2 s` | `16,633 KiB` |
| `/` (**mobile**) | `60` | `96` | `100` | `92` | `1.4 s` | `1.4 s` | **`5,500 ms`** | `0` | `15.7 s` | `15,321 KiB` |
| `/workspace` | `37` | `98` | `100` | `91` | `0.4 s` | `21.9 s` | `1,280 ms` | `0` | `4.0 s` | `23,202 KiB` |
| `schema` (`/app/architect`) | `36` | **`85`** | `100` | `91` | `0.4 s` | `26.1 s` | `1,690 ms` | `0` | `3.7 s` | `29,887 KiB` |
| `trace` (`/app/sketch`) | `36` | `90` | `100` | `91` | `0.4 s` | `26.8 s` | `1,670 ms` | `0` | `4.4 s` | `29,033 KiB` |
| `huddle` (`/app/workshop`) | `36` | `94` | `100` | `91` | `0.4 s` | `26.1 s` | `1,590 ms` | `0` | `4.7 s` | `28,664 KiB` |
| `plan` (`/app/plan`) | `39` | **`87`** | `100` | `91` | `0.4 s` | `27.3 s` | `1,480 ms` | `0` | `2.7 s` | `29,344 KiB` |
| `frame` (`/app/frame`) | `39` | `90` | `100` | `91` | `0.4 s` | `27.1 s` | `1,580 ms` | `0.019` | `2.7 s` | `29,306 KiB` |
| `flow` (`/app/flow`) | `39` | **`82`** | `100` | `91` | `0.4 s` | `27.1 s` | `1,540 ms` | `0` | `2.7 s` | `29,288 KiB` |
| `atlas` (`/app/atlas`) | `39` | **`86`** | `100` | `91` | `0.4 s` | `27.1 s` | `1,500 ms` | `0` | `2.5 s` | `29,213 KiB` |
| `deck` (`/app/deck`) | `39` | **`86`** | `100` | `91` | `0.4 s` | `27.1 s` | `1,600 ms` | `0.001` | `2.7 s` | `29,067 KiB` |
| `/deck-live/demo-invalid-id` | `46` | `96` | `96` | `91` | `0.4 s` | `14.9 s` | `710 ms` | `0` | `1.8 s` | `15,671 KiB` |
| `/room/demo-invalid-id` | `41` | `96` | `96` | `91` | `0.4 s` | `15.3 s` | `720 ms` | `0` | `3.3 s` | `15,669 KiB` |
| `/embed/demo-invalid-id` | `47` | `96` | `96` | `91` | `0.4 s` | `14.4 s` | `690 ms` | `0` | `1.6 s` | `15,157 KiB` |

*Dev-mode note: `http://localhost:3000` serves unminified Vite ES modules (`15–29 MB`), inflating simulated LCP and TBT.*

### Wave 2 Production Lighthouse Comparison (`vite preview`, `qa/_waves/wave2/{before,after}/`)

| Route | Perf | A11y | FCP | LCP | TBT | Weight (KiB) | Unused JS (KiB) | Console Err (static) |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (desktop) | `91 → 100` | `96 → 96` | `0.5s → 0.4s` | `0.5s → 0.4s` | `240ms → 10ms` | `2,163 → 1,959` | `427 → 291` | `5 → 4` |
| `/` (mobile) | `73 → 77` | `96 → 96` | `1.4s → 3.5s` | `1.4s → 3.5s` | `1,770ms → 310ms` | `851 → 647` | `427 → 291` | `5 → 4` |
| `/workspace` | `88 → 97` | `98 → 98` | `0.4s → 0.5s` | `1.9s → 1.2s` | `160ms → 0ms` | `967 → 893` | `469 → 374` | `5 → 4` |
| `schema` (`/app/architect`) | `87 → 91` | `91 → 91` | `0.8s → 0.4s` | `1.5s → 1.7s` | `200ms → 140ms` | `1,189 → 1,102` | `627 → 503` | `32 → 6` (`guestCalls 15→1`) |
| `trace` (`/app/sketch`) | `87 → 89` | `90 → 90` | `0.4s → 0.4s` | `2.0s → 1.6s` | `150ms → 180ms` | `1,094 → 1,012` | `601 → 482` | `31 → 6` |
| `huddle` (`/app/workshop`) | `82 → 89` | `94 → 94` | `0.5s → 0.5s` | `1.5s → 1.6s` | `280ms → 180ms` | `1,084 → 1,005` | `598 → 479` | `29 → 6` |
| `flow` (`/app/flow`) | `90 → 86` | `92 → 92` | `0.8s → 0.4s` | `1.9s → 1.8s` | `80ms → 190ms` | `1,233 → 1,102` | `687 → 476` | `7 → 5` |

### Wave 3 Production Lighthouse & `axe-core` Comparison (`vite preview`, `qa/_waves/wave3/{before,after}/`)

| Route | Perf (W2 → W3) | A11y (Base → W2 → W3) | FCP | LCP | TBT | Wave 3 `axe-core` Non-Landmark Issues |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (desktop) | `100 → 100` | `96 → 96 → 100` | `0.4s` | `0.4s` | `10ms` | **`0`** (`color-contrast`, `label-content-name-mismatch` = `0`) |
| `/` (mobile) | `77 → 88` | `96 → 96 → 100` | `3.5s → 1.4s` | `3.5s → 1.4s` | `310ms → 460ms` | **`0`** |
| `/workspace` | `97 → 97` | `98 → 98 → 98` | `0.4s` | `1.2s` | `0ms` | **`0`** |
| `schema` (`/app/architect`) | `91 → 88` | `85 → 91 → 98` | `0.5s` | `1.7s` | `180ms` | **`0`** |
| `trace` (`/app/sketch`) | `89 → 88` | `90 → 90 → 98` | `0.7s` | `1.6s` | `190ms` | **`0`** |
| `huddle` (`/app/workshop`) | `89 → 88` | `94 → 94 → 98` | `0.5s` | `1.7s` | `180ms` | **`0`** |
| `flow` (`/app/flow`) | `86 → 86` | `82 → 92 → 96` | `0.7s` | `1.8s` | `170ms` | **`0`** |
| `atlas` (`/app/atlas`) | `89` | `86 → 100` | `0.7s` | `1.8s` | `130ms` | **`0`** |
| `frame` (`/app/frame`) | `86` | `100` (from `90`) | `0.5s` | `1.8s` | `180ms` | **`0`** (`scrollable-region-focusable: 0`) |
| `deck` (`/app/deck`) | `90` | `100` (from `86`) | `0.4s` | `1.8s` | `130ms` | **`0`** |

*Note: Across all 20 routes × Light & Dark (40 runs) in `qa/_waves/wave3/axe-after.json`: `color-contrast: 82 → 0`, `label-content-name-mismatch: 70 → 0`, `aria-prohibited-attr: 16 → 0`, `aria-allowed-role: 2 → 0`, `landmark-unique: 2 → 0`, `scrollable-region-focusable: 2 → 0`. Only Wave 4 structural notices (`landmark-one-main: 10`, `region: 172`, `heading-order: 4`) remained entering Wave 4.*

### Wave 4 Production Lighthouse & `axe-core` Comparison (`vite preview`, `qa/_waves/wave4/after/`)

| Route | Perf (W3 → W4) | A11y (W3 → W4) | FCP | LCP | TBT | Wave 4 `axe-core` Violations |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (desktop) | `100 → 100` | `100 → 100` | `0.5s` | `0.5s` | `10ms` | **`0`** |
| `/` (mobile) | `88 → 87` | `100 → 100` | `1.4s` | `1.4s` | `510ms` | **`0`** |
| `/workspace` | `97 → 97` | `98 → 100` | `0.4s` | `1.2s` | `0ms` | **`0`** |
| `schema` (`/app/architect`) | `88 → 90` | `98 → 100` | `0.5s` | `1.7s` | `140ms` | **`0`** |
| `huddle` (`/app/workshop`) | `88 → 88` | `98 → 100` | `0.5s` | `1.7s` | `180ms` | **`0`** |
| `plan` (`/app/plan`) | `— → 86` | `87 (base) → 100` | `0.5s` | `1.8s` | `170ms` | **`0`** |
| `frame` (`/app/frame`) | `86 → 87` | `100 → 100` | `0.5s` | `1.8s` | `160ms` | **`0`** |
| `flow` (`/app/flow`) | `86 → 87` | `96 → 96` | `0.7s` | `1.8s` | `140ms` | **`0`** |
| `atlas` (`/app/atlas`) | `89 → 89` | `100 → 100` | `0.5s` | `1.8s` | `140ms` | **`0`** |
| `deck` (`/app/deck`) | `90 → 90` | `100 → 100` | `0.4s` | `1.8s` | `130ms` | **`0`** |

*Note: Real `axe-core` returned **`{}` (`0` total violations across all 16 routes × Light & Dark = 32 scans)** in `qa/_waves/wave4/after/axe-summary.json`. All `19/19` regression tests (`wave1–wave4Regressions.test.ts`) pass.*

### Wave 5 Production Lighthouse & `axe-core` Final Check (`vite preview`, `qa/_waves/wave5/after/`)

| Route | Perf | A11y | FCP | LCP | TBT | Wave 5 `axe-core` Violations |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` (desktop) | `100` | `100` | `0.5s` | `0.5s` | `20ms` | **`0`** |
| `/workshop` | `98` | `100` | `0.5s` | `1.1s` | `0ms` | **`0`** |
| `/workspace` | `97` | `100` | `0.5s` | `1.2s` | `0ms` | **`0`** |
| `schema` (`/app/architect`) | `92` | `100` | `0.8s` | `1.6s` | `100ms` | **`0`** |
| `plan` (`/app/plan`) | `88` | `100` | `0.7s` | `1.8s` | `140ms` | **`0`** |
| `deck` (`/app/deck`) | `88` | `100` | `0.5s` | `1.9s` | `140ms` | **`0`** |
| `atlas` (`/app/atlas`) | `86` | `100` | `0.4s` | `1.9s` | `180ms` | **`0`** |
| `frame` (`/app/frame`) | `85` | `100` | `0.5s` | `1.8s` | `200ms` | **`0`** |

*Note: Wave 5 `axe-core` returned **`{}` (`0` violations across every scanned route & theme)** in `qa/_waves/wave5/after/verify.json`. Full regression suite (`wave1–wave5Regressions.test.ts`): **`22/22` passing**.*

---

## Real `axe-core` Violation Summary (46 Scans, Light & Dark)

- **Critical (`aria-allowed-attr`):** `schema` dark (`5`), `plan` (`6`), `frame` (`3`), `flow` (`6`), `atlas` (`3`), `deck` (`6`).
- **Serious (`aria-prohibited-attr`):** All 8 studios (`1` node each on the sync status `<span>`).
- **Serious (`label-content-name-mismatch`):** `/roadmap` (`19`), `/pricing` (`2`), `/workspace` (`2`), `schema` (`2`), all other landing pages (`1`), `huddle` (`1`).
- **Serious (`color-contrast`):** `atlas` (`10` L/D), `/sketch` dark (`10`), `/` light (`7`), `schema` dark (`7`), `/pricing` dark (`4`), `deck` (`3` L/D), `flow` light (`1`), `trace` light (`1`).
- **Serious (`scrollable-region-focusable`):** `frame` (`1` L/D).
- **Moderate (`landmark-one-main`, `region`, `heading-order`):** `/pricing` (`40`), `/roadmap` (`31` + `heading-order`), `trace` (`6–7`), `schema` (`2–7`), `huddle` (`4`), `workspace` (`1` `heading-order`), public 404 routes (`3–4`).
- **Minor (`aria-allowed-role`):** `huddle` (`1` `<aside role="toolbar">`).

---

## Top 20 Issues Ranked by User Impact (Updated Post-STEP A)

1. **`BUG-HUD-001` [Blocker] `huddle`:** Desktop `Q3 Product Sprint Retro` opens to a 100% blank canvas (note: **renders on `768px` tablet** — proving camera/fit bug, not missing data!).
2. **`BUG-SCH-001` [Blocker] `schema`:** Tablet `768×1024` clips `Search⌘K`, `Comments`, `Theme`, `Share`, `Present`, `Code`, `/ Insert`, `AI`, `Reset`, and Zoom pill (`14` controls clip in `Split` tablet!).
3. **`BUG-SYS-001` [Critical] 6 Studios:** `axe-core` critical `aria-allowed-attr` — `role="tab"` + `aria-pressed` on 29 tab buttons.
4. **`BUG-WS-001` [Major] `workspace`:** Signed-out `Team & Plan` exposes `ACTING AS Workspace Owner`, personal email `anurudhpratapsingh870@gmail.com`, and seeded teammates (`Maya Lin`, `Sam Patel`).
5. **`BUG-TRC-003` [Major] `trace`:** Tablet `768px` top floating toolbars **collide and overlap directly** (`Board 1` & theme toggle cover tools/Share!).
6. **`BUG-HUD-004` [Major] `huddle`:** Tablet `768px` clips `⌘K`, `Comments`, `Theme`, `Share`, and `Present` off right edge (+ `<aside role="toolbar">` invalid role).
7. **`BUG-SCH-003` [Major] `schema`:** Opens zoomed to **`172%`** across desktop, tablet, mobile, and `Split` (doesn't refit).
8. **`BUG-WS-003` [Major] `workspace`:** Unauthenticated Firestore `Listen/channel` triggers `2` console errors (`ERR_HTTP2_PROTOCOL_ERROR`, HTTP `400`).
9. **`BUG-SYS-005` [Major] All:** Real `axe-core` `color-contrast` violations across `atlas` (`10`), `/sketch` dark (`10`), `/` (`7`), `schema` dark (`7`), `/pricing` dark (`4`), `deck` (`3`), `flow` (`1`), `trace` (`1`).
10. **`BUG-SYS-006` [Major] All:** Dev-mode Lighthouse Perf `36–47` (`/` mobile TBT `5,500 ms`); benchmark prod `dist/` + optimize chunks.
11. **`BUG-SYS-002` [Major] All 8 Studios:** `aria-prohibited-attr` on sync status `<span>` without ARIA role.
12. **`BUG-SYS-003` [Major] Marketing/`ws`/`schema`/`huddle`:** `label-content-name-mismatch` (`19` on `/roadmap`, `2` `/pricing`, `2` `workspace`, `2` `schema`, etc.).
13. **`BUG-LAND-004` [Major] `landing`:** Global aggressive negative `letter-spacing` merges adjacent words (`"Openin Schema →"`, `"AllTemplates"`, `"Signin with Google"`).
14. **`BUG-TRC-001` [Major] `trace`:** Dark mode keeps canvas light gray (`#d4d4d4`).
15. **`BUG-SCH-008` [Major] `schema`:** Dark mode leaves ERD cards, `Kafka`, and `Split` Doc diagram thumbnail blinding white/light-gray.
16. **`BUG-LAND-001` [Major] `landing`:** `/architect` mobile (`375px`) clips hamburger off right edge (re-verified!).
17. **`BUG-FRM-001` + `BUG-FRM-005` [Major] `frame`:** Exact `5` unlabeled `<input>` elements in Artboard Properties + `scrollable-region-focusable` on `.overflow-auto`.
18. **`BUG-FRM-002` + `BUG-DCK-001` [Major] `frame`/`deck`:** Mobile `375px` clips `Switch to dark theme` (re-verified dark mobile!) and `Play-All Slides`.
19. **`BUG-WS-002` + `BUG-WS-006` [Major] `workspace`:** Tablet truncates studio names (`Tra...`/`Hu...`); `244` simultaneous controls (`114` `< 44px`).
20. **`BUG-LAND-003` + `BUG-SCH-002` [Major] `landing`/`schema`:** `Escape` fails to close `Products` mega-menu and `SchemaExportModal` (`Share` & `Shortcuts` DO close on `Escape` — verified!).

---

## STEP B — Wave-by-Wave Execution Plan (Awaiting User "go")

Strictly following your requested order — each wave on its own git branch with small commits, before/after screenshots + `axe-core` + Lighthouse + regression tests, then stop for a 5-line summary & "go":

- **Wave 1 — Blockers & Criticals (Done — `fix/wave-1-blockers`):** `BUG-HUD-001`, `BUG-SCH-001`, `BUG-SYS-001`.
- **Wave 2 — Performance (Done — `fix/wave-2-performance`):** `BUG-WS-003` (`c7bea65`), `BUG-SYS-006` (`c7e208b`, `bc80500`), `BUG-TRC-002` (`bc80500`). Regression tests: `src/utils/wave2Regressions.test.ts` (8/8 total passing). **Remaining: 63 open** (`0` Blocker/Critical, `23` Major, `31` Minor, `9` Polish).
- **Wave 3 — Majors Grouped by Shared Root Cause (Done — `fix/wave-3-majors`):** **All 23 Majors fixed** (`fc4845b`, `183b27e`, `8a99491`, `926454f`, `5beeca9`, `c8ff757`, `7d96933`, `b4106eb`):
  - 3a. Tokens/Typography/Contrast (`fc4845b`, `7d96933`): `BUG-LAND-004`, `BUG-SYS-005` (`color-contrast: 82 → 0`)
  - 3b. Dark-Mode Surfaces (`183b27e`, `7d96933`): `BUG-TRC-001`, `BUG-SCH-008`, `BUG-LAND-002`, `BUG-WS-005`, `BUG-DCK-002`
  - 3c. Shared A11y (`8a99491`, `7d96933`, `b4106eb`): `BUG-SYS-002`, `BUG-SYS-003`, `BUG-FRM-001`, `BUG-FRM-005`, `BUG-HUD-004` role
  - 3d. Responsive & Modal Keyboard (`fc4845b`, `8a99491`, `926454f`): `BUG-TRC-003`, `BUG-HUD-004` clip, `BUG-LAND-001`, `BUG-WS-002`, `BUG-FRM-002`, `BUG-DCK-001`, `BUG-FLW-001`, `BUG-SCH-003`, `BUG-LAND-003`, `BUG-SCH-002`
  - 3e. Auth Boundary & Density (`5beeca9`): `BUG-WS-001`, `BUG-WS-006`
  - Regression tests: `src/utils/wave1Regressions.test.ts`, `wave2Regressions.test.ts`, `wave3Regressions.test.ts` (`14/14` passing). **Remaining: 40 open** (`0` Blocker/Critical, `0` Major, `31` Minor, `9` Polish).
- **Wave 4 — Minors (Done — no `.git` repo in snapshot):** **All 31 Minors fixed** (`60/69 Fixed`, `9` Polish remaining for Wave 5): `BUG-SYS-004`, `BUG-LAND-005/006/008/009/010/011/013`, `BUG-WS-004/007/008/009/011/013/014`, `BUG-SCH-005/007/009/010/011`, `BUG-HUD-002/003/005`, `BUG-PLN-001/003`, `BUG-FRM-003`, `BUG-FLW-002/003/004`, `BUG-ATL-001`, `BUG-DCK-003`. Regression tests: `src/utils/wave4Regressions.test.ts` (`19/19` total across waves 1–4). Evidence: `qa/_waves/wave4/after/`. **Remaining: 9 open** (`0` Blocker/Critical, `0` Major, `0` Minor, `9` Polish).
- **Wave 5 — Animation & Polish (Done — no `.git` repo in snapshot):** **All 9 Polish bugs fixed** (`69/69 Fixed`, **`0` open**): `BUG-LAND-012`, `BUG-WS-010`, `BUG-WS-012`, `BUG-SCH-004`, `BUG-SCH-006`, `BUG-PLN-002`, `BUG-FRM-004`, `BUG-ATL-002`, `BUG-DCK-004`, plus `160ms` `--velum-ease` button transition alignment and verified global `@media (prefers-reduced-motion: reduce)` handling in `src/index.css`. Regression tests: `src/utils/wave5Regressions.test.ts` (`22/22` total across waves 1–5). Evidence: `qa/_waves/wave5/after/`. **Remaining: `0` open.**
