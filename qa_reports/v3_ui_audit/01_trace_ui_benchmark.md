# V3 Competitor Pixel, Typography & Usability Audit — Studio 1: Calque Trace (`/app/sketch`)

**3 Live Benchmarks Audited**:
1. **Excalidraw** (`https://excalidraw.com` — Light & Dark modes, `1326×946`)
2. **tldraw** (`https://www.tldraw.com` — Light & Dark modes, `1326×946`)
3. **Sketchpad** (`https://sketchpad.app` — Brush/Gradient/Illustrator model, `1532×946`)

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **Excalidraw** | **tldraw** | **Sketchpad** | **Calque Target (`V3`)** |
| :--- | :--- | :--- | :--- | :--- |
| **UI Font Stack** | `Assistant, system-ui, ...` | `Inter, -apple-system, ...` (`400/500/600/700`) | `Source Sans Pro, Arial` | Keep `Inter` (`400/500/600`) with strict **`12px`** UI labels & `11px` keycaps (currently Calque mixes `11px`, `11.5px`, `12px`, `16px`) |
| **Main Tool Dock Size** | Top-center **`542×44px`**, `padding: 4px`, `gap: 4px`, `radius: 8px` | Bottom-center **`438×48px`**, `padding: 0 2px`, `radius: 11px` (`--tl-radius-4`) | Left vertical rail **`50px` wide**, full height | Match Excalidraw crisp floating top-center pill (`44px` height, `4px` padding, `8px` radius, subtle shadow) |
| **Tool Icon Button Size** | **`36×36px`**, icon `16×16px` | **`48×48px`** hitbox, **`40×40px`** inner active pill (`radius: 8px`) | **`49×40px`**, active `scale(1.25)` | Standardize ALL tool buttons at **`36×36px`** (`16px` SVG, `8px` radius) with consistent padding |
| **Active Tool State** | Light: `#e0dfff` bg / `#030064` ink<br>Dark: `#403e6a` bg / `#e0dfff` ink | Light: `#3182ed` bg / `#ffffff` ink<br>Dark: `#4387f4` bg / `#ffffff` ink | `#f4ea57` bg / dark ink | High-contrast tint or pill (`var(--velum-accent)` / `var(--velum-on-accent)` with `>= 4.5:1` verified contrast) |
| **Style Inspector Width & Gap** | Left-floating **`195px`** wide, `padding: 12px`, `row-gap: 8px`, `radius: 8px` | Top-right **`148px`** wide (`radius: 9px`, `1px solid #e8e8e8 / #33333d` dividers) | `226px` cascading drawers (`+226px` popover = `530px` occluded!) | Use **Excalidraw's compact `196px` progressive single drawer** (`padding: 12px`, `gap: 8px`, `radius: 8px`) — NEVER cascade 2–3 `226px` panels horizontally |
| **Swatch Grid & Radius** | `5` top-picks (**`22×22px`**, `radius: 4px`, `5px` gap) + `26×26` trigger → popover `184px` (`30×30px`, `4px` gap, `Q–B` hotkeys + `5` shade steps) | `4×3` circular dots (`40×40px` hit, `36px` pitch) — unified stroke + adaptive semi/solid fill! | `9×8` (`72` seamless `23×23px` cells, `0px` gap) + HSL sliders | Offer **Quick Top-Picks (`22×22px`, `radius: 4px`, `6px` gap) + 12-hue adaptive grid** with `5` shade steps on active hue |
| **Zoom & Undo Cluster** | Bottom-left `#ececf4` / `hsl(240,8%,15%)`, **`36×36px`** Undo/Redo/Minimap + **`60×36px`** zoom (`16px` margin) | Docked bottom-left (`60×40` + `40×40`) + floating Actions bar **right above tool dock** (`224×44px`) | Top-right utility stack (`50×40px` buttons, `10px` margin) | Standardize bottom-left `36px` height zoom/undo bar (`16px` margin, `8px` radius, `1px` crisp outline) |
| **Canvas Bg (Light / Dark)** | `#ffffff` / **`#121212`** (auto-inverted hex palettes!) | **`#f9fafb`** / **`#101011`** | Transparent checkerboard (noisy for diagrams) | Support clean Light (`#ffffff` / Warm `#f8f9fa`) + Dark (`#121212` / Blueprint `#0B1220`) **without flipping Dark Mode off on Cobalt!** |
| **Selection Halo Color** | `#6965db` (Light) / `#b4b0ff` (Dark) | `#3182ed` + fill `#1f8fff3d` / `#2495ff33` | Thin gray box + floating 3-btn action pill | Keep crisp `#6965db`/`#c5b0f4` selection box + Sketchpad-style floating compact micro-pill (`Duplicate`, `Styles`, `Delete`) |
| **Toolbar Box Shadow** | `0 0 1px rgba(0,0,0,.17), 0 0 3px rgba(0,0,0,.08), 0 7px 14px rgba(0,0,0,.05)` | Light: `0 0 2px #00000029, 0 2px 3px #0000003d, 0 2px 6px #0000001a, inset 0 0 0 1px #fff` | `2px 2px 5px rgba(0,0,0,.33)` | Use Excalidraw's subtle layered hairline elevation (`0 0 1px rgba(0,0,0,.15), 0 6px 16px rgba(0,0,0,.07)`) |

---

## 2. Exact Light → Dark Adaptive Color Swatches (Copy Straight Into Trace Engine)

Adopted from Excalidraw & tldraw so shapes stay equally readable in Dark Mode without manual re-coloring:
- **Canvas Surfaces (Light → Dark)**:
  - Paper White: `#ffffff` → `#121212`
  - Soft Off-White: `#f8f9fa` → `#161718`
  - Blueprint Tint (`Cobalt`): `#f4f7fc` → **`#0b1220`** *(Fixes Calque's Light-mode reset bug!)*
  - Warm Cream: `#fffce8` → `#181604`
- **Stroke Swatches (Light → Dark)**:
  - Ink Black: `#1e1e1e` → `#e2e8f0`
  - Crimson: `#e03131` → `#ff8383`
  - Forest: `#2f9e44` → `#4ade80`
  - Cobalt: `#1971c2` → `#60a5fa`
  - Amber: `#f08c00` → `#fbbf24`
  - Violet: `#6741d9` → `#c5b0f4`
- **Fill Swatches (Light → Dark)**:
  - Red: `#ffc9c9` → `#5a2c2c` | Green: `#b2f2bb` → `#043b0c` | Blue: `#a5d8ff` → `#154162` | Yellow: `#ffec99` → `#362600` | Violet: `#d0bfff` → `#4a3b72`

---

## 3. Usability, Simplicity & New Features to Add to Calque Trace V3

1. **Progressive Inspector Disclosure (Excalidraw Pattern)**: Hide `Fill Pattern` (`Hachure / Cross-Hatch / Solid`) whenever Fill = `Transparent`, expanding cleanly only when a color fill is selected—cutting visual noise by ~20%.
2. **1-Click Adaptive Harmony Mode (tldraw Pattern)**: Add an `"Auto-Harmony Fill"` toggle alongside custom stroke+fill pickers so picking Blue/Violet/Amber automatically generates readable contrast tint fills like tldraw (`1` click instead of `3`).
3. **Inline Canvas Selection Pill (Sketchpad Pattern)**: Show a compact 3–4 button floating micro-pill directly above/below any selected wireframe/shape (`Edit Text`, `Mask/Style`, `Duplicate`, `Delete`) so common edits happen right where your eyes already are.
4. **Non-Closing Pinned Library + Drag-Drop (`L`)**: Keep `StencilLibraryDrawer` pinnable while placing multiple `UI Wireframe Kit` items cleanly at cursor `(x, y)` or auto-offset grid (zero stacking at `(402, 355)`).
5. **Inline Bound Text Editing for Wireframe `Input` + Working Live `<iframe>` Preview + Export Parity**: Fix double-click spawning detached text, ensure `WireframeCodeExportModal` renders non-blank HTML/Tailwind live preview, and unify SVG/PNG export parity on Circle Masks, Washi Tape, and Elbow Connectors + lossless `<metadata>` SVG re-import.

---

## 4. Saved Competitor Screenshots
- **Excalidraw**: `C:\Users\dextop\.gemini\antigravity\brain\b82ca55c-7baa-4855-974d-f42777d0f244\browser_sandbox\screenshots\step_4_shot_1.png`, `step_6_shot_1.png`, `step_10_shot_1.png`, `step_12_shot_1.png`, `step_12_shot_2.png`, `step_14_shot_1.png`, `step_14_shot_2.png`, `step_16_shot_1.png`, `step_18_shot_1.png`
- **tldraw**: `...\step_28_shot_1.png`, `step_32_shot_1.png`, `step_32_shot_2.png`, `step_32_shot_3.png`, `step_40_shot_1.png`, `step_42_shot_1.png`, `step_49_shot_1.png`, `step_58.png`
- **Sketchpad**: `...\step_86_shot_1.png`, `step_88_shot_1.png`, `step_90_shot_1.png`, `step_90_shot_2.png`, `step_97.png`, `step_107_shot_1.png`, `step_115.png`, `step_115_shot_1.png`, `step_122_shot_1.png`
