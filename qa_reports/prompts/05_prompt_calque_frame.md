# V2 Master Engineering Prompt — Studio 5: Calque Frame (`/app/frame`)
**Target Competitor Benchmark**: **Figma** & **Framer**  
**Primary Files**:  
- `src/components/frame/FrameStudioApp.tsx`, `src/components/frame/FrameStageCanvas.tsx`, `src/components/frame/FrameLeftRail.tsx`  
- `src/components/frame/FrameInspectorPanel.tsx`, `src/components/frame/FrameNodeRenderer.tsx`, `src/components/frame/FramePrototypePlayer.tsx`  
- `src/components/frame/FrameTokensDrawer.tsx`, `src/components/frame/FrameAccessibilityPanel.tsx`, `src/utils/frameEngine.ts`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Upgrade **Calque Frame (`/app/frame`)** into a **9.8/10 Figma + Framer** responsive UI design, component system, and interactive prototyping tool. Execute strictly across **Phase A → Phase D** without regressing existing unit suites (`frameEngine.test.ts`).
>
> ---
>
> ## PHASE A: Verified Bugfixes & Micro-UI Polish
>
> ### A1. Critical Bugs & UX Defects to Fix
> 1. **Keep Asset Slicing (`@1x SVG / @2x PNG / @3x WebP`) Always Accessible on Artboard & Empty Selection (`FrameInspectorPanel.tsx`)**:
>    - **Root Bug**: Export slicing controls disappear whenever nothing or a top-level Artboard (`Mobile 393×852`) is selected, working only when clicking inner child layers.
>    - **Exact Fix**: Render **Export & Asset Slicing** persistently whenever an Artboard *or* child layer is selected (and show a **"Batch Export All Exportable Layers"** panel when canvas background is focused), outputting clean `@1x SVG`, `@2x PNG`, and `@3x WebP` blobs.
> 2. **Eliminate Comment Pin `(1)` Bleed Inside Interactive Play Mode (`FramePrototypePlayer.tsx`, `FrameStageCanvas.tsx`)**:
>    - Hide design-review comment pins `(1)`, selection bounds, and Alt-distance overlays inside `FramePrototypePlayer` by default (adding an explicit `"Comments: Off / On"` header toggle inside Play Mode).
> 3. **Fix Legacy Pre-Seeded Artboards `01–06` & Boolean Metadata (`frameEngine.ts`, `FrameInspectorPanel.tsx`)**:
>    - Normalize pre-seeded starter artboards `01–06` to canonical device sizes (`393×852`, `820×1180`, `1440×900`) with unique non-duplicated numbering (`01`..`06`, no duplicate `06`).
>    - Replace awkward `teamSeats == true` boolean string with crisp formatted UI switches (`Team Seats: Enabled`).
> 4. **Prevent `Alt` Distance Pill & Dimension Tooltip Collision (`FrameStageCanvas.tsx`)**:
>    - Offset `Alt` pixel distance badges (`24px`) away from active element size tooltips (`342×136px`) dynamically so red measurement guides never overlap dimension labels.
> 5. **Fix `1280overlaps=9` UI Chrome Collisions (`FrameStudioApp.tsx`, `FrameLeftRail.tsx`, `FrameInspectorPanel.tsx`)**:
>    - Ensure every button, rail tab, and inspector input at `1280×800`, `1440×900`, and `900×800` has `>= 4px` clearance so automated geometry sweep hits **`1280overlaps=0`**.
>
> ### A2. Small-UI Details & Micro-Interactions ("Figma Feel")
> - **Scrubbable Numeric Inputs**: Dragging left/right on property labels (`Gap`, `Padding`, `X`, `Y`, `W`, `H`, `Radius`, `Opacity`) scrubs numeric values smoothly like Figma.
> - **Layer Eye/Lock Toggles & Drag Reorder (`FrameLeftRail.tsx`)**: Each layer row shows hover Visibility (eye) and Lock icons cleanly, plus drag-to-reorder z-index stack inside its parent frame.
> - **Canvas Context Menu & Shortcuts**: Right-click menu (`Duplicate Cmd+D`, `Create Component Cmd+Alt+K`, `Group Cmd+G`, `Wrap in Auto-Layout Shift+A`, `Bring to Front`, `Copy CSS / Tailwind`), `Shift+2` Zoom-to-Selection, `Arrow`/`Shift+Arrow` (`1px`/`10px`) pixel nudging, and `Escape` cascading deselect/drawer close.
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (Figma + Framer)
> 1. **Master Components & Instance Overrides (`frameEngine.ts`, `FrameInspectorPanel.tsx`)**:
>    - Convert any Card/Button/Nav into a **Master Component (`❖`)**; spawn linked **Instances (`◇`)** across multiple Artboards. Editing master padding, radius, or token color propagates live across all instances while preserving per-instance text, icon, and variant state (`Default / Hover / Active / Disabled`) overrides + **"Reset Overrides"** button!
> 2. **Individual Corner Radii, Typography & Effects Controls (`FrameInspectorPanel.tsx`)**:
>    - Add Expandable **Individual Corner Radius (`TL / TR / BR / BL`)**, **Typography** (`Font Family`, `Weight 400/500/600/700`, `Line Height`, `Letter Spacing`), **Fill / Stroke / Opacity slider**, and **Drop Shadow (`X / Y / Blur / Spread`)** emitting accurate Tailwind utility classes & TSX in `Dev Inspect`.
> 3. **Interactive Scrollable Artboards & Sticky Chrome in Play Mode (`FramePrototypePlayer.tsx`)**:
>    - Artboards taller than device viewport height (`> 852px`) scroll vertically smoothly inside the `393×852` device bezel; child layers toggled **`Fix position while scrolling`** stay pinned (navbars/CTAs) during scroll!
> 4. **Interactive Hover & Pressed State Preview Without Wires (`FramePrototypePlayer.tsx`)**:
>    - Any Component with `Hover` / `Active` variants defined previews hover/press transitions automatically inside Play Mode on mouseover/mousedown, while `Disabled` locks pointer clicks.
> 5. **Align & Distribute Bar + Viewport Rulers (`Shift+R`)**:
>    - Selecting 2+ child nodes reveals Align (`Left/Center/Right/Top/Middle/Bottom`) + `Tidy Up / Distribute`; `Shift+R` toggles horizontal & vertical pixel rulers + draggable guide lines.
> 6. **Smart Animate Transitions & Color/Density Variable Modes (`FrameTokensDrawer.tsx`)**:
>    - Connect `Tokens (T)` variables (`Brand Light`, `Brand Dark`, `Compact Density`) directly to artboard fills/spacing + support **`Smart Animate`** matching layer IDs/names across Prototype wires.
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Pre-Play WCAG + Tailwind Production Readiness Gate (`FrameAccessibilityPanel.tsx`, `FramePrototypePlayer.tsx`)**:
>   - Before sharing a Prototype or exporting React/Tailwind TSX, 1-click **"Audit & Auto-Fix Contrast/Touch Targets"** checks every button for `>= 44×44px` tap target and `>= 4.5:1` contrast (auto-adjusting token values if requested) AND transfers annotated components seamlessly to **Trace** (`Promote to Sketch & Annotate`) or **Plan** (`Create Frontend Tasks`).
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests (`frameEngine.test.ts`)**: Master-to-Instance sync with preserved text overrides, individual corner radius Tailwind codegen (`rounded-tl-[16px]`), sticky scroll offset flags, and canonical starter artboard `01–06` verification.
> - **Playwright E2E Checklist (`http://localhost:3000/app/frame`)**:
>   1. Select `Mobile 393×852` Artboard → verify `@1x SVG / @2x PNG / @3x WebP` Asset Slicing controls render cleanly without picking inner child first.
>   2. Drop comment `(1)` on Frame 1 → press `Cmd+Enter` Play Mode → verify comment `(1)` is hidden, scrollable tall frame scrolls beneath sticky header, `Slide Left` animates cleanly, and `Disabled` button blocks click.
>   3. Edit Master Component button color → verify linked Instance across Frame 2 updates color while retaining custom label text.
>   4. Hold `Alt` between siblings → confirm `0` badge collisions; run `sweep_part1_layout.mjs` → **`1280overlaps=0`**, `0` console errors.
