# Calque Studio — Live QA Progress Tracker

> Read this file FIRST whenever resuming QA. Do NOT edit app source code during QA (STEP A complete; awaiting "go" for STEP B Wave 1).

**Current Phase:** STEP B **Wave 3 Complete** (`fix/wave-3-majors`) — **29/69 Fixed** (`3` Wave 1 + `3` Wave 2 + `23` Wave 3), **40 remaining** (`31` Minor + `9` Polish) — awaiting user **"go"** for **Wave 4 (Minors)**
**Last Updated:** 2026-12-19
**Wave 1 Commits:** `2c601bb` (`BUG-SYS-001`), `fbdeedb` (`BUG-HUD-001`, `BUG-SCH-001`), `8c1867c` (`wave1Regressions.test.ts`).
**Wave 2 Commits:** `c7bea65` (`BUG-WS-003`), `c7e208b` (guest auth cooldown + WS backoff), `bc80500` (`BUG-SYS-006`, `BUG-TRC-002`), `e6d87eb` (`wave2Regressions.test.ts`).
**Wave 3 Commits:** `fc4845b`, `183b27e`, `8a99491`, `926454f`, `5beeca9`, `c8ff757` (`wave3Regressions.test.ts`), `7d96933`, `b4106eb` (`BUG-LAND-001..004`, `BUG-WS-001/002/005/006`, `BUG-SCH-002/003/008`, `BUG-TRC-001/003`, `BUG-HUD-004`, `BUG-FRM-001/002/005`, `BUG-FLW-001`, `BUG-DCK-001/002`, `BUG-SYS-002/003/005`).

## Honest Coverage Table by Studio

| # | Studio | Real `axe-core` (Light + Dark) | Real `Lighthouse` | Screenshots (Disk Count) | Key States Covered | Key States Still Uncovered (for future depth) | Bugs Logged (Fixed / Open) |
| --- | --- | :---: | :---: | :---: | --- | --- | :---: |
| 1 | `landing` (12 routes) | 22/22 + Wave 3 L/D (`0` contrast/label errors) | `/` D `100/100`, `/` M `88/100` | **30** (+6 W3 before/after) | Home/8 products/Pricing/Roadmap/404, L/D, D/T/M, nav focus, Products hover & `Esc` | Individual hover/focus on every FAQ accordion & pricing toggle | 12 (**4 fixed**, 8 open) |
| 2 | `workspace` | 2/2 + Wave 3 L/D (`0` contrast/label/role errors) | Prod W3 `97` Perf, `98` A11y | **21** (+1 W2, +8 W3 before/after) | Home L/D, D/T/M, loading skeleton, `⌘K` open & empty, search empty + long text/XSS, card hover, New Board, Team & Plan auth gate | Drag-and-drop card reorder, offline write retry banner | 14 (**5 fixed**, 9 open) |
| 3 | `schema` (`architect`) | 2/2 + Wave 1 + Wave 3 L/D (`0` non-landmark) | Prod W3 `88` Perf, **`98`** A11y | **19** (+4 W1, +4 W3 before/after) | Loading, Canvas L/D D/T/M (`100%` initial fit), `Split` L/D + Tablet, `Doc`, `Models`, `Proposals`, `Reviews`, `Icons`, `⌘K` + `Esc` | `CustomStyleModal`, `AIStudioDrawer`, multi-node drag selection | 11 (**4 fixed**, 7 open) |
| 4 | `trace` (`sketch`) | 2/2 + Wave 3 L/D (`0` non-landmark) | Prod W3 `88` Perf, **`98`** A11y | **10** (+1 W2, +4 W3 before/after) | Loading skeleton, settled L/D (dark canvas), D/T/M (`768px` zero collision), `⌘K`, `Export` | Freehand pen drawing stress test (100+ strokes), offline save | 3 (**3 fixed**, 0 open) |
| 5 | `huddle` (`workshop`) | 2/2 + Wave 3 L/D (`0` non-landmark) | Prod W3 `88` Perf, **`98`** A11y | **10** (+4 W1, +2 W3 before/after) | Loading, L/D desktop, `Frames` list, `Cluster`/`Decide`/`Dot-Vote`, Tablet light (`Room` menu, zero clip), Mobile dark | Live dot-vote countdown timer, multi-user presence simulation | 5 (**2 fixed**, 3 open) |
| 6 | `plan` | 2/2 + Wave 1 + Wave 3 L/D (`0` non-landmark) | Desktop baseline | **9** | Roadmap L/D, Kanban, Dependencies, Table, Prioritize, Insights, Tablet light, Mobile dark | Inline card edit modal, dependency conflict error state | 3 (0 fixed, 3 open) |
| 7 | `frame` | 2/2 + Wave 1 + Wave 3 L/D (`0` `scrollable-region-focusable`) | Prod W3 `86` Perf, **`100`** A11y | **10** (+2 W3 before/after) | Design L/D, Prototype, Dev Inspect, Tokens (`<pre>` focusable), A11y, Export, Tablet light, Mobile dark (`Tools ▾` menu) | Interactive prototype click-through, custom CSS Grid resize | 5 (**3 fixed**, 2 open) |
| 8 | `flow` | 2/2 + Wave 1 + Wave 3 L/D (`0` non-landmark) | Prod W3 `86` Perf, **`96`** A11y | **10** (+2 W3 before/after) | Model L/D (`Fit · 58%` inside `1440px`), Lint, Simulate, DMN, RACI, SOP, Tablet light, Mobile dark | Creating/deleting BPMN gateways, export error state | 4 (**1 fixed**, 3 open) |
| 9 | `atlas` | 2/2 + Wave 1 + Wave 3 L/D (`0` non-landmark) | Prod W3 `89` Perf, **`100`** A11y | **7** | Map L/D (AA tokens), Matrix, Topology, Rainbow, Print, Tablet light, Mobile dark | `Ask KB` drawer empty/error, drag-reparenting branches | 2 (0 fixed, 2 open) |
| 10 | `deck` (+ 3 public routes) | 8/8 + Wave 1 + Wave 3 L/D (`0` non-landmark) | Prod W3 `90` Perf, **`100`** A11y | **13** (+4 W3 before/after) | Edit/Notes/Stats L/D, Mobile light (`Play-All` wrapped inside `375px`), `/deck-live`, `/room`, `/embed` 404 | Live Mic/Video PiP permission-denied error state, valid public room ID | 4 (**2 fixed**, 2 open) |
| — | Shared Cross-Studio (`BUG-SYS-*`) | 40 Wave 3 scans (`0` contrast/label/role/focus errors) | Prod `vite preview` W2 vs W3 (10 routes) | — | Global contrast (`82→0`), label sync (`70→0`), sync `role="status"` (`16→0`), chunk split | Wave 4 `<main>` landmarks (`BUG-SYS-004`) | **6** (**5 fixed**, 1 open) |
| **Total** | **10 studios + 3 public** | **46 base + 6 W1 + 40 W3** | **14 base + 3 W1 + 14 W2 + 10 W3** | **139 + 8 W1 + 2 W2 + 32 W3** | **High-risk states + all Majors verified** | **Waves 4–5 Minors & Polish remaining** | **69** (**29 fixed, 40 open**) |

## Honest Gap Disclosure & Wave 3 Notes
- **Moved / Collapsed Features for User Review:**
  1. `Workspace Home` collapsed the 8-card Quick-Launch strip + standalone Recent row into a header `Studios ▾` popover + sorted `Recent` board grid (`BUG-WS-006`/`002`); all 8 studios remain 1 click away via `Studios ▾` or `+ New Board`.
  2. `Team & Plan` (`BUG-WS-001`) hides the hardcoded owner identity switcher, personal email, and seeded teammates (`Maya Lin`, `Sam Patel`) behind a signed-out gate + Personal local-only badge.
  3. `Frame` `< sm` (`BUG-FRM-002`) groups secondary header buttons into `Tools ▾` and `Huddle` `< xl` (`BUG-HUD-004`) groups comments/grid/share/present into `Room ▾` on narrow screens.
- **Wave 3 axe-core & Lighthouse Outcome:** All **5 Major axe rule categories** dropped to **`0`** across all 40 Light/Dark scans (`color-contrast: 82→0`, `label-content-name-mismatch: 70→0`, `aria-prohibited-attr: 16→0`, `aria-allowed-role: 2→0`, `landmark-unique: 2→0`, `scrollable-region-focusable: 2→0`). Production Lighthouse A11y rose on `/` (`96→100`), `schema` (`91→98`), `trace` (`90→98`), `huddle` (`94→98`), `flow` (`92→96`), `atlas` (`86→100`), `frame` (`90→100`), `deck` (`86→100`), and Mobile `/` Perf rose **`77 → 88`** (`LCP 3.5s → 1.4s`).
- **Decision Needed Before Wave 4:** Confirm whether signed-out `Team & Plan` should stay read-only Personal local mode with Sign-in gate (`BUG-WS-001`) or expose an explicit guest RBAC sandbox toggle, and confirm whether collapsing `Workspace Home` Quick-Launch into `Studios ▾` meets your preference.
- **Next action:** Wait for user **"go"** to start **STEP B — Wave 4 (Minors)**.
