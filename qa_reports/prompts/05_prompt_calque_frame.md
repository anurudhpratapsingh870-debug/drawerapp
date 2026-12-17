# Master Engineering Prompt — Studio 5: Calque Frame (`/app/frame`)
**Target Competitor Benchmark**: **Figma** & **Framer**  
**Primary Files**:  
- `src/components/frame/FrameStudioApp.tsx`, `src/components/frame/FrameStageCanvas.tsx`, `src/components/frame/FrameLeftRail.tsx`  
- `src/components/frame/FrameInspectorPanel.tsx`, `src/components/frame/FrameNodeRenderer.tsx`, `src/components/frame/FramePrototypePlayer.tsx`  
- `src/components/frame/FrameTokensDrawer.tsx`, `src/components/frame/FrameAccessibilityPanel.tsx`, `src/utils/frameEngine.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Upgrade **Calque Frame (`/app/frame`)** toward **Figma + Framer** precision by eliminating starter-seed frame inconsistencies, surfacing Asset Slicing cleanly on Artboard selection, isolating Prototype Play Mode from editor overlays, fixing `1280×800` layout overlaps, and adding master component overrides + scrollable prototype frames.
>
> ### 1. Exact Bugs & Broken Clickflows to Fix (Zero Tolerance)
> 1. **Expose Asset Slicing (`@1x SVG / @2x PNG / @3x WebP`) on Artboards & Icons (`FrameInspectorPanel.tsx`)**:
>    - **Bug**: Asset Slicing options vanish whenever nothing or a top-level Artboard (`Mobile 393×852`) is selected; only deep child nodes expose export slices.
>    - **Required Fix**: Keep the **Export & Asset Slicing** panel persistently visible in `FrameInspectorPanel.tsx` whenever an Artboard *or* child layer is selected (exporting the whole artboard frame cleanly at `@1x SVG`, `@2x PNG`, `@3x WebP`, or batch-exporting all layers marked `exportable`!).
> 2. **Hide Editor Comment Pins Inside Interactive Prototype Play Mode (`FramePrototypePlayer.tsx`, `FrameStageCanvas.tsx`)**:
>    - **Bug**: Review comment pins (`(1)`) bleed on top of the active device screen inside `Play Prototype (Cmd+Enter)`.
>    - **Required Fix**: Hide canvas comment annotations, selection outlines, and Alt-distance guides inside `FramePrototypePlayer` by default (optionally adding a subtle `"Show Comments"` toggle in Play Mode's top bar, Figma Presentation parity).
> 3. **Clean Up Legacy Starter Artboards `01–06` & Boolean Expression UI (`frameEngine.ts`, `FrameInspectorPanel.tsx`)**:
>    - Update pre-seeded starter artboards `01–06` to clean canonical sizes matching device presets (`393×852`, `820×1180`, `1440×900`) and deduplicate numbered labels (fixing duplicate `06`).
>    - Replace awkward `teamSeats == true` boolean display strings in Variant/Metadata with clean human-readable badges (`Team Seats: Enabled` / toggle pill).
> 4. **Prevent `Alt` Distance Guide Pill Collisions (`FrameStageCanvas.tsx`)**:
>    - Offset `Alt` pixel distance pills (`24px`) dynamically when colliding with an element's `342×136px` size tooltip (e.g., render size tooltip below element when `Alt` guides are active above/beside) so measurements stay crisp and readable.
> 5. **Fix `1280overlaps=9` UI Chrome Bounding Collisions (`FrameStudioApp.tsx`, `FrameLeftRail.tsx`, `FrameInspectorPanel.tsx`)**:
>    - Audit `sweep_part1_layout.mjs` reported overlaps (`9` at `1280×800`) inside Frame's rails/inspectors so every toolbar button, tab, and quick action has `>= 4px` breathing margin at `1440×900`, `1280×800`, and `900×800`.
>
> ### 2. Missing Features & Subfeatures vs. Figma & Framer (Implement All)
> 1. **Master Components & Instance Propagation (`frameEngine.ts`, `FrameInspectorPanel.tsx`)**:
>    - Allow converting any frame/card/button into a **Master Component (`◇`)**, creating linked **Instances** (`◇`) across screens, overriding per-instance text/icon/state (`Default / Hover / Active / Disabled`) without breaking master layout/radius/token synchronization, and offering **"Reset Instance"** / **"Go to Main Component"**.
> 2. **Scrollable Regions & Sticky Elements in Play Mode (`FramePrototypePlayer.tsx`)**:
>    - Support `overflowY: 'scroll'` on Artboards taller than `852px` (or inner scroll containers) inside `FramePrototypePlayer` + `"Fix position when scrolling"` toggle for mobile bottom navbars and headers (Figma/Framer essential!).
> 3. **Responsive Constraints (`Left/Right/Scale/Center`) + Multi-Property Variable Modes**:
>    - Wire `Tokens (T)` ([FrameTokensDrawer.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/frame/FrameTokensDrawer.tsx)) to **Color & Density Variable Modes** (`Brand Light`, `Brand Dark`, `Compact`) so toggling a token mode live-updates artboard styles and generated Tailwind classes instantly.
> 4. **Interactive Spring Physics & Smart Animate Transitions**:
>    - Upgrade Prototype wire transitions (`Slide Left`, `Push`, `Fade`, plus **`Smart Animate` morph matching named layers** across frames with configurable spring stiffness/damping).
> 5. **Direct Canvas Multi-Select Alignment & Distribution Bar**:
>    - Selecting 2+ child nodes unlocks Align Left/Center/Right/Top/Middle/Bottom and Distribute Horizontally/Vertically in `FrameInspectorPanel`.
>
> ### 3. UI/UX & Dark Mode Polish
> - Keep `Tokens` and `A11y` WCAG 2.2 drawers keyboard-dismissible (`Escape`), contrast-checked in Dark Mode, and integrated cleanly with Tailwind class export (`p-4`, `rounded-[20px]`, `shadow-md`) + React TSX emission.
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`frameEngine.test.ts`): Master-to-Instance propagation preserving text overrides, artboard-level asset slice metadata generation, starter artboard canonical dimensions & unique IDs/labels (`01..06`).
> - Live Playwright Verification:
>   1. Select top-level `Mobile 393×852` artboard → verify `@1x SVG / @2x PNG / @3x WebP` Asset Slicing controls remain visible and export cleanly.
>   2. Drop a comment pin `(1)` → launch `Play Prototype (Cmd+Enter)` → confirm comment pin `(1)` is hidden on Play stage, test scrollable content + `Slide Left` + `Disabled` button guard.
>   3. Hold `Alt` between tight sibling elements → confirm `24px` pill does not overlap `W×H` readout.
>   4. Re-run `sweep_part1_layout.mjs` → confirm `frame` hits `1280overlaps=0` and `consoleErr=0`.
