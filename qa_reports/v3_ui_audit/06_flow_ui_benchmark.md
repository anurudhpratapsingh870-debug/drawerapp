# V3 Competitor Pixel, Typography & Usability Audit — Studio 6: Calque Flow (`/app/flow`)

**3 Live Benchmarks Audited**:
1. **Camunda / `bpmn-js`** (`https://demo.bpmn.io` — strict BPMN 2.0 direct-manipulation canvas)
2. **diagrams.net / draw.io** (`https://app.diagrams.net/?splash=0` — Fusion UI v32.8.8 general flowchart + BPMN 2.0 stencils)
3. **Flowchart Fun** (`https://flowchart.fun` — text-outline-first Cytoscape auto-layout + global theme IDE, `1532×946`)
*(Also checked `https://lucid.app` → blocks on `/users/login` + reCAPTCHA modal; login needed if deep Lucidchart audit is desired later.)*

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **Camunda (`demo.bpmn.io`)** | **diagrams.net (`Fusion v32.8`)** | **Flowchart Fun** | **Calque Flow Baseline & `V3` Target** |
| :--- | :--- | :--- | :--- | :--- |
| **Top Header Height** | **None (`0px`)** — floating top-right `54×48` + bottom-left `174×39` (~98% canvas!) | **`56px`** header + **`248px`** left + **`312px`** right (~61% canvas) | `37px` banner + `41px` nav + `69px` subbar + `734px` left/right split | **`56px`** top bar (`28px` mode tabs `Model 1 \| Lint \| Simulate 3 \| DMN 4 \| RACI 5 \| SOP 6`, `radius: 7px`) |
| **Stencil Palette Width & Tiles** | **`48×703px`** rail (`#FAFAFA`, `border: 1px solid #E0E0E0`, `radius: 2px`), `46×46px` icons | **`248px`** card (`5-col` grid of **`40×40px`** tiles, `4px` gap) | Text-outline editor + right-click `shape ▶` (`21` shapes) & `color ▶` (`8` presets) | Slim `48–56px` left stencil dock + `36–40px` tiles (`4px` gap) to maximize Swimlane canvas room |
| **Context Pad / Floating Bar** | **`72×96px`** (`3-col`, `2px` gap, `24px` pitch) of **`22×22px`** icons (`Append Task/Gateway/End`, **`Change Wrench`**) | Floating pill above selection: **`32×32px`** buttons (`4px` gap) (`Line, Fill, Shape, Text, More`) + 4 directional arrows | Right-click Radix menu + bottom-right **`32×32px`** (`4px` gap) float bar (`Lock Zoom`, `Freeze`, `Align`) | Add **Camunda-style Context Pad (`24px` icons)** adjacent to selected BPMN nodes (`Append Task`, `Append Gateway`, `Wrench Replace`, `Color`)! |
| **BPMN Event Size & Stroke** | **`36×36px` circles** (`r=18`) — Start **`2px`**, Boundary double ring (`r=18/15`, **`1.5px`**), End **`4px`** (`#22242A`) | `50×50pt` stencils (`1pt` outer border, opaque fill) | Uses `Round Rectangle` / `Ellipse` nodes | **Replace wide stadium pills with true `36–40px` circles** (`1.5–2px` Start, concentric double-ring Intermediate, `3–4px` End) |
| **Task Card Size & Border** | **`100×80px`**, `rx=10`, **`2px` `#22242A`**, selection halo `110×90px` (`rx=14`) | `120×80pt`, `~10px` radius, `1px` border (`#DAE8FC / #6C8EBF`) | BG `#FFFFFF`, Border `1.5px #D9DEE8`, Padding `14px`, Text Max Width `160` | Adopt crisp **`2px` borders, `10px` Task corner radius, `120×80px` default Task size** for readable multi-line titles |
| **Gateway Diamond Size** | **`50×50px`**, `2px` `#22242A`, crisp `1px` `X` icon | `50×50pt`, `1px` stroke | `.shape_diamond` via Cytoscape context menu | **`52×52px` symmetrical horizontal diamond** (`2px` stroke) |
| **Swimlane / Pool Header** | **`600×250px`**, `1.5px` stroke, **`30px` vertical header bar**, 2 lanes `570×125px` | `480×360pt` Horizontal Pool (`3` collapsible lanes) | Curly braces `Sales { ... }` auto-sized by Dagre | Keep **`30–36px` crisp rotated Pool header divider**, `1.5px` lane borders, `+ Lane` & `↑/↓` controls |
| **Connector Routing & Labels** | Orthogonal Manhattan with **`5px` rounded corners** (`2px #22242A`) | Orthogonal rounded `~10px` (`1px`) | **`Round Taxi`** (`2px` `#A3ADC2`, target `Vee`, **`0.875em`** edge label) | **`2px` orthogonal routing (`5–6px` corner radius)** + pill-halo branch labels `>= 26px` clear of diamond corners |
| **Typography** | UI: `IBM Plex Sans 14px` · Diagram: **`Arial 12px`** (events `11px`, `lineHeight: 1.2`, `#22242A`) | UI: `Fusion Sans` · Diagram: **`Helvetica 12px`**, `lineHeight: 120%` | UI: `Inter-Variable` · Diagram: **`Satoshi` / `Public Sans` / `Shantell Sans`** (`9` curated!) | Diagram labels **`12px` (`lineHeight: 1.25`)**; expose curated diagram font presets (`Inter`, `Public Sans`, `IBM Plex Sans`, `Shantell Sans`) |
| **Semantic Color Palette** | **6 curated high-contrast pairs**: Default (`#FFF/#22242A`), Blue (`#BBDEFB/#0D4372`), Orange (`#FFE0B2/#6B3C00`), Green (`#C8E6C9/#205022`), Red (`#FFCDD2/#831311`), Purple (`#E1BEE7/#5B176D`) | **8 Quick Styles**: `#DAE8FC/#6C8EBF`, `#D5E8D4/#82B366`, `#FFE6CC/#D79B00`, `#F8CECC/#B85450`, `#E1D5E7/#9673A6` | Background `#FAFAFA`, `8` class colors (`red/orange/yellow/blue/purple/black/white/gray`) + `react-colorful` HSL picker | Standardize **Camunda's 6 semantic stroke+fill pairs** as 1-click swatches on tasks/lanes/events so BPMN diagrams stay crisp & uncluttered! |

---

## 2. Exact Usability & Feature Upgrades to Make Calque Flow Best-in-World

1. **Speed Authoring + Visual Refinement Hybrid (`Flowchart Fun` + `Camunda`)**:
   - Combine **Camunda's `72×96` floating Context Pad (`Append Task / Gateway / End` + `Change Wrench` `300×368px` popup)** on visual clicks *with* **`Flowchart Fun`'s rapid outline / quick-add (`Label: Target` syntax)** in an optional collapsible Quick-Flow drawer (`AI Flow` / Text Outline)!
2. **Real `boundary-snap` + `attachedToRef` Export**:
   - Dragging an `Intermediate Timer` or `Error Boundary` over a Task border highlights the Task edge green (Camunda UX) and docks the `36×36` double-ring onto the Task's corner, auto-following Task moves and exporting valid `attachedToRef` in `.bpmn`.
3. **Working `Lint` (`Auto-Fix Issues` + Deadlock Check)**:
   - Make **`Auto-Fix Issues`** actually connect `ORPHAN_NODE` elements cleanly into the active flow (`0/100 → 90+/100`) and catch isolated `AND ↔ OR` loops missing any exit path to an `End` Event.
4. **Auto-Arrange Layout (`Dagre` / `Layered` `Right/Down` switcher)**:
   - Adopt `Flowchart Fun`'s instant **Auto-Layout Direction (`→ Right` / `↓ Down`) + `Spacing` slider + `Freeze Layout` toggle** so messy multi-lane processes untangle in 1 click!
5. **Cross-Benchmark Export & Interop**: Native `.bpmn` (with `BPMNDiagram` + `attachedToRef` + `messageFlow`), transparent SVG/PNG, Mermaid, and Calque Schema/Atlas bridge.

---

## 3. Saved Competitor Screenshots
- **Camunda (`demo.bpmn.io`)**: `C:\Users\dextop\.gemini\antigravity\brain\69c98aca-08ba-4946-af0d-8e0b5497cede\browser_sandbox\screenshots\step_6_shot_1.png`, `step_8_shot_1.png`, `step_12_shot_1.png`, `step_12_shot_2.png`, `step_18_shot_1.png`, `step_20_shot_1.png`
- **diagrams.net**: `...\step_26_shot_1.png`, `step_30.png`, `step_34_shot_1.png`, `step_36_shot_1.png`, `step_63.png`, `step_75.png`, `step_77.png`
- **flowchart.fun**: `...\step_95.png`, `step_97.png`, `step_102_shot_1_theme_color_picker.png`, `step_104_shot_1_layout_down.png`, `step_104_shot_2_download_modal.png`, `step_106_shot_1_document_tab.png`, `step_106_shot_2_share_dialog.png`, `step_108_shot_1_learn_syntax.png`, `step_110_shot_1_node_context_menu.png`, `step_110_shot_2_examples_dialog.png`, `step_116_shot_1_process_lanes_loaded.png`, `step_120_shot_1_font_picker.png`
- **Lucidchart Login Gate**: `...\step_122_shot_1_lucid_app.png`
