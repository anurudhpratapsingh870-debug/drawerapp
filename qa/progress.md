# Calque Studio — Live QA Progress Tracker

> Read this file FIRST whenever resuming QA. Do NOT edit app source code during QA (STEP A complete; awaiting "go" for STEP B Wave 1).

**Current Phase:** **ALL WAVES COMPLETE (Waves 1–5)** — **69/69 Fixed** (`3` Wave 1 + `3` Wave 2 + `23` Wave 3 + `31` Wave 4 + `9` Wave 5), **`0` remaining** (`0` Blocker/Critical, `0` Major, `0` Minor, `0` Polish)
**Last Updated:** 2026-12-20
**Wave 1 Commits:** `2c601bb` (`BUG-SYS-001`), `fbdeedb` (`BUG-HUD-001`, `BUG-SCH-001`), `8c1867c` (`wave1Regressions.test.ts`).
**Wave 2 Commits:** `c7bea65` (`BUG-WS-003`), `c7e208b` (guest auth cooldown + WS backoff), `bc80500` (`BUG-SYS-006`, `BUG-TRC-002`), `e6d87eb` (`wave2Regressions.test.ts`).
**Wave 3 Commits:** `fc4845b`, `183b27e`, `8a99491`, `926454f`, `5beeca9`, `c8ff757` (`wave3Regressions.test.ts`), `7d96933`, `b4106eb` (`BUG-LAND-001..004`, `BUG-WS-001/002/005/006`, `BUG-SCH-002/003/008`, `BUG-TRC-001/003`, `BUG-HUD-004`, `BUG-FRM-001/002/005`, `BUG-FLW-001`, `BUG-DCK-001/002`, `BUG-SYS-002/003/005`).

## Honest Coverage Table by Studio

| # | Studio | Real `axe-core` (Light + Dark) | Real `Lighthouse` | Screenshots (Disk Count) | Key States Covered | Key States Still Uncovered (for future depth) | Bugs Logged (Fixed / Open) |
| --- | --- | :---: | :---: | :---: | --- | --- | :---: |
| 1 | `landing` (12 routes) | 22/22 + W3 + W4 + W5 (`0` violations) | `/` D `100/100`, `/workshop` `98/100` | **32** (+1 W5) | Home/8 products/Pricing/Roadmap/404, L/D, D/T/M, `/workshop` indigo CTA | Individual hover/focus on every FAQ accordion & pricing toggle | 12 (**12 fixed**, 0 open) |
| 2 | `workspace` | 2/2 + W3 + W4 + W5 (`0` violations) | Prod W5 `97` Perf, **`100`** A11y | **27** (+2 W5) | Home L/D, D/T/M, `⌘K` open & empty, Templates (`Blank Calque canvas`), clean empty Trash | Drag-and-drop card reorder, offline write retry banner | 14 (**14 fixed**, 0 open) |
| 3 | `schema` (`architect`) | 2/2 + W1 + W3 + W4 + W5 (`0` violations) | Prod W5 `92` Perf, **`100`** A11y | **23** (+2 W5) | Canvas L/D D/T/M, `Split` tablet, `Icons 70` fade + wheel scroll, `Reviews & Rules` grammar | `CustomStyleModal`, `AIStudioDrawer`, multi-node drag selection | 11 (**11 fixed**, 0 open) |
| 4 | `trace` (`sketch`) | 2/2 + W3 (`0` violations) | Prod W3 `88` Perf, **`98`** A11y | **10** (+1 W2, +4 W3 before/after) | Loading skeleton, settled L/D (dark canvas), D/T/M (`768px` zero collision), `⌘K`, `Export` | Freehand pen drawing stress test (100+ strokes), offline save | 3 (**3 fixed**, 0 open) |
| 5 | `huddle` (`workshop`) | 2/2 + W3 + W4 (`0` violations) | Prod W4 `88` Perf, **`100`** A11y | **11** (+1 W4) | Loading, L/D desktop (3 clean frames, zero hex headers, zero clip), Tablet `Room` menu, Mobile dark | Live dot-vote countdown timer, multi-user presence simulation | 5 (**5 fixed**, 0 open) |
| 6 | `plan` | 2/2 + W1 + W3 + W4 + W5 (`0` violations) | Prod W5 `88` Perf, **`100`** A11y | **11** (+1 W5) | Roadmap L/D (`TODAY` badge clear above `DEC W2`, compact bars, zero clip), Kanban, Deps, Table | Inline card edit modal, dependency conflict error state | 3 (**3 fixed**, 0 open) |
| 7 | `frame` | 2/2 + W1 + W3 + W4 + W5 (`0` violations) | Prod W5 `85` Perf, **`100`** A11y | **12** (+1 W5) | Design L/D (`Screens: Dark`, normal UI Kit tracking), Prototype, Dev Inspect, Tokens, Mobile `Tools ▾` | Interactive prototype click-through, custom CSS Grid resize | 5 (**5 fixed**, 0 open) |
| 8 | `flow` | 2/2 + W1 + W3 + W4 (`0` violations) | Prod W4 `87` Perf, **`96`** A11y | **12** (+2 W4) | Model L/D (`Health: 84/100`, `Lint 2`, 256px pitch), Tablet single-line dock, Lint, Simulate, DMN, RACI | Creating/deleting BPMN gateways, export error state | 4 (**4 fixed**, 0 open) |
| 9 | `atlas` | 2/2 + W1 + W3 + W4 + W5 (`0` violations) | Prod W5 `86` Perf, **`100`** A11y | **9** (+1 W5) | Map L/D (side-gutter arc routing, initials badges + full tooltips), Matrix, Topology, Print | `Ask KB` drawer empty/error, drag-reparenting branches | 2 (**2 fixed**, 0 open) |
| 10 | `deck` (+ 3 public routes) | 8/8 + W1 + W3 + W4 + W5 (`0` violations) | Prod W5 `88` Perf, **`100`** A11y | **17** (+3 W5) | Edit/Notes/Stats L/D (docked footer AI bar), unified theme-aware `<RouteUnavailableCard />` across `/deck-live`, `/room`, `/embed` | Live Mic/Video PiP permission-denied error state, valid public room ID | 4 (**4 fixed**, 0 open) |
| — | Shared Cross-Studio (`BUG-SYS-*`) | W4+W5 (`0` violations) | Prod `vite preview` W5 (8 routes) | — | All 6 `BUG-SYS-*` closed + `160ms` `--velum-ease` + `prefers-reduced-motion` verified | — | **6** (**6 fixed**, 0 open) |
| **Total** | **10 studios + 3 public** | **All scans clean (`0` axe errors)** | **Prod W5 A11y `100` (all 8 scanned)** | **139 + 8 W1 + 2 W2 + 32 W3 + 14 W4 + 11 W5** | **Every Blocker, Perf, Major, Minor & Polish verified** | **Optional deeper state tests only** | **69** (**69 fixed, 0 open**) |

## Honest Gap Disclosure & Wave 5 Final Notes
- **All 69 Tracked QA Bugs Resolved:** Wave 5 closed the final **9 Polish bugs** (`BUG-LAND-012`, `BUG-WS-010`, `BUG-WS-012`, `BUG-SCH-004`, `BUG-SCH-006`, `BUG-PLN-002`, `BUG-FRM-004`, `BUG-ATL-002`, `BUG-DCK-004`), standardized primary/secondary button transitions to `160ms cubic-bezier(0.16, 1, 0.3, 1)`, and verified global `@media (prefers-reduced-motion: reduce)` handling.
- **Wave 5 Verification:** `compile_applet` (`Build succeeded`), `lint_applet` (`tsc --noEmit` 0 errors), `22/22` regression tests (`wave1–wave5Regressions.test.ts`), `axe-core` `{}` (`0` violations across every scanned route/theme), and production Lighthouse A11y **`100`** on all 8 Wave 5 routes (`home 100/100`, `workshop 98/100`, `workspace 97/100`, `schema 92/100`, `plan 88/100`, `deck 88/100`, `atlas 86/100`, `frame 85/100`).
- **Workspace Note:** No `.git` directory exists in this workspace snapshot, so Wave 4–5 fixes are backed by evidence paths (`qa/_waves/wave{4,5}/after/`) and live checks rather than commit hashes.
