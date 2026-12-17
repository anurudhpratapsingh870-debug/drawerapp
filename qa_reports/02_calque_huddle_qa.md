# Studio 2: Calque Huddle (Workshop Studio) — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/workshop`, `/workshop`
- **Benchmarked Competitors**: **FigJam** & **Miro**
- **Runbook Coverage**: 12 Core Methods + Facilitator RBAC / Blind Mode / Dark Contrast Audit
- **Verification**: Live Playwright (`1280×800`, `1440×900`, `900×800`, Light & Dark), `verify_round2_fixes.mjs`, `sweep_part3_brutal_clickflows.mjs`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **2.1** | Bulk Sticky Notes Paste (`Shift+S`) | PARTIAL | **PASS (Verified Fix)** | `Shift+S` opens `BulkStickyModal` (`data-testid="bulk-sticky-modal"`). Selected color (**Warm Coral** / Mint / Sky / Yellow) is preserved without rainbow override; column packing + organic jitter work cleanly. **Fixed in this pass**: Pressing `Escape` inside `BulkStickyModal` now cleanly closes the modal (`huddleBulkEsc: opened=true, closedAfterEsc=true`). |
| **2.2** | 1-Click Magic Sort & Cluster | FAIL | **PARTIAL** | Magic Sort improved from Round-1 (`type: 'sticky'` handled in engine), grouping by color/theme. **Open Bug**: `"Sort by Tag"` option is missing from Magic Sort, and `"Cluster by Theme"` ignores explicit `#frontend` / `#database` hashtags inside sticky text. |
| **2.3** | Ephemeral Cursor Chat (`/`) | PARTIAL | **PASS** | Pressing `/` focuses cursor chat without leaking keystrokes into active shapes/stickies; speech bubble anchors cleanly beside cursor and fades smoothly after 6s (matches FigJam's `/`). |
| **2.4** | Focus Timer with Web Audio Soundscapes | PARTIAL | **PASS (Headless Safe)** | Timer launches cleanly (`5:00`), soundscape selector (Lo-Fi Ambient Beats + volume slider) and `canvasAudio` degrade safely without throwing console errors; `0:00` triggers chime playback path. |
| **2.5** | 2×2 Priority Matrix Snapping | FAIL | **PARTIAL** | Standard square stickies dropped into `"Major Bets"` snap and increment quadrant counts cleanly. **Open Bug**: Wide/resized stickies fail quadrant containment checks and do not increment the 2×2 matrix header counter. |
| **2.6** | Live Dot-Voting Session (Blind Mode + Reveal) | PARTIAL | **PARTIAL** | Launching dot-voting with 3 votes and `"Blind Mode"` works; reveal triggers confetti + rank badges (`#1`, `#2`). **Open Bug**: While Blind Mode is still active, selecting a sticky leaks `+1 Vote · 1` in the selection badge (`SelectionQuickBar`), breaking secrecy prior to reveal. |
| **2.7** | Collaborative Long-Form Doc Card | PASS | **PASS** | Doc Cards spawn cleanly and support inline Markdown headings and interactive checkboxes alongside canvas stickies. |
| **2.8** | 1-to-5 Team Alignment Scale | PARTIAL | **PARTIAL** | 1–5 Alignment Scale spawns with live histogram readout. **Open Bug**: Scale lacks tactile draggable numbered tokens comparable to FigJam/Miro widgets, and the histogram bars overlap with the card header at tighter widths. |
| **2.9** | Icebreaker Check-In Prompt | PARTIAL | **PASS** | Icebreaker drawer now offers both `"Draw Random Prompt"` and `"Spawn Prompt + 3 Replies"` so collaborators have structured reply spaces immediately on canvas. |
| **2.10** | Facilitator Protected Lock | FAIL | **PASS** | Gold Facilitator Lock now blocks participant unlock & deletion attempts via `Alt+L` Layers drawer (`canModifyElementLock` enforced end-to-end). |
| **2.11** | Emoji Stamp Reactions | FAIL | **PASS** | Stamp tool clicks trigger spring-bounce feedback and increment sticky reaction badge counters cleanly. |
| **2.12** | Private Brainstorming Blind Mode | FAIL | **PASS** | Private Brainstorming now masks peers' text while keeping author's own ideas visible, and participant mode properly blocks clicking `Reveal`. |

---

## 2. Brutal Competitive Benchmark (vs. FigJam & Miro)

| Dimension | Calque Huddle | FigJam | Miro | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **7.9** | 9.3 | 8.7 | Clean tactile stickies and dock bar; `Share` button (`1232px` at `1280px`) no longer clips. Dark mode `bg-[var(--velum-accent)]` (`#dceeb1`) buttons were fixed from white-on-pale-green to `text-[var(--velum-on-accent)]` (`#0a0a0b`). |
| **Functional Reliability (1–10)** | **7.4** | 9.1 | 8.8 | Major security wins in Round-2 (Facilitator Lock + Private Brainstorm bypasses closed, `BulkStickyModal` `Esc` fixed). Remaining defects in `#tag` Magic Sort, wide-sticky 2×2 hit-testing, and Blind Mode selection count leak lower parity. |
| **Feature Maturity (1–10)** | **8.1** | 8.9 | 9.4 | Strong parity breadth (Doc Cards, Icebreakers, Web Audio Timer, Alignment Scale, Blind Voting), though Miro's Smart Frameworks and FigJam's interactive widgets feel deeper. |
| **Design Polish (1–10)** | **7.3** | 9.5 | 8.6 | Alignment Scale header/histogram overlap and lack of draggable vote tokens hurt workshop delight relative to FigJam's playful physics. |

---

## 3. All Small UI, UX & Clickflow Defects Logged

1. **[P1 — Functional] Magic Sort Missing `"Sort by Tag"`**: Cluster by Theme runs keyword heuristics instead of parsing explicit `#frontend` / `#database` tags inside sticky content.
2. **[P1 — Secrecy Leak] Blind Mode Leaks `+1 Vote · 1` on Sticky Select**: Selecting a sticky while blind voting is active reveals its current vote count in the contextual selection bar before the facilitator clicks Reveal.
3. **[P2 — Geometry] Wide Stickies Excluded From 2×2 Matrix Counters**: Quadrant hit-testing relies on corner/strict bounds that miss manually widened stickies dragged into `"Major Bets"`.
4. **[P2 — Layout/Widget] 1-to-5 Alignment Scale Overlap & Missing Tokens**: Widget renders histogram + header overlap and relies on button clicks rather than draggable numbered participant tokens.
5. **[P2 — Viewport `1280×800`] Minor Offscreen Top Metric (`1280offscreenTop=1` in Sweep)**: An auxiliary floating element sits slightly above `y=0` in the scroll container on initial load.

**Verified Fixes Applied This Pass**:
- Added `Escape` key handler (`useEffect`) in `src/components/workshop/BulkStickyModal.tsx` (`huddleBulkEsc: pass=true`).
- Replaced `text-white` with `text-[var(--velum-on-accent)]` across `WorkshopBoardShell.tsx`, `BulkStickyModal.tsx`, `WorkshopAiAssistModal.tsx`, and `SelectionQuickBar.tsx` so `--velum-accent` (`#dceeb1`) buttons stay high-contrast in Huddle Dark Mode.
