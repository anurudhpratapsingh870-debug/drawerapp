# Studio 4: Calque Plan — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/plan`, `/plan`
- **Benchmarked Competitors**: **Linear** & **Jira Product Discovery (JPD)**
- **Runbook Coverage**: 10 Core Methods + CSV Round-Trip, Capacity & Bridge Audit
- **Verification**: Live Playwright (`1280×800`, `1440×900`, Light & Dark), `sweep_part3_brutal_clickflows.mjs`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **4.1** | Spatial Kanban & WIP Limits | PARTIAL | **PASS** | Column WIP limit cycle now includes `1` and `2` cleanly. Dragging cards beyond threshold (`5 / 3` observed live in `sweep_part3_brutal_clickflows`) triggers the amber `WIP CAP EXCEEDED` badge immediately. |
| **4.2** | Rich Task Detail Drawer (`P0`, `5 pts`, Owner) | PASS | **PASS** | Double-clicking any card opens the detail drawer; setting Priority (`P0`), points (`5 pts`), and assignee reflects immediately on card badges. |
| **4.3** | Gantt / Timeline View Switching (`Roadmap 1`) | PARTIAL | **PARTIAL** | Timeline view renders weekly schedule bars with drag-to-shift support. **Open Bug**: Dragging the **right edge resize handle** on a Timeline bar translates the entire bar horizontally instead of stretching its duration width (Linear Timeline allows clean duration stretch). |
| **4.4** | Dependency Blocker Wires (`Blocks`) | PARTIAL | **PASS** | Connecting `Task A → Task B` (`Blocks`) and placing `Task B` earlier than `Task A` flags a crimson scheduling conflict indicator cleanly. |
| **4.5** | Multi-Criteria Task Filters (`P0` + `Assignee`) | PARTIAL | **PARTIAL** | Filtering by Priority and Assignee (`All owners` option present) dims non-matching cards properly. **Open Bug**: Column header counts, WIP over-limit indicators, and summary totals reflect unfiltered board totals rather than matching filtered subsets. |
| **4.6** | Velocity & Capacity Gauge (`Cap 57p`) | PARTIAL | **PASS** | Insights Capacity gauge now displays explicit threshold lines (`Cap (57p)`) and highlights over-capacity sprints cleanly. |
| **4.7** | Swimlane Grouping (`By Epic`) | FAIL | **PASS** | Swimlane grouping dropdown includes `"By Epic"`, rendering crisp horizontal feature stream bands across Kanban columns. |
| **4.8** | Milestone Countdown Flags | PARTIAL | **PASS** | Timeline milestone flags now render live countdown badges (e.g., `22d left`) alongside stream progress bars. |
| **4.9** | Spreadsheet CSV Import/Export (Linear Format) | FAIL | **PASS** | Header-mapped CSV parser now cleanly imports Linear exports (`LIN-401`, `Created="2026-08-01"`) with **zero `W2028` timeline explosion**. |
| **4.10** | Cross-Studio Promotion to Deck (`Promote to Deck`) | PARTIAL | **PARTIAL** | Promoting a Plan board to Calque Deck generates a live Slide 03 Roadmap Portal showing accurate `W1–W2/8p` and `118 pts` live telemetry. **Open Minor Copy Bug**: Surrounding static prose box on the executive summary slide retains stale seeded counts (`9 items / 77 pts`). |

---

## 2. Brutal Competitive Benchmark (vs. Linear & Jira Product Discovery)

| Dimension | Calque Plan | Linear | Jira Product Discovery | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **7.9** | 9.6 | 8.2 | Sharp high-contrast monochrome layout and crisp `By Epic` lanes (`consoleErr=0`). However, `"PLN-108"` title truncates to `"G..."` inside compact cards, and the rightmost `"Shipped"` Kanban column clips past `1280px` viewport without comfortable gutter. |
| **Functional Reliability (1–10)** | **8.3** | 9.5 | 8.5 | Major Round-2 turnaround: WIP cycle, Linear CSV import (`LIN-401`), `By Epic` swimlanes, `Cap (57p)` gauge, and `22d left` milestones all work reliably. Timeline bar edge-resize acting as move and static filter totals are the last rough spots. |
| **Feature Maturity (1–10)** | **8.4** | 9.2 | 8.8 | Six synchronized lenses (Roadmap, Kanban, Dependencies, Table, Prioritize, Insights) + direct Deck/Atlas promotion give broader planning integration than standalone boards. |
| **Design Polish (1–10)** | **7.5** | 9.7 | 8.3 | Card title truncation (`"G..."`), Timeline edge-drag UX, and `1280px` horizontal overflow keep Linear well ahead in micro-interaction polish. |

---

## 3. All Small UI, UX & Clickflow Defects Logged

1. **[P1 — Interaction] Timeline Bar Right-Edge Resize Drags Entire Bar**: Dragging the right resize handle in `Roadmap` shifts start+end dates horizontally rather than extending end duration only.
2. **[P2 — Metrics Sync] Kanban Header Totals Ignore Active Filters**: Applying `P0` + `Assignee` filters fades cards accurately, but column counts, WIP indicators, and metrics strips fail to recalculate for visible filtered items.
3. **[P2 — Viewport `1280×800`] `"Shipped"` Column Right-Edge Clipping**: At `1280px`, the 5-column Kanban overflows right, clipping `"Shipped"` unless scrolled horizontally.
4. **[P2 — Text Truncation] Compact Card Title Truncates to `"G..."`**: Card ID badge + narrow padding squeeze `"PLN-108"` title down to 1 letter + ellipsis in dense views.
5. **[P2 — Cross-Studio Copy] `Plan → Deck` Slide Contains Stale Summary Prose**: Slide 03 live portal reflects current `118 pts`, while sibling static bullet text stays hardcoded at `"9 items / 77 pts"`.
