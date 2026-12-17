# Calque Suite V3 Master UI, Design System & Real-User Usability Benchmark (`20+ Live Competitors`)

Every studio's live UI, typography, component sizing, color/background palette, spacing rhythm, and clickflow simplicity was measured directly across **20+ real competitor benchmarks** (`excalidraw.com`, `tldraw.com`, `sketchpad.app`, `miro.com`, `figma.com`, `design.penpot.app`, `framer.com`, `dbdiagram.io`, `mermaid.live`, `app.eraser.io`, `github.com/orgs/github/projects/4247`, `trello.com`, `linear.app`, `demo.bpmn.io`, `app.diagrams.net`, `flowchart.fun`, `demo.backstage.io`, `s.icepanel.io`, `play.d2lang.com`, `pitch.com`, `gamma.app`, `slides.com`, `demo.hellonotion.com`, `docs.superhuman.com`) alongside Calque's own `calque_ui_baseline.json` (`1326×946`).

---

## 1. Suite-Wide Design Token Discrepancies Found in Calque Today

Comparing `calque_ui_baseline.json` directly against top SaaS competitors reveals **5 exact visual/ergonomic causes** making Calque feel slightly noisier or less cohesive than Figma/Linear/Excalidraw/Notion:

| Visual Token | **Calque Current (`calque_ui_baseline.json`)** | **Top Competitor Consensus (`Excalidraw / tldraw / Linear / IcePanel / Notion`)** | **V3 Target Standardise Rule** |
| :--- | :--- | :--- | :--- |
| **Header & Toolbar Heights** | Workspace `65px`, Studios `56px`, Schema `43px` tabs + `28px` btns (`h=28/32/36/40/43/44px` mixed!) | Strictly **`44–48px`** single-row topbar (`Notion 44px`, `Eraser 47px`, `Gamma 49px`, `Miro 48px` pills), uniform **`28px` or `32px`** compact action buttons (`IcePanel 32px`, `Linear/Notion 28px`) | Lock ALL 9 studio topbars to **`48px`** (`52px` max Workspace), primary header buttons **`32px`**, segmented mode tabs **`28px`** (`radius: 6–8px`) |
| **Border Radius Drift** | Mixed **`0px`, `6px`, `7px`, `8px`, `11px`, `16px`, `24px`, `50px`** in adjacent controls (`Workspace` has `11px` + `50px` pills beside `6px` inputs!) | Strict 3-tier radius scale (`Linear 8px`, `Miro 4 / 8 / 12 / 20px`, `Excalidraw 4 / 8px`, `tldraw 8 / 9 / 11px`) | Enforce strict 4-token scale across all 9 apps: **Chips/Swatches `4px`**, **Buttons/Inputs `8px`**, **Floating Panels/Modals `12px`**, **Artboards/Cards `16px`** (pill CTAs only for marketing) |
| **Typography & Hierarchy** | Root `16px / 24px` (`line-height: 1.5`), mixed `11px`, `11.5px`, `12px`, `12.5px`, `13px`, `16px` button labels inside same header (`ATLAS 12px` next to `Map 11.5px`!) | Strict **`12px` (`500` weight)** UI chrome labels + **`11px`** keycaps/badges (`tldraw`, `Excalidraw`, `IcePanel`, `Linear`); `13–14px` titles/nav (`Miro`, `Notion`) | Standardize UI chrome across ALL 9 studios to **`12px` (`font-weight: 500`, `line-height: 1.4`)**, micro badges/shortcuts **`11px` (`mono`)**, panel headers **`13px` (`600`)** |
| **Surface & Canvas Politeness** | Pure stark `#ffffff` Light canvas next to `#0e0e10` Dark (`bg` `#ffffff`, `border` `#e6e6e6`) | Warm paper or ultra-soft off-white reducing glare (`tldraw #f9fafb`, `Miro #FAFASC`, `Pitch #FCFCFD`, `Flowchart.fun #FAFAFA`, `Coda #FAF8F5`) + soft slate Dark (`tldraw #101011`, `Miro #232321`, `Mermaid #13141f`, `Pitch #0D0E13`) | Keep Paper White option while setting default calm canvas surfaces (`#FBFBFA` / `#F9FAFB` Light, `#111215` / `#101011` Dark) with subtle dot/grid opacity and multi-stop ambient shadows (`0 2px 8px rgba(0,0,0,0.06)`) |
| **Progressive Disclosure vs Permanent Clutter** | Heavy multi-button headers (8–10 visible pills in Frame/Atlas/Deck topbar) & buried flyout controls (`MagicSortPopover` inside Sticky tool, Asset Slicing hidden on Artboards) | **Canvas occupies 85–98%**: only show selection properties when selected (`Excalidraw`, `Camunda Context Pad`), keep topbar utility <= 4 items, use contextual floating micro-pills (`tldraw`, `Sketchpad`, `Eraser`) | Put primary workflows directly where the eye is (**SelectionQuickBar** for multi-sticky sort, **Context Pad** on Flow BPMN clicks, **inline edge bar** on Schema arrows, **32px** topbar actions) |

---

## 2. Directory of All Studio Benchmarks & Master Upgrade Prompts

### A. Visual / Pixel / UX Benchmarks (`qa_reports/v3_ui_audit/`)
1. [01_trace_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/01_trace_ui_benchmark.md) — **Excalidraw, tldraw, Sketchpad**
2. [02_huddle_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/02_huddle_ui_benchmark.md) — **Miro, FigJam, Conceptboard/Mural**
3. [03_schema_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/03_schema_ui_benchmark.md) — **dbdiagram.io, Mermaid Live, Eraser.io**
4. [04_plan_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/04_plan_ui_benchmark.md) — **GitHub Projects v2, Trello, Linear**
5. [05_frame_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/05_frame_ui_benchmark.md) — **Figma, Penpot, Framer**
6. [06_flow_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/06_flow_ui_benchmark.md) — **Camunda `demo.bpmn.io`, diagrams.net, Flowchart.fun (+ Lucidchart gate)**
7. [07_atlas_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/07_atlas_ui_benchmark.md) — **Spotify Backstage, IcePanel (`s.icepanel.io`), D2 Playground**
8. [08_deck_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/08_deck_ui_benchmark.md) — **Pitch, Gamma, Slides.com**
9. [09_workspace_ui_benchmark.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/09_workspace_ui_benchmark.md) — **Notion Enterprise, Coda / Superhuman Docs, Miro Enterprise**

### B. Copy-Paste AI Studio Engineering Prompts (`qa_reports/prompts/`)
See [00_MASTER_PROMPT_INDEX.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/00_MASTER_PROMPT_INDEX.md) for Prompts `01`–`09`.

---

## 3. Authenticated Edit-Mode Targets (If Deeper Inspector Captures Are Desired Later)
Several SaaS benchmarks expose public viewers/demos publicly (audited above cleanly), while locking full **creator edit-mode right inspectors** behind auth:
- **Figma Design / FigJam Edit Mode**: `https://www.figma.com/login`
- **Miro Edit Mode**: `https://miro.com/login/`
- **Penpot Edit Mode**: `https://design.penpot.app/?screen=auth-login`
- **Framer Canvas**: `https://framer.com/login`
- **Linear App**: `https://linear.app/login`
- **Pitch Editor**: `https://auth.pitch.com/login`
- **Notion / Coda Editor**: `https://www.notion.com/login` & `https://docs.superhuman.com/v1/mediator/initiate`
- **Lucidchart**: `https://lucid.app/users/login`
