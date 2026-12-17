# Calque Studio Suite — Per-App AI Studio Upgrade Prompts (Master Index)

Every prompt file below is self-contained and ready to copy-paste directly into AI Studio or assign to an engineering agent. Each prompt includes:
1. **Exact Verified Defects & Root Causes** (referencing exact files, components, and functions in `drawerapp`).
2. **Step-by-Step Clickflow & Work-Experience Reworks** (eliminating friction discovered during Round-1 & Round-2 brutal QA).
3. **Complete Missing Features & Subfeatures** (benchmarked against **18 real paid competitors** — 2 per studio).
4. **UI/UX, Dark Mode (`--velum-on-accent`), Responsive (`1440×900`, `1280×800`, `900×800`, `390×844`), & Accessibility Gates**.
5. **Exact Unit Test & Live Playwright Verification Scenarios** required before declaring done.

| # | Studio / Area | Competitors Benchmarked | Prompt File |
| :-: | :--- | :--- | :--- |
| **1** | **Calque Trace** (`/app/sketch`) | Excalidraw & tldraw | [01_prompt_calque_trace.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/01_prompt_calque_trace.md) |
| **2** | **Calque Huddle** (`/app/workshop`) | FigJam & Miro | [02_prompt_calque_huddle.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/02_prompt_calque_huddle.md) |
| **3** | **Calque Schema** (`/app/architect`) | Eraser.io & dbdiagram.io | [03_prompt_calque_schema.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/03_prompt_calque_schema.md) |
| **4** | **Calque Plan** (`/app/plan`) | Linear & Jira Product Discovery | [04_prompt_calque_plan.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/04_prompt_calque_plan.md) |
| **5** | **Calque Frame** (`/app/frame`) | Figma & Framer | [05_prompt_calque_frame.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/05_prompt_calque_frame.md) |
| **6** | **Calque Flow** (`/app/flow`) | Lucidchart & Camunda Modeler | [06_prompt_calque_flow.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/06_prompt_calque_flow.md) |
| **7** | **Calque Atlas** (`/app/atlas`) | Spotify Backstage & IcePanel | [07_prompt_calque_atlas.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/07_prompt_calque_atlas.md) |
| **8** | **Calque Deck** (`/app/deck`, `/deck-live/:id`, `/room/:id`) | Pitch & Gamma | [08_prompt_calque_deck.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/08_prompt_calque_deck.md) |
| **9** | **Workspace & Enterprise** (`/workspace`, `/embed/:sceneId`) | Notion Enterprise & Miro Enterprise | [09_prompt_workspace_enterprise.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/prompts/09_prompt_workspace_enterprise.md) |

---

## Global Verification Gate (Run After Completing Any App Prompt)
```powershell
npx tsc --noEmit
npx tsx --test src/utils/*.test.ts
npm run build
```
And run the live Playwright sweeps against `http://localhost:3000` confirming `0` console errors, `0` page errors, `0` layout overlaps at `1280×800`, and Light/Dark contrast `>= 4.5:1`.
