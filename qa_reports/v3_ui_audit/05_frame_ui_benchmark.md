# V3 Competitor Pixel, Typography & Usability Audit — Studio 5: Calque Frame (`/app/frame`)

**3 Benchmarks Audited**:
1. **Figma Design** (`figma.com/community/file/...` interactive Community canvas + `figma.com/login` gate)
2. **Penpot** (`penpot.app` + `design.penpot.app/?screen=auth-login` dark-mode studio layout architecture)
3. **Framer** (`framer.com/design/`, `.framer.website` template previews + `framer.com/login` gate)

*(Note: Full edit-mode right-hand Property Inspector measurements across Figma, Penpot, and Framer require authenticated sessions at `figma.com/login`, `design.penpot.app`, and `framer.com/login`.)*

---

## 1. Visual Architecture & UX Findings (From Live Previews & Figma CSS/Fonts)

| Dimension | **Figma Community / Editor** | **Penpot Workspace Reference** | **Framer** | **Calque Frame Baseline (`1326×946`) & `V3` Target** |
| :--- | :--- | :--- | :--- | :--- |
| **Typography** | `Figma Sans`, `Inter`, `Roboto Mono` (`11–12px` compact property labels) | Crisp monospace numeric inputs (`X/Y/W/H`) + condensed uppercase rail tabs (`LAYERS \| ASSETS`) | Clean `Inter` display + UI chrome (`12px` inspector controls) | Calque has `56px` header, `32px` buttons (`8px` radius), `28px` mode pills (`Design 1 \| Prototype 2 \| Dev Inspect 3`), `+ Mobile/Tablet/Desktop` (`72×28`, `11px`, `radius: 7px`) |
| **Workspace Chrome** | Clean canvas-dominant dark/light viewport; floating bottom zoom/page pills (`- / 44% / +`) | Dark `#1E1E1E` outer chrome, left **`LAYERS \| ASSETS`** segmented tabs + `PAGES`, right **`DESIGN \| PROTOTYPE \| INSPECT`** 3-tab inspector with top Align icon bar + `Size Presets` | Top bar + Left Pages/Layers + Right Breakpoint/Spring inspector | Align Calque right inspector (`FrameInspectorPanel`) strictly to **3 tabs (`Design \| Prototype \| Inspect`)**, put Align icons cleanly across top row, and keep **`1280overlaps=0`**! |
| **Play / Preview Mode** | Dark clean stage centered with bottom page switcher pill; **comment pins hidden cleanly during Play** | Shareable interactive presentation flows cleanly separated from edit grid | Clean `.framer.website` live responsive stage with smooth scroll & hover/pressed physics | **Fix comment `(1)` bleed into Play Mode**, add **scrollable artboards + sticky navbars**, and support **interactive Hover/Pressed variants without manual wires**! |
| **Export & Asset Slicing** | Persistent bottom section of Design Inspector regardless of Frame vs Child selection | Export list right in Design sidebar | Component/Asset export inside inspector | **Keep `@1x SVG / @2x PNG / @3x WebP` Asset Slicing persistently visible on Artboard AND empty-selection batch view!** |
| **Design Polish Upgrades** | Scrubbable numeric labels, Individual Corner Radii (`TL/TR/BR/BL`), Master `❖` & Instance `◇` overrides | Flexbox / Grid layout guides + CSS Codegen `INSPECT` | Live responsive breakpoint strips & spring physics (`stiffness/damping`) | Standardize pre-seeded artboards `01–06` (`393×852`, `820×1180`, `1440×900`, no duplicate `06`), fix `teamSeats == true`, offset `Alt` distance badges from `W×H` labels |

---

## 2. Saved Competitor Screenshots & Login URLs
- **Screenshots**: `C:\Users\dextop\.gemini\antigravity\brain\1b36a128-516d-43c4-92c4-64a60d7fc1f3\browser_sandbox\screenshots\step_53.png` (Penpot auth), `step_55.png` (Penpot editor ref), `step_69.png` (Figma gate), `step_71.png` (Figma Community canvas), `step_82.png` (Figma login), `step_88.png` (Framer login).
- **For Deep Edit-Mode Inspector Capture (Optional Next Pass)**: Sign in at `https://www.figma.com/login`, `https://design.penpot.app/?screen=auth-login`, or `https://framer.com/login` on pause.
