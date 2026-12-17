# Master Engineering Prompt — Studio 1: Calque Trace (`/app/sketch`)
**Target Competitor Benchmark**: **Excalidraw** & **tldraw**  
**Primary Files**:  
- `src/components/shells/SketchDesignShell.tsx`, `src/components/WhiteboardEditor.tsx`  
- `src/components/modals/WireframeCodeExportModal.tsx`, `src/utils/wireframeCodeCompiler.ts`  
- `src/components/SmartExportModal.tsx`, `src/utils/signatureCanvasRenderer.ts`  
- `src/components/sketch/TraceReferenceModal.tsx`, `src/components/editor/RichCanvasTextEditor.tsx`  
- `src/utils/traceEngine.ts`, `src/utils/traceInkGeometry.ts`, `src/utils/sketchPlusEngine.ts`, `src/utils/workspaceModeEngine.ts`  
- `src/components/CanvasSlashMenu.tsx`, `src/components/StencilLibraryDrawer.tsx`, `src/components/StudioBottomTabsAndHistory.tsx`

---

## Copy-Paste AI Studio / Engineering Prompt

> Upgrade **Calque Trace (`/app/sketch`)** from an early canvas editor to full paid **Excalidraw + tldraw** parity across every feature, subfeature, clickflow, brush physics, wireframe workflow, dark mode styling, and export engine. Fix every defect listed below and implement all missing competitor-grade capabilities cleanly without regressing any existing unit tests (`src/utils/*.test.ts`).
>
> ### 1. Exact Bugs & Broken Clickflows to Fix (Zero Tolerance)
> 1. **Fix Wireframe-to-Code Blank Preview `<iframe>` (`WireframeCodeExportModal.tsx` & `wireframeCodeCompiler.ts`)**:
>    - When selecting wireframe cards/inputs/buttons on canvas and clicking **"AI Wireframe-to-Code"**, the right-side live preview `<iframe>` currently mounts blank white on certain synthesized TSX outputs.
>    - **Required Fix**: Ensure `WireframeCodeExportModal.tsx` wraps compiled JSX/TSX inside a deterministic, CSP-safe `srcDoc` runner (or standalone HTML + Tailwind Play CDN / inline compiled CSS utility classes + static React/JSX-to-HTML fallback renderer) so 100% of generated React + Tailwind output renders visibly in the right preview pane *offline and online*, with responsive width toggles (`Mobile 390px`, `Tablet 768px`, `Desktop 1280px`) and dark/light preview parity.
> 2. **Fix Double-Click Text Editing on Wireframe `Input` (`WhiteboardEditor.tsx`, `RichCanvasTextEditor.tsx`)**:
>    - Currently, double-clicking a placed Wireframe Kit `Input` spawns a **detached standalone text element** instead of editing the bound placeholder text inside the Wireframe `Input` element.
>    - **Required Fix**: Intercept double-click on all `Wireframe Kit` stencils (`wire-input`, `wire-button`, `wire-card`, `wire-nav`, `wire-modal`) so double-clicking enters inline editing *directly on that element's bound text property* (`el.text` / `wirePlaceholder`), preserving left-aligned padding in inputs and centered padding in buttons even after resizing or dragging.
> 3. **Fix Smart Export Preview vs. Canvas Divergences (`SmartExportModal.tsx`, `signatureCanvasRenderer.ts`)**:
>    - Currently, the Smart Export Live Preview & exported image break **Elbow arrow routing**, flatten **Washi Tape** brush opacity/pattern textures, and drop **Circle Mask** clipping on pasted images (rendering a square).
>    - **Required Fix**: Unify the export SVG/Canvas rendering pipeline in `signatureCanvasRenderer.ts` and `SmartExportModal.tsx` so exported `2x/3x HD PNG`, `SVG`, and the live preview modal render identical `Circle Mask` / `Rounded Mask` clipPaths, Washi Tape pattern/translucency, Highlighter multiply/alpha layering, and orthogonal Elbow connector corner segments.
> 4. **Fix Library (`L`) Auto-Close & Fixed Stacking at `(402, 355)` (`SketchDesignShell.tsx`, `StencilLibraryDrawer.tsx`)**:
>    - Fix `Shift+L` keyboard shortcut conflict so both `L` / `Shift+L` reliably toggle the Library drawer without interfering with `Line` tool or active text editing.
>    - Add a **Pin Library Open** toggle (default pinned while browsing stencils) AND smart non-overlapping spiral/offset placement + true HTML5/Pointer drag-and-drop from any Library item directly onto any `(x, y)` canvas point so placing an `Input`, `Button`, and `Card` back-to-back never stacks them blindly at `(402, 355)`.
> 5. **Fix Orphan Callout Leader Line Leak Across Boards (`WhiteboardEditor.tsx`, `StudioBottomTabsAndHistory.tsx`)**:
>    - When switching to a blank board (e.g., Board 3), ensure active transient callout drag state, uncommitted leader lines, and pointer preview overlays reset cleanly on board switch (`activePageId` change) so no ghost leader line leaks across boards.
> 6. **Fix `Cobalt Architectural` Dark Mode Reversion (`workspaceModeEngine.ts`, `sketchMode.test.ts`, `StudioStyleDrawer.tsx`)**:
>    - Keep existing `cobalt-architectural` light behavior compatible or add a dedicated **Cobalt Dark (Blueprint Night)** / polarity-preserving palette application so applying Cobalt while in Dark Mode harmonizes strokes into luminous blueprint cyan/cobalt ink (`#60A5FA` / `#93C5FD`) on dark architectural slate (`#0B1220`) unless the user explicitly switches Light/Dark polarity. Ensure existing tests in `sketchMode.test.ts` pass or extend them cleanly.
>
> ### 2. Missing Features & Subfeatures vs. Excalidraw & tldraw (Implement All)
> 1. **Lossless `.svg` Embedded Scene Metadata Round-Trip**:
>    - Embed compressed/escaped Calque JSON inside `<metadata data-calque-scene="...">` during SVG export in `SmartExportModal.tsx` / `interopExportEngine.ts`; when importing/dropping a Calque `.svg` back onto Trace, extract metadata and restore full editable shapes + bindings (Excalidraw parity).
> 2. **Velocity-Sensitive Ink & Calligraphic Taper Engine (`traceInkGeometry.ts`)**:
>    - Upgrade `Fineliner`, `Calligraphy`, `Highlighter`, `Marker`, and `Washi Tape` variable-width stroke generator with smooth Catmull-Rom / quadratic spline stabilization + velocity-based entry/exit taper, true pressure simulation on fast vs. slow drags, and selectable Washi Tape strip patterns (grid, diagonal stripe, pastel botanical).
> 3. **Direct On-Canvas Image Crop & Mask Handles (`WhiteboardEditor.tsx`)**:
>    - Double-clicking an image enters crop mode on canvas with corner crop handles + quick floating mask switcher (`Rect`, `Rounded`, `Circle`, `Squircle`, `Free Ratio`), keeping `Shift`-drag aspect-ratio lock consistent.
> 4. **Excalidraw-Grade Multi-Tool Ergonomics**:
>    - Full `Keep Tool Active Lock (Q)` badge indicator + spring-hold `E` (hold E to erase, release returns to previous tool) + `I` live pixel color sampler magnifying loupe + `Space`-drag instant pan + `H` Hand tool + `K` temporary fading laser pointer.
>    - Full `Style` multi-select mixed-value indicator (so selecting shapes with different fills/roughness doesn't overwrite styles silently until edited).
> 5. **Rich Type-to-Flow (`CanvasSlashMenu.tsx` + `Tab` / `Shift+Enter` Branching)**:
>    - Typing `/` anywhere opens compact quick-insert (`Rectangle`, `Card`, `Sticky`, `Callout Pin`, `Wireframe Block`, `Frame`). While a node is selected, pressing `Tab` creates an elbow-connected child node and enters text edit immediately; `Shift+Enter` creates a sibling node.
>
> ### 3. UI/UX, Layout, Dark Mode & Accessibility Standards
> - Every button/toggle across `SketchDesignShell.tsx`, `StudioStyleDrawer.tsx`, `SmartExportModal.tsx`, and `WireframeCodeExportModal.tsx` must use `var(--velum-on-accent)` over `var(--velum-accent)` for >= 4.5:1 contrast in Light and Dark mode.
> - Top-left bar (`Title`, `Style` toggle) and top-center Excalidraw toolbar must have **0px overlap** at `1440×900`, `1280×800`, and `900×800`, and collapse cleanly into `MobileStudioChrome` at `390×844`.
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`src/utils/traceEngine.test.ts` / `sketchMode.test.ts`): test bound text inside `wire-input`/`wire-button`, SVG embedded scene round-trip, Elbow/Washi/Circle-Mask export AST output, and Cobalt dark/light palette harmony.
> - Live Playwright Verification:
>   1. `P` draw with all 5 brushes; `roughness: 0/1/2` toggle.
>   2. `C` place 3 callout pins -> verify `1, 2, 3` + drag pin head -> switch to blank Board 2 -> verify 0 orphan lines.
>   3. Open Library (`L`), drag-place `Input` + `Button` + `Card` without auto-closing/stacking -> double-click `Input` -> edit text inline without spawning detached text -> run Wireframe-to-Code -> verify live `<iframe>` non-empty rendered DOM.
>   4. `Ctrl+E` export with Circle Mask + Washi Tape + Elbow Arrow -> verify live preview matches exported geometry.
>   5. Offline IndexedDB edit + immediate refresh restore + Zen Mode `Alt+Z` / `Esc` + zero console errors across `1280×800` Light/Dark.
