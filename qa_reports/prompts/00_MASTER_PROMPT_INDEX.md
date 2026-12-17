# Calque Studio Suite — V2 Ultra-Complete Competitor-Parity Prompts (Master Index)

Every prompt below targets **paid-SaaS 9.8/10 quality** against **20+ live audited industry competitors** (full pixel, font, radius, color, shadow & usability measurements are documented in [00_v3_DESIGN_SYSTEM_AND_UX_MASTER.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/v3_ui_audit/00_v3_DESIGN_SYSTEM_AND_UX_MASTER.md)).  
Prompts **2 through 9** are structured into **4 strict execution phases** (**Phase A**: Verified Bugs & Micro-UI Polish → **Phase B**: Complete Bare-Minimum Competitor Parity → **Phase C**: "Above the Competition" Unified-Suite Moat → **Phase D**: Hard Unit & Playwright Verification Gates), while Prompt **1 (Trace)** covers Trace's core bugfixes, exports, and UX reworks.

> **Critical Execution Rule for AI Studio**:  
> Run **ONE studio prompt per AI Studio session** (never merge multiple studios into one huge prompt). After each studio finishes:
> 1. Run `npx tsc --noEmit`, `npx tsx --test src/utils/*.test.ts`, and `npm run build`.
> 2. Verify every Phase D Playwright scenario live against `http://localhost:3000`.
> 3. Commit & push cleanly to `origin/main` before starting the next studio.

| # | Studio / Area | Competitors Benchmarked | Version | Prompt File | Core Focus |
| :-: | :--- | :--- | :---: | :--- | :--- |
| **1** | **Calque Trace** (`/app/sketch`) | Excalidraw & tldraw | V1 | [01_prompt_calque_trace.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/01_prompt_calque_trace.md) | Wireframe `<iframe>` preview & inline Input edit, pinned Library, Circle/Washi/Elbow export parity, Cobalt Dark, SVG scene round-trip |
| **2** | **Calque Huddle** (`/app/workshop`) | FigJam & Miro | **V2** | [02_prompt_calque_huddle.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/02_prompt_calque_huddle.md) | Unified `SelectionQuickBar` sorting, Blind Vote secrecy, wide-sticky 2×2 Matrix, draggable 1–5 Alignment tokens, FigJam High-Five + `+` spawn, Top-Voted → Plan bridge |
| **3** | **Calque Schema** (`/app/architect`) | Eraser.io & dbdiagram.io | **V2** | [03_prompt_calque_schema.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/03_prompt_calque_schema.md) | FK Crow's Foot direction, clickable canvas edges, nullable Prisma `@relation?`, `aws_subnet` HCL, `#pci` chip layout, C4 breadcrumbs, `ALTER TABLE` Schema Diff, Column Lineage |
| **4** | **Calque Plan** (`/app/plan`) | Linear & Jira Product Discovery | **V2** | [04_prompt_calque_plan.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/04_prompt_calque_plan.md) | Timeline edge resize (`stopPropagation()`), filter-reactive totals, `1280px` Kanban fit, inline Table cell editing, `J/K/X/P` triage, Dependency Cascade, Plan → Atlas blocker link |
| **5** | **Calque Frame** (`/app/frame`) | Figma & Framer | **V2** | [05_prompt_calque_frame.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/05_prompt_calque_frame.md) | Artboard Asset Slicing, clean Play Mode (hide comments + scrollable frames + sticky chrome), Master Components & Overrides, individual corner radii/typography, `1280overlaps=0` |
| **6** | **Calque Flow** (`/app/flow`) | Lucidchart & Camunda Modeler | **V2** | [06_prompt_calque_flow.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/06_prompt_calque_flow.md) | Standard circular BPMN events, real `ORPHAN_NODE` `Auto-Fix`, deadlock loop lint, dockable Boundary Events, Camunda wrench menu, interactive DMN simulator, Flow → Schema/Atlas bridge |
| **7** | **Calque Atlas** (`/app/atlas`) | Spotify Backstage & IcePanel | **V2** | [07_prompt_calque_atlas.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/07_prompt_calque_atlas.md) | Context-aware SRE `Topology 8` UX, structured numeric SLO breach thresholds, Topology Zoom/Pan, Backstage `catalog-info.yaml` round-trip, Readiness Scorecards, Incident → Deck/Plan |
| **8** | **Calque Deck** (`/app/deck`, `/deck-live/:id`, `/room/:id`) | Pitch & Gamma | **V2** | [08_prompt_calque_deck.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/08_prompt_calque_deck.md) | Legible Dark Mode Trace portals, stage-clamped Laser (`L`), fresh `/poll` reload persistence, drop-line rail UX, non-destructive layout switching, Presenter Pen markup, native `.pptx` export |
| **9** | **Workspace & Enterprise** (`/workspace`, `/embed/:sceneId`) | Notion Enterprise & Miro Enterprise | **V2** | [09_prompt_workspace_enterprise.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/09_prompt_workspace_enterprise.md) | Strict Open Session `?scene=` 404, Sandbox badges on Cloud/Eraserbot, Per-Board ACLs, `Viewer` Read-Only editor lock, visual `sceneDiff` history checkpoints, SIEM Audit export, `npm install` peer fix |

---

## Global Verification Gate (Mandatory After Every Session)
```powershell
npx tsc --noEmit
npx tsx --test src/utils/*.test.ts
npm run build
```
Run Playwright sweeps confirming **`0` console errors**, **`0` page errors**, **`1280overlaps=0` / `1280offscreenTop=0`**, and Light/Dark WCAG **`>= 4.5:1`** contrast before pushing.
