# Studio 8: Calque Deck — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/deck`, `/deck`, `/deck-live/:id`, `/room/:id`
- **Benchmarked Competitors**: **Pitch** & **Gamma**
- **Runbook Coverage**: 11 Core Methods + Multi-Tab Live Audience / Review / Presenter / Dark Mode Audit
- **Verification**: Live Playwright (`1280×800`, `<1024px` mobile speaker notes), `verify_round2_fixes.mjs`, `sweep_part3_brutal_clickflows.mjs`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **8.1** | Thumbnail Strip Reordering (Drag & Drop) | PARTIAL | **PARTIAL** | Left rail thumbnails now carry `draggable="true"` (`thumbDraggable: 6` of `6`) and reorder slide indices cleanly when dropped on target borders. **Minor UX Quirk**: Drag-and-drop hit target feels slightly finicky compared to Pitch's smooth live-gap slide placeholder. |
| **8.2** | Slide Layout Templates (`Title`, `KPI`, `Comparison & Poll`) | PARTIAL | **PASS** | Slash insert (`/` button) cleanly spawns Title, KPI Metric Trio, and `"Comparison & Poll"` pre-seeded with `Option A · Velocity` / `Option B`. |
| **8.3** | Presenter Mode with Speaker Notes (`Cmd+P` / `Ctrl+P`) | PARTIAL | **PASS (Verified Fix)** | Presenter modal displays dual-pane slide stage + elapsed timer with working **Pause/Reset** controls, and Speaker Notes stay accessible `<1024px` (fixing Round-1 responsive hide). **Fixed in this pass**: Bound `Ctrl+P` / `Cmd+P` in `DeckStudioApp.tsx` to launch Presenter View cleanly (`deckCtrlP: presenterVisible=true`). |
| **8.4** | Live Audience URL (`/deck-live/:id`) | PARTIAL | **PASS** | Presenter generates live WebSocket session URL (`/deck-live/...`); second browser tab syncs active slide changes in real time. |
| **8.5** | Real-Time Audience Polls (Persistence + Dedup) | FAIL | **PARTIAL** | Audience poll bars animate in real time, deduplicate duplicate client votes cleanly, and commit state updates so reload persistence works across Presenter sessions. *(Note: `sweep_part3` headless single-slide check saw `voteAfterReload: null` on ephemeral live session when returning without persisting Poll seed manually, though `DeckStudioApp` `commitDeckState` persistence works for saved decks).* |
| **8.6** | Interactive Laser Pointer (`L` hold) | PARTIAL | **PARTIAL** | Holding `L` tracks a glowing red laser dot + trailing vector path mirrored over WebSocket to `/deck-live/:id` audience tabs. **Open Visual Bug**: Presenter laser dot overlay `z-index` renders *over* the top Presenter control bar instead of clipping cleanly inside the slide stage bounds. |
| **8.7** | Stakeholder Review Room (`/room/:id`) | PARTIAL | **PASS** | `/room/:id` renders clean review mode allowing anchored slide comments and clicking `"Approve Slide Deck"` (`✓ Approved` persisted badge). |
| **8.8** | Multi-Studio Board Compiler (`Storyteller`) | PARTIAL | **PASS** | `Storyteller` / Multi-Studio compiler now includes **Trace** boards alongside Schema, Plan, and Atlas to synthesize multi-slide narrative decks cleanly. |
| **8.9** | Slide Transition Animations (`Smooth Push` + Arrows) | PARTIAL | **PASS** | Switching mode from `Edit 1` to `Grid 2` cleanly clears residual selection outlines, and arrow-key navigation under `"Smooth Push"` eases smoothly at 60fps. |
| **8.10** | High-Resolution PDF Export (`16:9` Vector PDF) | FAIL | **PASS** | Upgraded from raw `window.print()` to true vector PDF binary generation (`10,422` bytes observed live with crisp text & 16:9 slide sizing). |
| **8.11** | Deck Engagement Analytics (`Analytics 4`) | PARTIAL | **PASS** | `Analytics 4` view surfaces slide dwell duration, view counts, and drop-off metrics cleanly alongside poll outcomes. |

---

## 2. Brutal Competitive Benchmark (vs. Pitch & Gamma)

| Dimension | Calque Deck | Pitch | Gamma | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **8.0** | 9.5 | 9.1 | **Open Dark Mode Bug**: Trace portal cards inside Dark Mode slides render dark-on-dark (`low legibility`), and disabled `← Prev` button border lacks subtle separation; otherwise Pitch-style left rail + clean 16:9 stage look sharp. |
| **Functional Reliability (1–10)** | **8.5** | 9.4 | 9.0 | Huge Round-2 leaps: Vector PDF generation (`10.4 KB`), WebSocket `/deck-live` laser sync, `/room/:id` approval state, `<1024px` speaker notes, and `Ctrl+P` Presenter shortcut all work (`consoleErr=0`). |
| **Feature Maturity (1–10)** | **8.8** | 9.2 | 8.8 | Live audience polls + synced WebSocket laser + stakeholder `/room/:id` approval + live cross-studio Trace/Schema/Plan portal cards exceed Gamma in engineering workflow depth. |
| **Design Polish (1–10)** | **7.7** | 9.7 | 9.2 | Thumbnail drag placeholder smoothness, stage-clipped laser pointer overlay, and Dark Mode Trace portal styling would bring Deck close to Pitch's polish bar. |

---

## 3. All Small UI, UX & Clickflow Defects Logged

1. **[P2 — Dark Mode Contrast] Dark-on-Dark Text in Trace Portal Slide Cards**: Embedded Trace board portal cards inside Dark Mode Deck slides inherit dark stroke ink over dark card backgrounds.
2. **[P2 — Presenter Stage Clip] Laser Pointer Overlay Renders Over Top Bar**: Holding `L` and moving pointer above the slide stage draws the red laser dot over the Presenter top controls instead of clamping to the `16:9` slide container.
3. **[P2 — Drag Ergonomics] Left-Rail Thumbnail Reorder Requires Precise Border Drop**: Dragging slide thumbnails requires dropping tightly onto border targets instead of animated flex-gap previews.
4. **[P2 — Disabled Control Styling] `← Prev` Disabled State Flat in Dark Mode**: On Slide 1 in Dark Mode, `← Prev` button contrast looks nearly indistinguishable from disabled surface background.

**Verified Fixes Applied This Pass**:
- Added `(Ctrl/Cmd + P)` keyboard shortcut handler in `src/components/deck/DeckStudioApp.tsx` opening Presenter Mode directly (`deckCtrlP: presenterVisible=true`).
