# Studio 1: Calque Trace (Sketch Studio) — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/sketch`, `/sketch`
- **Benchmarked Competitors**: **Excalidraw** & **tldraw**
- **Runbook Coverage**: 12 Core Methods + Layout/Contrast/Clickflow Deep Pass
- **Verification**: Live Playwright (`1280×800`, `1440×900`, `900×800`, Light & Dark themes), `npx tsc --noEmit` (`0` errors), unit suites (`418/418` pass)

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **1.1** | Freehand Ink Drawing & Brush Fidelity (`P`) | PARTIAL | **PASS** | 5 brushes (**Fineliner**, **Calligraphy**, **Highlighter**, **Marker**, **Washi Tape**) now exist with distinct opacity/stroke profiles. In Dark Mode, **Dark** button contrast improved; minor ink-taper velocity curve still flatter than tldraw's pressure spline. |
| **1.2** | Organic Rough vs. Architectural Clean (`roughness: 0/1/2`) | PARTIAL | **PASS** | Style panel toggles clean `Architectural (0)`, `Organic (1)`, and `Sketchy (2)` (`sketch-roughness-0/1/2`). Topbar `Toggle Sketch Style & Properties` button is no longer occluded at `1280×800` (`centerHitsBtn: true` at `x=322, y=14`). Swatch border in `SketchDesignShell.tsx` was updated (`dark:border-white/35`) so dark strokes remain visible against dark chrome. |
| **1.3** | Callout Pin Auto-Incrementing (`C`) | PARTIAL | **PARTIAL** | Pressing `C` arms the Callout Pin tool and auto-increments pins `1, 2, 3` with elastic leader-line drag on the pin head. **Open Bug**: An orphan leader line still leaks when switching/rendering blank Board 3; `Shift+L` opens Library instead of toggling/re-centering, and the Library drawer auto-closes on click, causing multiple placed pins/items to stack at `(402, 355)`. |
| **1.4** | Wireframe Component Kit (`L` → UI Wireframe Kit) | PARTIAL | **PARTIAL** | Input, Button, and Card stencils exist and auto-pad cleanly. **Open Bug**: Double-clicking a Wireframe `Input` spawns a standalone floating text element instead of editing the internal placeholder text inline (Excalidraw/tldraw edit bound container text in place). |
| **1.5** | Wireframe-to-Code Synthesis | PASS | **PASS (with Open Modal Preview Bug)** | Modal opens cleanly, synthesizes React + Tailwind AST output without requiring an external key (`/api/ai/wireframe-code` falls back gracefully). **Open Bug**: Live Preview `<iframe>` renders blank white on certain synthesized wireframe payloads instead of mounting the preview DOM. |
| **1.6** | Smart Shape Recognition (`600ms` hold) | PASS | **PASS** | Holding cursor `600ms` after a freehand circle/rectangle snaps cleanly into geometric vectors (matches Excalidraw/tldraw hold-to-snap ergonomics). |
| **1.7** | Port-Snapping Connectors (`A`, Straight/Curved/Elbow) | PARTIAL | **PARTIAL** | Port-snapping (`findNearestMagneticPort`) binds arrows across box movements cleanly (`Straight`, `Curved`, `Elbow`). **Open Bug**: Export preview canvas renderer breaks `Elbow` routing geometry compared to live canvas. |
| **1.8** | Palette Harmonization & Dark Theme (`Cobalt Architectural`) | PARTIAL | **PARTIAL** | Clicking `Cobalt Architectural` harmonizes stroke/fill palette cleanly (`sketchMode.test.ts` defines `targetTheme: 'light'`, `canvasBg: '#F4F7FC'`). **UX Gap**: Selecting `Cobalt Architectural` while in Dark Mode flips the canvas to `#F4F7FC` Light Mode instead of providing a dark Cobalt slate mode (expectation mismatch vs tldraw's independent dark/palette axes). Meanwhile, Dark Mode accent buttons suite-wide now use `text-[var(--velum-on-accent)]`. |
| **1.9** | Image Crop Masks & Aspect Ratio (`Cmd+V`, Circle Mask) | PARTIAL | **PARTIAL** | `Circle Mask` UI is wired and `Shift`-resize locks aspect ratio on the live canvas. **Open Bug**: Smart Export preview drops/renders Square instead of preserving the Circle Mask clip path. |
| **1.10** | Zen Focus Mode (`Alt+Z` / `Esc`) | PASS | **PASS** | `Alt+Z` hides floating toolbars and side panels cleanly; `Escape` or `Alt+Z` restores full chrome with zero layout jump. |
| **1.11** | Offline IndexedDB Resilience | PASS | **PASS** | Offline edits persist to local IndexedDB and restore immediately after hard reload with zero console errors. |
| **1.12** | High-Resolution Vector Export (`Cmd+E`, `2x HD` PNG) | PASS | **PARTIAL** | `Ctrl+E` / `Cmd+E` opens Smart Export (`exportPreviewCount: 9`). `2x HD` supersampling (`computeCanvasHdDpr` caps at `3x`) exports crisp transparent PNGs. **Open Bug**: Preview renderer discrepancies on Washi Tape opacity/texture, Elbow routing, and Circle Mask clips. |

---

## 2. Brutal Competitive Benchmark (vs. Excalidraw & tldraw)

| Dimension | Calque Trace | Excalidraw | tldraw | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **7.8** | 8.5 | 9.2 | Floating toolbars and crisp monochrome paper chrome hold up well (`consoleErr=0`), though Trace's Style/Library drawers lack tldraw's sleek spatial continuity when placing multiple wireframe components. |
| **Functional Reliability (1–10)** | **7.2** | 9.0 | 9.1 | Hold-to-snap (`600ms`), callout pins, offline IndexedDB, and 5 brushes work cleanly, but blank Wireframe-to-Code preview `<iframe>`, standalone text spawning on Wireframe Input double-click, and Smart Export mask/elbow parity trail behind Excalidraw. |
| **Feature Maturity (1–10)** | **8.0** | 8.2 | 8.8 | Broad feature surface (Washi Tape, Callout Pins, AI Wireframe-to-Code, Zen Mode) exceeds vanilla Excalidraw in breadth, though tldraw's inline shape-text binding and canvas selection UX feel tighter. |
| **Design Polish (1–10)** | **7.5** | 8.4 | 9.3 | Swatch dark-mode border contrast (`border-black/25 dark:border-white/35`) and Style button un-occlusion are fixed, but stacked library drops at `(402,355)` and Light-mode flip on `Cobalt Architectural` undermine finish. |

---

## 3. All Small UI, UX & Clickflow Defects Logged

1. **[P1 — Functional] Blank Wireframe-to-Code Live Preview `<iframe>`**: Selecting wireframe shapes and opening AI Wireframe-to-Code renders React + Tailwind code on the left, while the right live-preview `<iframe>` can mount blank white.
2. **[P1 — UX] Wireframe `Input` Double-Click Spawns Detached Text**: Double-clicking a placed Wireframe Kit `Input` creates a separate text element at the click coordinates rather than editing the stencil's bound inner label.
3. **[P1 — Export Fidelity] Smart Export Preview Diverges From Canvas**: Smart Export preview omits Circle Mask circular clipping, flattens Washi Tape styling, and misroutes Elbow arrows compared to live SVG/canvas rendering.
4. **[P2 — Clickflow] Library (`L`) Auto-Closes & Stacks Drops at `(402, 355)`**: `Shift+L` does not reliably open the Library drawer, and inserting multiple wireframe stencils closes the drawer after each pick and drops subsequent items at fixed `(402, 355)`.
5. **[P2 — Canvas State] Orphan Leader Line Leaks Across Board 3**: Switching to an empty board can momentarily/residually surface an orphaned callout leader line.
6. **[P2 — Theme Expectation] `Cobalt Architectural` Overrides Dark Theme**: Selecting `Cobalt Architectural` applies `targetTheme: 'light'` (`#F4F7FC`), exiting Dark Mode unexpectedly instead of offering a dark slate Cobalt variant.

**Verified Fixes Applied This Pass**:
- Updated `SketchDesignShell.tsx` Style button stroke swatch border (`border-black/25 dark:border-white/35`) for Dark Mode legibility.
- Updated `bg-[var(--velum-accent)]` text tokens across shared Trace modals/overlays (`TraceReferenceModal.tsx`, `SmartExportModal.tsx`, `StencilLibraryDrawer.tsx`, `WhiteboardEditor.tsx`) to `text-[var(--velum-on-accent)]` so Light/Dark mode buttons retain full contrast.
