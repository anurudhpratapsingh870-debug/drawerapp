# Studio 5: Calque Frame — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/frame`, `/frame`
- **Benchmarked Competitors**: **Figma** & **Framer**
- **Runbook Coverage**: 10 Core Methods + Prototype Play, Layout Constraints & Dev Inspector Audit
- **Verification**: Live Playwright (`1280×800`, `1440×900`, Light & Dark), `sweep_part3_brutal_clickflows.mjs`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **5.1** | Device Viewport Presets (`393×852`, `820×1180`, `1440×900`) | PARTIAL | **PARTIAL** | `+mobile`, `+tablet`, `+desktop` quick-create buttons now instantiate exact `393×852`, `820×1180`, and `1440×900` frames; Portrait/Landscape orientation toggle and editable `W×H` inputs work cleanly. **Open Cleanup Bug**: Pre-seeded artboards `01–06` retain legacy mismatched preset dimensions and a duplicate `06` label. |
| **5.2** | Auto-Layout Gap & Padding (`16px` / `24px`) | PARTIAL | **PASS** | Auto-Layout drag reordering inside frames, cross-frame child reparenting, `Delete` key removal, and container shrink-to-fit work cleanly. |
| **5.3** | Interactive Prototype Wires (`Slide Left`) | PARTIAL | **PASS** | Prototype noodles connect source buttons across artboards cleanly with `Slide Left` transition type selectable. |
| **5.4** | Interactive Prototype Play Mode (`Cmd+Enter`) | FAIL | **PASS (1 Minor Pin Bleed)** | Play Mode now starts strictly on the designated `START` screen, triggers `.frame-transition-slide-left` animation on wired clicks, and properly blocks clicks on `Disabled` state variants (`hasDisabledAria: true`, `playStartsAtFirstScreen: true`). **Open Visual Glitch**: Comment pin `(1)` remains visible bleeding onto the Play Mode stage. |
| **5.5** | Component Variant State Matrix (`Default`/`Hover`/`Active`/`Disabled`) | PARTIAL | **PASS (1 Schema Quirk)** | Component Variant Matrix switches states accurately and propagates `Disabled` lock behavior into Play Mode. **Minor Quirk**: Legacy `teamSeats == true` boolean expression renders awkwardly in variant/property bindings. |
| **5.6** | Responsive Breakpoint Reflow (`Desktop → 400px`) | PARTIAL | **PASS** | Dragging a Desktop artboard's edge resize handle down to `400px` collapses multi-column responsive cards smoothly into a single vertical column. |
| **5.7** | Pixel Distance Guides (`Alt` + hover) | PARTIAL | **PASS (Minor Overlap)** | Holding `Alt` draws exact distance measurements to both siblings and all 4 parent frame edges. **Minor Visual Overlap**: The `24px` distance pill overlaps slightly with the `342×136px` dimension tooltip when nodes sit tightly together. |
| **5.8** | CSS & Tailwind Inspector (`p-4`, `rounded-[20px]`) | FAIL | **PASS** | Selecting styled cards outputs accurate Tailwind utilities (`p-4`, `rounded-[20px]`, `shadow-md`) matching inspector values (`devInspectMatches: true`), and dynamic `Full Screen` React TSX code updates cleanly. |
| **5.9** | Asset Slicing (`@1x SVG`, `@2x PNG`, `@3x WebP`) | FAIL | **PARTIAL** | Multi-scale export works accurately at `@1x SVG`, `@2x PNG`, and `@3x WebP`. **Open UX Bug**: Export slicing panel disappears whenever nothing or a top-level artboard frame (rather than an inner vector/icon layer) is selected, making batch frame slicing non-obvious. |
| **5.10** | Cross-Studio Promotion to Trace (`Promote to Sketch & Annotate`) | PARTIAL | **PASS** | Transfers wireframe artboards into Calque Trace cleanly for tactile freehand markup and annotation. |

---

## 2. Brutal Competitive Benchmark (vs. Figma & Framer)

| Dimension | Calque Frame | Figma | Framer | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **8.0** | 9.6 | 9.5 | Crisp Inspector & Tailwind Dev output (`p-4`, `rounded-[20px]`). Minor blemishes: `Alt` measurement pill overlap, Play Mode comment pin bleed, and duplicate `06` pre-seeded artboard label. |
| **Functional Reliability (1–10)** | **8.3** | 9.5 | 9.2 | Huge improvement from Round-1: Play Mode `START` screen, `.frame-transition-slide-left`, `Disabled` button guard, `Alt` 4-edge guides, accurate Tailwind inspector, and multi-format `@1x/@2x/@3x` slicing all verified working (`consoleErr=0`). |
| **Feature Maturity (1–10)** | **8.3** | 9.7 | 9.3 | Covers presets, responsive reflow, variant matrix, Play Mode transitions, Tailwind TSX codegen, and asset slicing inside the suite, though Framer's spring physics and Figma's variable tokens go deeper. |
| **Design Polish (1–10)** | **7.7** | 9.8 | 9.6 | Needs cleanup of legacy seeded artboard `01–06` dimensions, hiding comment pins during Play Mode, and exposing Export Slicing on artboard-level selection. |

---

## 3. All Small UI, UX & Clickflow Defects Logged

1. **[P2 — Seed Hygiene] Pre-Seeded Artboards `01–06` Use Legacy Sizes + Duplicate `06`**: Starter frames retain old dimensions (unlike `+mobile/tablet/desktop` creating `393×852`, `820×1180`, `1440×900`) and include two `06` frames.
2. **[P2 — Play Mode Chrome] Comment Pin `(1)` Bleeds Into Play Mode**: Design-review comment badges render above the Prototype player viewport instead of hiding during presentation.
3. **[P2 — Discoverability] Asset Slicing Panel Hidden on Artboard/Empty Selection**: Export `@1x SVG / @2x PNG / @3x WebP` controls only mount when an inner child node/icon is selected.
4. **[P2 — Visual Collision] `Alt` `24px` Distance Pill Overlaps `342×136px` Size Tag**: Adjacent red distance pill and dimension readout collide slightly at tight gaps.
5. **[P2 — Copy/Logic] Boolean Expression `teamSeats == true`**: Redundant equality string appears in variant metadata display.
6. **[P2 — Layout Sweep] `1280overlaps=9` Reported by Geometry Scanner**: Tightly stacked inspector/toolbar elements within the dense design shell overlap in automated bounding checks.
