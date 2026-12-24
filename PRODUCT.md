# Calque (`velumpro`) — Product Definition (`PRODUCT.md`)

## 1. Product Thesis
**Calque** is a local-first, offline-capable spatial collaboration, architecture, and technical diagramming SaaS suite built for speed, data ownership, and engineering depth. It pairs tactile Excalidraw-speed freehand sketching with bidirectional diagram-as-code, structured asset models, RFC proposals, and live workspaces — backed by an instant browser IndexedDB v2 vault (`velum_offline_vault_v2`) with optional Firebase Cloud workspace sync and multi-provider AI assist.

---

## 2. Target Personas
1. **Software, Cloud & Solutions Architects** (*Primary: Schema, Flow, Atlas*)
   - Design AWS/GCP/Azure/K8s/C4 system topologies, ERDs, and BPMN 2.0 swimlanes.
   - Author RFC proposals and architecture decision records (ADRs) side-by-side with live diagrams, bidirectional Mermaid/DSL/SQL DDL sync, governance linting, and asset inventory models.
2. **Product Engineers & UI Designers** (*Primary: Trace, Frame*)
   - Sketch low-friction wireframes, assemble responsive device artboards (`browser`, `laptop`, `phone`, `tablet`, `terminal`), wire interactive prototype noodles, and inspect/export clean React + Tailwind code.
3. **Engineering Leads, PMs & Facilitators** (*Primary: Huddle, Plan, Deck*)
   - Run sprint retros, blind brainstorms, dot-voting, Gantt/Kanban delivery roadmaps, PI dependency tracking, and live interactive board presentations (`/deck-live/:id`, `/room/:id`, `/embed/:id`).

---

## 3. Suite Architecture — The 8 Specialized Studios
Calque unifies 8 specialized studios under one workspace, vault, and command palette (`src/utils/subAppEngine.ts`, `src/utils/suiteRouting.ts`):

| # | Studio | Route Slug | Category | Core Job & Capabilities |
|---|---|---|---|---|
| 01 | **Calque Trace** (`sketch`) | `/app/sketch`, `/sketch` | Create & Design | Freehand ink, hachure textures, wireframes, storyboards, custom palettes, component libraries, canvas comments |
| 02 | **Calque Huddle** (`workshop`) | `/app/workshop`, `/workshop` | Align & Plan | Sticky notes, sprint retros, 2×2 matrices, countdown timer, blind brainstorm, dot-voting, live room sessions |
| 03 | **Calque Schema** (`architect`) | `/app/architect`, `/architect` | Engineer & Operate | C4/Cloud/ERD maps, `.schema-eraser-studio` monochrome chrome, live asset models, RFC proposals, reviews, DSL/Mermaid/SQL sync, ADRs |
| 04 | **Calque Plan** (`plan`) | `/app/plan`, `/plan` | Align & Plan | Gantt roadmaps, Kanban sprint boards, PI dependency grids, structured tables, issue tracker sync |
| 05 | **Calque Frame** (`frame`) | `/app/frame`, `/frame` | Create & Design | Responsive UI artboards, auto-layout components, clickable prototype noodles, preview player, React/Tailwind Dev Inspect |
| 06 | **Calque Flow** (`flow`) | `/app/flow`, `/flow` | Engineer & Operate | BPMN 2.0 swimlanes, deterministic graph linting, cycle-time bottleneck simulation, SOP generation |
| 07 | **Calque Atlas** (`atlas`) | `/app/atlas`, `/atlas` | Create & Design | Keyboard-first radial mind maps, org trees, linear outlines, Markdown sidecar notes, weighted decision matrices |
| 08 | **Calque Deck** (`deck`) | `/app/deck`, `/deck` | Align & Plan | Live-portal slides embedding zoomable Calque boards, presenter notes, live polls, async walkthroughs |

---

## 4. Core Daily Workflows & Routes
1. **Workspace Home (`/app/home` & `/workspace`)**:
   - Resume recent files, starred boards, and technical RFC specs; inspect active projects; launch any of the 8 studios or starter templates; jump anywhere with `Cmd+K`.
2. **Files, Folders & Projects (`/app/files`, `/app/folders/:id`, `/app/projects`, `/app/projects/:id`)**:
   - Search, filter by studio/tag/status, sort, bulk-manage, inspect metadata in a slide-over drawer, organize into hierarchical folders with folder-level AI context, and group cross-studio deliverables into Project Spaces with shared Project Memory.
3. **AI Workspace (`/app/ai`)**:
   - Run topology-aware AI diagram generation and spec synthesis across projects/folders using BYOK or server-configured providers (`Gemini`, `OpenAI`, `Anthropic`), with ghost-preview diffing before applying changes.
4. **Split Spec + Diagram Authoring (`/app/files/:id`, `/app/files/:id/document`, `/app/files/:id/canvas`)**:
   - Author Markdown technical documents alongside interactive diagrams, run verification/linting, manage local history checkpoints, export PNG/SVG/JSON/Mermaid/React, and share read-only/embed links (`/embed/:id`, `/deck-live/:id`, `/room/:id`).
5. **Knowledge, Styles & Governance (`/app/templates`, `/app/library`, `/app/styles`, `/app/integrations`, `/app/settings`)**:
   - Manage reusable canvas templates, 8-pack icon/stencil libraries, workspace visual styles, Git/issue integrations, workspace policies, and full offline vault backup/restore (`.calque-vault.json`).

---

## 5. Data Ownership, Auth & Sync Model
- **Local-First Immediate Boot**: Works instantaneously in guest/offline mode using IndexedDB v2 (`velum_offline_vault_v2`) with zero sign-in wall.
- **Optional Firebase Cloud Sync**: Authenticated users sync workspace scenes, folders, libraries, governance policies, and team seats via Express API + Firebase Auth/Firestore.
- **Integrity Guarantees**: All 5 UI states (Populated, Matched Skeleton, Empty + 1-click CTA, Recoverable Error + Retry, Pending/Toast) apply uniformly whether operating offline against IndexedDB or synced with cloud endpoints.

---

## 6. Permanent Feature Workflow (Step 6)
Future features are delivered through **`/grill-me` -> `/plan` -> `/swarm` -> `/learn` (`learn-taste`)** as documented in `AGENTS.md`.
