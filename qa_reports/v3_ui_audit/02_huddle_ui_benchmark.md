# V3 Competitor Pixel, Typography & Usability Audit — Studio 2: Calque Huddle (`/app/workshop`)

**Live Benchmarks Audited**:
1. **Miro** (`https://miro.com/app/board/uXjVKcPEb_Q=/` via Miroverse, `1532×946` + full Miro Design System CSS tokens)
2. **FigJam** (`https://www.figma.com/board/...` via `figma.com/figjam/`, `1532×946`)
3. **Conceptboard / Mural** *(Login-gated at `app.conceptboard.com/login` & `app.mural.co/signin`; `Excalidraw`/`tldraw` collaboration patterns cross-referenced)*

*(Note: Edit-mode Miro / FigJam property inspectors require user login at `miro.com/login` and `figma.com/login`.)*

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **Miro** | **FigJam** | **Calque Huddle Baseline & `V3` Target** |
| :--- | :--- | :--- | :--- |
| **UI Fonts** | `--fonts-body: Noto Sans, OpenSans...`; `--fonts-heading: Roobert PRO` (`10px`, `12px`, `14px`, `16px`) | `Figma Sans`, `Inter`, `Whyte`, `Apercu`, `Roboto Mono` (`Figma Mono`) | `Inter` body (`12px` labels, `14px` headers) + `Excalifont` handwritten notes |
| **Perimeter Floating Pills** | **`48px`** pill height/width, **`8px` viewport gutter** (`x=8, y=8`), `40×40px` inner icon buttons (`4px` internal padding) | **`32px`** top/corner pills (`y=20`, `20px` inset); **`48px`** bottom tactile creation dock (`y=886`) | Align `WorkshopBoardShell` left dock to **`48px`** width (`40×40px` icons, `4px` inner pad, `8px` edge inset) & topbar pills to `32px`! |
| **Sticky Note Stack Affordance** | Minimal uniform `48px` monochrome left dock icon | **Oversized tactile sticky stack (`64×40px`) protruding above `48px` bottom dock** + marker tip visual cue! | Add FigJam-style quick-color **tactile Sticky pill** (`Warm Coral`, `Sunny Yellow`, `Mint`, `Sky`) cleanly surfaced in dock/flyout |
| **Spacing Scale (`--space-*`)** | Strict scale: `2 / 4 / 8 / 12 / 16 / 24 / 28 / 32 / 40 / 48px` | `4 / 8 / 12 / 20px` outer margin | Enforce strict `4/8px` grid across Huddle dock, `SelectionQuickBar`, Timer pill, & Alignment Scale |
| **Border Radii (`--radii-*`)** | Button `8px`, Card `20px`, Panel `12px`, Round `999px` | Compact `6px` pills, `12px` dock, `4–6px` sticky notes | Toolbar containers `12px`, buttons `8px`, cards/frames `16–20px` |
| **Section / Frame Pastel Fills** | Light square-grid canvas `#FAFASC` / `#F2F2F2`; Dark `--colors-background-surface-secondary: #2D2D2B`, `--colors-background-layout: #232321`, Primary `#3859FF` | Soft dot-grid `#F5F5F5` + Section tints `#F8F3FF` (purple), `#FFF7ED` (amber), `#F0F9FF` (blue), `#F0FDF4` (green) + `1px` hairlines | Adopt **FigJam's crisp translucent pastel section washes (`1px` border)** + **Miro's `#232321` / `#2D2D2B` calm charcoal Dark Mode** (`#dceeb1` Calque lime accent + `#0a0a0b` text) |
| **Elevation Shadows** | `0 2px 4px #22242814` (sm), `0 2px 8px #2224281f` (md), `0 6px 16px #2224281f` (lg) | Soft ambient card/sticky shadows | Use subtle multi-stop ambient shadow hierarchy so white pills stand cleanly off dot grids |
| **Right Frames Drawer** | **`340×824px`** floating right drawer (`x=1184, y=64`) w/ thumbnails | Top-left Page/Outline switcher | Add Miro-style **Jump-to-Frame Drawer** (`280–320px`) with live frame thumbnails + Presentation Step ordering |

---

## 2. Usability, Simplicity & Feature Takeaways for Calque Huddle V3

1. **Separating Utility Chrome (`32px` top) from Tactile Creation (`48px` dock)**:
   - FigJam's **32px corner chrome + 48px bottom tactile dock** leaves >90% of the viewport pure open canvas and draws the user's hand directly to Sticky Notes, Sections, and Stamps.
2. **Unified `SelectionQuickBar` Replacing Fragmented Flyouts**:
   - Move **`Sort by Tag` (`#frontend`, `#database`)**, `By Color`, `By Author`, `By Votes`, and `Cluster by Theme` **directly onto `SelectionQuickBar`** whenever >=2 stickies are selected (eliminating the split between Sticky flyout `MagicSortPopover` and `SelectionQuickBar`).
3. **Hardened Blind Voting + Wide Sticky Containment**:
   - Mask aggregate `+1 Vote · N` indicators completely while Blind Mode is active; use center-point + >=50% overlap in `2×2 Matrix` so wide stickies (`320px`) increment `Major Bets` accurately; give 1–5 Alignment Scale true draggable numbered tokens without histogram/header overlap.
4. **Huddle → Plan Bridge**: Add 1-click **"Send Top-Voted / Major Bets to Calque Plan"** directly on Matrix & Voting Leaderboard headers.

---

## 3. Saved Competitor Screenshots
- **Miro**: `C:\Users\dextop\.gemini\antigravity\brain\1b36a128-516d-43c4-92c4-64a60d7fc1f3\browser_sandbox\screenshots\step_22.png`, `step_26.png`
- **FigJam**: `...\step_39.png`, `step_41_shot_1_figjam_signup_gate.png`
- **Conceptboard Auth Gate**: `...\step_45.png`
- **Studio 5 Reference Gates/Previews (`Penpot`, `Figma`, `Framer`)**: `...\step_53.png`, `step_55.png`, `step_69.png`, `step_71.png`, `step_82.png`, `step_88.png`
