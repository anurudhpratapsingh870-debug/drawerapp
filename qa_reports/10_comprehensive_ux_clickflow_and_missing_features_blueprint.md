# Calque Studio Suite — Detailed UI Experience, Clickflow Friction, Failure Modes & Missing Features Blueprint (With Real Examples)

- **Scope**: Exhaustive product, UI/UX, clickflow, and engineering gap blueprint across all **9 Calque Studios + Enterprise Platform**, benchmarked against **18 real industry competitors**.
- **Purpose**: Provide AI Studio / engineering teams concrete, reproducible **real examples** showing *how* every studio is presented today, *why* specific clickflows feel clunky or break, and *what exact features* are missing to match paid competitor quality.

---

## Executive Cross-Studio UX Architecture Map

| Studio | Primary Route (vs Marketing) | UI Presentation Pattern | Top Clickflow Bottleneck |
| :--- | :--- | :--- | :--- |
| **1. Trace** | `/app/sketch` *(vs `/sketch`)* | Top-left bar + Top-center floating tool dock + Left `Style` / `Library` drawers | Library (`L`) auto-closes per pick & stacks drops at `(402, 355)` |
| **2. Huddle** | `/app/workshop` *(vs `/workshop`)* | Vertical left dock + `Sticky` flyout + contextual `SelectionQuickBar` | Sorting controls split between `Sticky` flyout (`Sort by Tag`) & Selection bar (`Cluster by Theme`) |
| **3. Schema** | `/app/architect` *(vs `/architect`)* | Dual split-pane (`8`-tab left DSL/Code rail) + Right visual C4/ERD canvas + Bottom pill | Canvas edges cannot be clicked to edit cardinality; must edit DSL text on left |
| **4. Plan** | `/app/plan` *(vs `/plan`)* | 6-tab top switcher + horizontal filter/metrics bar + Task Detail side drawer | Roadmap right-edge resize handle lacks `stopPropagation()`, triggering `move` instead of `resize` |
| **5. Frame** | `/app/frame` *(vs `/frame`)* | Left Artboards/Layers rail + Center stage + Right Inspector + `Tokens` / `A11y` overlays | Asset Slicing UI vanishes when artboard/nothing is selected (`child node` required) |
| **6. Flow** | `/app/flow` *(vs `/flow`)* | Top mode bar + Pools/Swimlanes canvas + Lint & Simulation inspector | Wide stadium event pills vs Camunda circles; `Auto-Fix Issues` leaves `ORPHAN_NODE` untouched |
| **7. Atlas** | `/app/atlas` *(vs `/atlas`)* | 8-mode header tabs (`Mind`–`Topology`) + `Topology 8` canvas + Right SRE Sidecar | Dual mental model (`+ Branch` Mind Map chrome wrapping `Topology 8` SRE catalog) |
| **8. Deck** | `/app/deck`, `/deck-live/:id`, `/room/:id` | Left `draggable` slide rail + 16:9 Stage + Presenter Modal (`Ctrl+P`) | Left-rail drag drop hits narrow borders; Dark Mode Trace portals render dark-on-dark |
| **9. Workspace** | `/workspace`, `/embed/:sceneId` | Persistent left collection rail + Top Action Bar + Grid/List + Team/Spaces/Backups tabs | Simulated `Eraserbot`/`Cloud Scanner` boundary clarity + valid Open Session + bad `?scene=` fallback |

> **Root Navigation Friction (`/studio` vs `/app/studio`)**: Typing `http://localhost:3000/architect` or `/atlas` routes users to marketing pages rather than launching the editor directly unless `/app/` is prefixed. Competitor apps route signed-in / active workspace users directly into the app shell on root workspace URLs.

---

## 1. Calque Trace (`/app/sketch`) — *vs. Excalidraw & tldraw*

### A. How Features Are Presented
- **Top-Left Chrome ([SketchDesignShell.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/shells/SketchDesignShell.tsx#L1226-L1315))**: Navigation back to Workspace, Layers panel toggle, Studio Menu, inline title input, and `Style` button (`strokeColor` swatch + `Sloppiness 0/1/2`).
- **Top-Center Dock (`data-testid="sketch-excalidraw-toolbar"`)**: `Lock`, shapes (`R`, `D`, `O`, `L`, `A`, `C`), `Freehand (P)` (with expandable 5-brush popover: Fineliner, Calligraphy, Highlighter, Marker, Washi Tape + smoothing slider), `Text (T)`, `Image`, `Eraser (E)`.
- **Modals / Overlays**: [TraceReferenceModal.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/sketch/TraceReferenceModal.tsx) (raster tracing overlay), [SmartExportModal.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/SmartExportModal.tsx) (`Ctrl+E`), AI Wireframe-to-Code modal, Library Drawer (`L`).

### B. Real Examples of Clickflow Friction & Breakage

#### Example 1.1: Wireframe Kit Stencil Placement (`M-014` Clickflow)
- **What user does**: Presses `L` (or opens Library) → clicks **`UI Wireframe Kit`** → clicks `Card`, then wants to click `Input` and `Button` right below it.
- **Actual broken/clunky behavior**:
  1. Pressing `Shift+L` fails to toggle the drawer consistently.
  2. Clicking `Card` places the component at fixed `(402, 355)` and **auto-closes the Library drawer**.
  3. Re-opening Library and clicking `Input` & `Button` closes the drawer again after each click and stacks all 3 widgets on top of `(402, 355)`.
- **Expected Competitor Flow (tldraw / Excalidraw)**: Drawer remains pinned/open while drafting, or supports dragging a preview thumbnail directly onto any `(x, y)` drop coordinate on canvas.

#### Example 1.2: Editing Text Inside a Placed Wireframe Input
- **What user does**: Places a Wireframe `Input` (`Email address`), double-clicks inside the input box to change the placeholder text to `"Work Email"`.
- **Actual broken behavior**: Instead of entering inline text edit mode on the Wireframe `Input` element, Trace spawns a **separate unattached text element** sitting visually over the box. Moving the `Input` leaves `"Work Email"` stranded behind.

#### Example 1.3: Wireframe-to-Code Live Preview & Smart Export Discrepancies
- **What user does**: Selects 2 wireframe cards + button → clicks **`AI Wireframe-to-Code`**, or presses **`Ctrl+E`** with a **Circle-Masked Image**, **Washi Tape** stroke, and **Elbow Arrow**.
- **Actual broken behavior**:
  1. Wireframe-to-Code renders valid React + Tailwind JSX in the left pane, but the right live-preview `<iframe>` can mount blank white.
  2. [SmartExportModal.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/SmartExportModal.tsx) preview drops the circular `Circle Mask` clip path (rendering a square image), flattens Washi Tape alpha/texture, and misroutes Elbow connector corners compared to the live canvas.

#### Example 1.4: Switching to `Cobalt Architectural` in Dark Mode
- **What user does**: Switches Trace to **Dark Mode**, opens Canvas Aesthetic Drawer, clicks **`Cobalt Architectural`**.
- **Actual behavior**: `SKETCH_CURATED_PALETTES` configures `cobalt-architectural` with `targetTheme: 'light'` and `canvasBg: '#F4F7FC'` ([sketchMode.test.ts](file:///c:/Users/dextop/Downloads/claque/src/utils/sketchMode.test.ts#L41-L47)), flipping the user's dark workspace back into Light Mode instead of applying a high-contrast dark blueprint slate palette.

### C. Missing Features vs. Excalidraw & tldraw
1. **SVG Scene Metadata Embedding (Excalidraw)**: Exporting SVG does not embed serialized Calque JSON inside `<metadata>` for lossless SVG-to-canvas re-import.
2. **True Dynamic Ink Pressure/Velocity Spline (tldraw)**: Fineliner/Calligraphy strokes lack velocity-sensitive dynamic nib taper.
3. **Drag-and-Drop Library Positioning & Sticky Drawer Toggle**.
4. **Independent Dark-Mode Blueprint Variant (`Cobalt Dark`)**.
5. **Direct On-Canvas Image Crop Drag Handles** without navigating menus.

---

## 2. Calque Huddle (`/app/workshop`) — *vs. FigJam & Miro*

### A. How Features Are Presented
- **Vertical Left Rail ([WorkshopBoardShell.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/shells/WorkshopBoardShell.tsx#L392-L661))**: `Select (V)`, `Templates`, `Text`, `Sticky` *(popover swatch + `Bulk Stickies` + `Magic Sort`)*, `Shapes`, `Arrow`, `Freedraw`, `Frame`, `Widgets` *(Focus Timer, Dot Voting, 2×2 Priority Matrix, 1–5 Alignment Scale, Doc Card, Icebreakers)*, `Stickers/Stamps`, `Comment`, `AI Assist`.
- **Contextual Selection Bar ([SelectionQuickBar.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/SelectionQuickBar.tsx))**: Pops up above active canvas selection with quick actions including `Cluster by Theme` (`sentiment`, line 995).

### B. Real Examples of Clickflow Friction & Breakage

#### Example 2.1: Tag-Based Sticky Sorting vs. `SelectionQuickBar` Split (`M-002` / Huddle 2.2)
- **What user does**: Scatters 6 stickies containing `#frontend` and `#database` tags across the canvas, drags a lasso to select all 6, looks at the floating selection bar, and clicks **`Cluster by Theme`**.
- **Actual clunky/broken behavior**:
  1. Clicking **`Cluster by Theme`** ([SelectionQuickBar.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/SelectionQuickBar.tsx#L995)) executes sentiment clustering, **ignoring `#frontend` and `#database`**.
  2. The actual **`Sort by Tag`** feature ([MagicSortPopover.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/workshop/MagicSortPopover.tsx#L121-L129)) is buried inside the **left `Sticky` creation flyout → `Magic Sort`** instead of appearing right on the multi-selection bar! A workshop facilitator who selects stickies on canvas naturally expects `"Sort by Tag"` in the contextual selection toolbar (Miro/FigJam ergonomics).

#### Example 2.2: Blind Dot-Voting Secrecy Leak
- **What user does**: Facilitator starts Dot-Voting with **3 votes/user** and **Blind Mode = ON**. Participants cast anonymous votes. Before clicking Reveal, a user clicks/selects a sticky note.
- **Actual broken behavior**: The floating selection pill leaks **`+1 Vote · 1`** visually on the selected sticky, exposing vote counts before the facilitator ends voting.

#### Example 2.3: Resized Wide Stickies Failing 2×2 Matrix Counter
- **What user does**: Inserts a **2×2 Priority Matrix** (`Value vs. Complexity`), creates a sticky, widens it slightly (`width ~ 280px`) to fit a longer user story, and drags it into **`Major Bets`**.
- **Actual broken behavior**: While standard compact stickies snap and increment the quadrant counter, widened stickies frequently fail the bounding/quadrant hit check and leave the `"Major Bets (0)"` counter at `0`.

#### Example 2.4: 1-to-5 Team Alignment Scale Friction
- **What user does**: Inserts an **Alignment Scale**, expects to drag numbered avatar tokens (`1..5`) onto position `4` with peers.
- **Actual behavior**: Widget renders clickable rating controls instead of tactile draggable numbered participant tokens, and the live histogram bars collide/overlap with the card header at narrower zoom/widths.

### C. Missing Features vs. FigJam & Miro
1. **Context-Bar `Sort by Tag / Color / Author / Votes`** directly inside `SelectionQuickBar` on multi-sticky selection.
2. **Tactile Draggable Participant Tokens** on Alignment Scales, Bullseye targets, and Dot Voting.
3. **Ephemeral Cursor High-Fives & Reactions (`H` wave)** and FigJam cursor spotlight.
4. **Embedded Live Audio Huddle / Timer Auto-Fade Audio Controls** with Spotify/ambient mixer presets.
5. **Mind Map Auto-Rebalancing** with `Tab`/`Enter` branching directly inside workshop sessions (Miro Smart Mind Maps).

---

## 3. Calque Schema (`/app/architect`) — *vs. Eraser.io & dbdiagram.io*

### A. How Features Are Presented
- **Left Code/Specs Split Pane ([ArchitectDslPanel.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/architect/ArchitectDslPanel.tsx#L53-L575))**: 8 sub-tabs (`dsl`, `sql`, `prisma`, `drizzle`, `terraform`, `drift`, `cost` / BOM, `dict` / Data Dictionary).
- **Right Visual Canvas & Top Overlays ([ArchitectWorkbenchShell.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/shells/ArchitectWorkbenchShell.tsx#L1185-L1280))**: Interactive ERD/C4 canvas, floating Map Filter chips (`#pci`, `#as-is`, tiers), `Blast Radius` bar, `Flow Player` bar, clickable node `ADR-001` badges ([ArchitectAdrDrawer.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/architect/ArchitectAdrDrawer.tsx)), and bottom action toolbar (`Select`, `Connect`, `VPC Zone`, etc.).

### B. Real Examples of Clickflow Friction & Breakage

#### Example 3.1: Backward Crow's Foot Direction (`users.id > orders.userId`)
- **What user types in DSL**:
  ```text
  users.id > orders.userId
  ```
- **Actual broken visual output**: The Crow's Foot (`many` fork) renders attached to the **left `users.id`** primary-key row instead of the **`orders.userId`** foreign-key row (`1:N` points backward vs dbdiagram.io's universal convention).
- **Clickflow follow-up failure**: Trying to click the connector line directly on the canvas to flip `1:N` ↔ `N:1` does **not** select the edge (`connectors are non-selectable on canvas`); user must return to the DSL pane and rewrite text syntax.

#### Example 3.2: Prisma Schema Validation Error on Nullable Foreign Keys (`generatePrismaSchema`)
- **What user models**: `orders` table has a nullable `account_id` (`uuid`, nullable) referencing `accounts.id`.
- **Actual broken export ([schemaEngine.ts:691](file:///c:/Users/dextop/Downloads/claque/src/utils/schemaEngine.ts#L691))**: Exports `account_id String?` paired with a non-optional Prisma relation (`account accounts @relation(...)`), which fails `npx prisma validate` (`Error validating model: Relation field must be optional when foreign key scalar is optional`).

#### Example 3.3: Terraform Export Misclassifying Subnets (`generateTerraformHcl`)
- **What user builds**: Places a `VPC` container enclosing a `Private Subnet` container enclosing an `RDS` node → clicks **Export → Terraform Scaffold (`main.tf`)**.
- **Actual broken export ([schemaEngine.ts:1686](file:///c:/Users/dextop/Downloads/claque/src/utils/schemaEngine.ts#L1686))**: Emits the `Private Subnet` container as an extra `resource "aws_vpc"` block instead of `resource "aws_subnet"` with `vpc_id` linkage.

#### Example 3.4: `#pci` Badge Collision & Missing C4 Breadcrumbs
- **What user does**:
  1. Applies `#pci` tag to an ERD table containing `card_token VARCHAR(32)` → the rendered `#pci` pill overlaps horizontally with `VARCHAR(32)`.
  2. Double-clicks `API Gateway` to drill from `L1 Context` down into `L2 Container` / `L3 Component` → canvas drills down, **with no header breadcrumb (`E-Commerce > API Gateway > Auth Service`)** to climb cleanly back up one level.

### C. Missing Features vs. Eraser.io & dbdiagram.io
1. **Direct Canvas Connector Selection & Inline Cardinality Picker** (`||`, `o|`, `|<`, `o<`).
2. **C4 Drill-Down Breadcrumb Bar** (`Context > Container > Component`).
3. **Interactive SQL Migration Diff Generator** (`Compare v1 vs v2` → `ALTER TABLE ...` migration script, dbdiagram.io parity).
4. **Live Hover PK↔FK Lineage Highlighting** (hovering a column highlights connected columns + edges across tables).
5. **Composite Key Badges, Schema Namespaces (`billing.invoices`), & Inline Enum Blocks**.

---

## 4. Calque Plan (`/app/plan`) — *vs. Linear & Jira Product Discovery*

### A. How Features Are Presented
- **Top Mode Bar ([PlanStudioApp.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/plan/PlanStudioApp.tsx#L966-L1026))**: 6 tabs (`Roadmap 1`, `Kanban 2`, `Dependencies`, `Table`, `Prioritize`, `Insights`), `AI Plan`, Export/Import CSV modal, and `+ New Item`.
- **Filter & Ops Strip**: Live search, Squad / Priority / Owner filters, `By Epic` swimlanes, `Critical Path`, `Triage`, `Ops Hub`, `Metrics Strip`, and `Conflict Banner`.
- **Timeline / Kanban Views ([PlanViews.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/plan/PlanViews.tsx))**: Drag-to-shift schedule bars, milestone countdown flags (`22d left`), WIP over-limit amber banners (`WIP CAP EXCEEDED (5 / 3)`).

### B. Real Examples of Clickflow Friction & Breakage

#### Example 4.1: Timeline Right-Edge Resize Handle Actually Moves the Bar
- **What user does**: Switches to `Roadmap 1`, grabs the right edge drag handle (`title="Drag to resize duration"`, [PlanViews.tsx:589-592](file:///c:/Users/dextop/Downloads/claque/src/components/plan/PlanViews.tsx#L589-L592)) on `"Checkout API v2 (W2–W4)"` to stretch it 2 extra weeks to `W6`.
- **Actual broken behavior**: Line `590` triggers `handleBarPointerDown(e, item, 'resize')` **without calling `e.stopPropagation()`**, so the outer parent bar's `onPointerDown(..., 'move')` fires too—translating the *entire* bar horizontally (`W4–W6`) instead of stretching duration (`W2–W6`)!

#### Example 4.2: Stale Metrics When Multi-Criteria Filtering Is Active
- **What user does**: Selects **Priority = `P0`** and **Assignee = `Alex`** on Kanban (`total = 9 cards`), expecting column counts (`In Progress: 4 -> 1`) and WIP badge (`4/3` -> `1/3`) to reflect matching `P0` work.
- **Actual behavior**: Non-matching cards fade out visually, **but column header totals, WIP overage warnings, and top metrics strip keep displaying unfiltered numbers (`4`, `WIP EXCEEDED`)**.

#### Example 4.3: Tight Card Truncation & `1280px` Overflow
- **What user sees on `1280×800`**:
  1. Compact card `PLN-108` squeezes title text down to **`G...`** beside its metadata pills.
  2. The 5th column (**`Shipped`**) overflows off the right edge of `1280px` screens without compact column responsive flexing.
  3. On `Promote to Calque Deck`, Slide 03 displays accurate live `118 pts`, while sibling static bullet text stays stuck on **`9 items / 77 pts`**.

### C. Missing Features vs. Linear & Jira Product Discovery
1. **Working Timeline Duration Resize (`stopPropagation()` + edge preview)** and dependency cascade auto-shift when dragging a blocker bar later.
2. **Real-Time Two-Way Jira / Linear / GitHub Issue Sync** (with webhook status updates, not one-off CSV files).
3. **Sub-Issues / Parent-Child Expandable Tree Rows** inside Kanban cards and Table view.
4. **Linear-Speed Keyboard Triage & Batch Edit** (`J`/`K` navigate, `X` select, `P` priority, `S` status, `Assign to me`).
5. **Custom JPD Weighted Scoring Formulas & Stakeholder Vote Collection** inside `Prioritize` view.

---

## 5. Calque Frame (`/app/frame`) — *vs. Figma & Framer*

### A. How Features Are Presented
- **Top Chrome ([FrameStudioApp.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/frame/FrameStudioApp.tsx#L948-L1112))**: Cross-studio promote buttons (`Trace`, `Deck`, `Atlas`), 3 mode pills (`Design`, `Prototype`, `Dev Inspect`), `Tokens (T)`, `A11y (A)`, `AI UI`, `Export`, and `Play Prototype (Cmd+Enter)`.
- **Left Rail + Right Inspector ([FrameInspectorPanel.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/frame/FrameInspectorPanel.tsx))**: Artboard list + `+mobile/tablet/desktop` buttons on left; Auto-Layout (`gap`, `padding`), Variant Matrix (`Default/Hover/Active/Disabled`), Tailwind/React TSX box inspector, and Asset Slicing (`@1x SVG`, `@2x PNG`, `@3x WebP`) on right.

### B. Real Examples of Clickflow Friction & Breakage

#### Example 5.1: Hunting for Asset Slicing (`@1x SVG / @2x PNG / @3x WebP`)
- **What user does**: Wants to export a Mobile frame or an empty selection's export slices → clicks artboard `Mobile (393×852)` in the canvas or left rail → looks at the right Inspector.
- **Actual clunky clickflow**: The **Asset Slicing (`@1x/@2x/@3x`)** section disappears whenever an artboard or empty space is selected! It only mounts when an inner child node is clicked directly, forcing designers to guess why export controls vanished.

#### Example 5.2: Comment Pin Bleeding Into Play Mode
- **What user does**: Leaves a review comment pin `(1)` on a button inside Frame 1, then clicks **`Play Prototype (Cmd+Enter)`** for a stakeholder walkthrough.
- **Actual broken visual**: Comment pin **`(1)` stays visible hovering over the live phone frame inside Play Mode**, cluttering the presentation (Figma hides comment pins by default in Presentation view unless toggled).

#### Example 5.3: Starter Board Hygiene, `Alt` Guide Collision & Chrome Overlaps
- Pre-seeded starter artboards `01–06` carry legacy mismatched dimensions plus a duplicate **`06`** frame label, confusing new users comparing them to `+mobile (393×852)` presets.
- Holding **`Alt`** near adjacent children causes the `24px` red spacing badge to overlap the `342×136px` dimension pill.
- Boolean state metadata displays raw code string `teamSeats == true` in inspector copy, and `sweep_part1_layout.mjs` detects `9` UI element bounding overlaps at `1280×800`.

### C. Missing Features vs. Figma & Framer
1. **Master Components with Bi-Directional Instance Overrides**: Editing a master Button padding/color doesn't propagate globally to child instances while keeping text overrides intact.
2. **Vector Path Pen Tool & Boolean Operations** (`Union`, `Subtract`, `Intersect`, `Exclude` for custom icons).
3. **Interactive Scrollable Regions & Sticky Headers** inside Prototype Play Mode (`overflow-y` scrolling within `393×852` device viewports).
4. **Spring Physics Keyframe Motion & Micro-Interactions** (Framer-style spring/stagger transitions beyond `Slide Left` CSS presets).
5. **Batch Frame Export Slicing** directly when an Artboard (not only a child node) is selected.

---

## 6. Calque Flow (`/app/flow`) — *vs. Lucidchart & Camunda Modeler*

### A. How Features Are Presented
- **Top Bar ([FlowStudioApp.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/flow/FlowStudioApp.tsx#L823-L920))**: View mode tabs (including `Lint`), `Heatmap` cycle, `Approvals` governance, `AI Flow`, `Import / Export` (`.bpmn` XML, DMN, RACI, SOP), and `Simulate` (`Token Flow` + `AND Parallel`).
- **Canvas + Bottom Bar**: Horizontal Pools & Swimlanes (`+ Lane`, inline rename, `↑/↓` reorder, `×` delete), `+` mouse connect handles with obstacle-avoiding orthogonal elbows, Gateway diamonds (`X`, `AND`, `OR`), Activity subtypes (`User`, `Service`, `Script`), and bottom Cyclomatic / Hand-offs bar.

### B. Real Examples of Clickflow Friction & Breakage

#### Example 6.1: `Auto-Fix Issues` Reporting 0 Errors Fixed
- **What user does**: Opens **`Lint` (Mode `2`)** when `15 ORPHAN_NODE` errors exist (e.g., `"Timer / SLA is unreachable from any Start Event"`, score `0/100`), clicks **`Auto-Fix Issues`**.
- **Actual broken behavior**: Page re-evaluates to the **exact same `0/100 · 15 Errors`** (`lintBefore === lintAfter`), giving users a primary CTA button that appears to do nothing on `ORPHAN_NODE` errors ([flowEngine.ts:923](file:///c:/Users/dextop/Downloads/claque/src/utils/flowEngine.ts#L923)).

#### Example 6.2: Isolated Infinite Cycle Missed by Validator
- **What user draws**: Connects an `AND` Gateway → Task 1 → `OR` Gateway → back to `AND` Gateway with **zero path reaching an `End` Event**, then clicks `Validate Syntax`.
- **Actual broken behavior**: Linter misses the isolated non-terminating loop (`deadlock/livelock`) cleanly instead of warning `"Cycle has no exit path to End Event"`.

#### Example 6.3: Non-Standard Stadium Event Pills & Long Branch Labels
- **What user sees**: Start, Intermediate Timer, and End Error events render as **wide stadium pill boxes** rather than standardized BPMN circles (`thin` Start, `double-ring` Intermediate, `thick` End), while long gateway exit conditions (`"Order > $50k && Enterprise Tier"`) truncate/overlap nearby nodes.

### C. Missing Features vs. Lucidchart & Camunda Modeler
1. **Standardized Circular BPMN Event Geometry** (36×36px circles with crisp inner trigger icons + Interrupting solid vs Non-Interrupting dashed borders).
2. **Working `ORPHAN_NODE` Auto-Wiring + Cycle-Without-End Detection** in Lint & Auto-Fix.
3. **Interactive DMN 1.3 Decision Table Editor & Evaluator** (input/output rules + hit policy validation UI, beyond export).
4. **Collapsible BPMN Sub-Process / Call Activity Containers** & Boundary Events attached directly onto Task corners (moving automatically with host task).
5. **1-Click Dagre / Hierarchical BPMN Auto-Layout** button to untangle crossing sequence flows.

---

## 7. Calque Atlas (`/app/atlas`) — *vs. Spotify Backstage & IcePanel*

### A. How Features Are Presented
- **8-View Switcher Header ([AtlasStudioApp.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/atlas/AtlasStudioApp.tsx#L88-L814))**: `Mind 1`, `Logic 2`, `Org 3`, `Tree 4`, `Table 5`, `Flow 6`, `Matrix 7`, and **`Topology 8`** ([AtlasTopologyCanvas.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/atlas/AtlasTopologyCanvas.tsx)), paired with `Depth L1/L2/All`, `Zen`, `Pitch`, `AI Studio`, `Export`, and `+ Branch`.
- **Right Sidecar (`AtlasNodeSidecar.tsx`)**: Dual personality — holds Tree priority/status/owner fields in Mind modes, and expands SRE fields (`Tier-1/2/3`, `Language`, `Cloud Provider`, `Health`, `SLA Pill`, `VPC Boundary`, `Runbook`, `On-Call`, `Repo URL`, `Trace Deps`, `Blast Radius`) in Topology view.

### B. Real Examples of Clickflow Friction & Failure Modes
*(Note: Right-column clipping at `1280px`, `"Mi..."` title squashing, and `Clear Spotlight` outage banner dismissal were fixed & live-verified in this pass.)*

#### Example 7.1: Onboarding Mental-Model Clash on Entry
- **What user does**: Opens **`Calque Atlas`** looking for a Microservice SRE Service Catalog (`Backstage` / `IcePanel`).
- **Actual UX friction**: The topbar says **`+ Branch`**, sub-toolbar says **`Depth L1 / L2 / All`**, and modes `1–7` focus on strategy mind-mapping/decision matrices. The SRE catalog and VPC boundaries live inside tab **`8 Topology`** (unless a topology board is already active), forcing users to discover mode `8` before Atlas looks like an SRE tool.

#### Example 7.2: Implicit String-Parsed SLA Breach Detection
- **What user types**: Enters `"p99: 280ms · 99.90%"` into the single freeform `SLA Metric Pill` text box.
- **Actual limitation**: Breach color depends on hardcoded heuristic regex (`isSlaMetricBreached`) rather than explicit `Target p99 (ms)` / `Target Uptime (%)` thresholds per service tier. Entering `"latency ~300"` without `"p99"` formatting skips automatic SLA breach detection silently.

### C. Missing Features vs. Spotify Backstage & IcePanel
1. **Git-Backed `catalog-info.yaml` Ingestion & TechDocs Renderer** (auto-syncing microservices & Markdown docs from GitHub repos like Spotify Backstage).
2. **Live Telemetry Webhooks / Prometheus / Datadog Adapter** (live latency & outage status instead of manual Health dropdown switching).
3. **Golden Path Software Templates & Production Readiness Scorecards** (e.g., "Has Runbook? Has Tier-1 On-Call? Has 99.99% SLA?").
4. **C4 Hierarchical Zoom Inside `Topology 8`** (IcePanel style: click an API Gateway box to zoom inside its containers/queues without leaving Topology view) + animated packet **Flow** playback inside `Topology 8`.

---

## 8. Calque Deck (`/app/deck`, `/deck-live/:id`, `/room/:id`) — *vs. Pitch & Gamma*

### A. How Features Are Presented
- **Top Toolbar ([DeckStudioApp.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/deck/DeckStudioApp.tsx#L699-L807))**: `Edit 1`, `Grid 2`, `Notes 3`, `Analytics 4`, `/ Insert` slash templates, `+ Portal` (embed live Calque studio boards), Brand/Masters, Audit, Record, `Storyteller` (AI multi-board deck compiler), Export (`16:9` Vector PDF), and `Present` (`Ctrl+P`).
- **Dual Collaboration Surfaces**: Presenter Modal ([DeckPresenterModal.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/deck/DeckPresenterModal.tsx)) syncs live slide index, polls, and glowing laser trail (`L`) over WebSockets to `/deck-live/:id`; `/room/:id` hosts Stakeholder Review with anchored comments and `"Approve Slide Deck"`.

### B. Real Examples of Clickflow Friction & Breakage

#### Example 8.1: Embedded Trace Portals Invisible in Dark Mode
- **What user does**: Uses **`+ Portal`** or `Storyteller` to embed a **Calque Trace** wireframe into a Deck slide, then toggles Dark Mode for an executive presentation.
- **Actual broken visual**: [DeckSlideStage.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/deck/DeckSlideStage.tsx#L699-L718) renders dark ink lines/strokes from the Trace portal directly onto dark slide surfaces without inverting contrast cleanly, turning embedded wireframes nearly unreadable dark-on-dark.

#### Example 8.2: Laser Pointer Bleeding Over Presenter Controls
- **What user does**: Launches Presenter Mode (`Ctrl+P`), holds **`L`** to highlight a headline near the top of the slide, and moves the cursor upward toward the toolbar.
- **Actual broken visual**: [DeckPresenterModal.tsx:1028-1035](file:///c:/Users/dextop/Downloads/claque/src/components/deck/DeckPresenterModal.tsx#L1028-L1035) positions the fixed red laser dot viewport-wide with high `z-index`, drawing over the top `"Exit Presenter"` / timer toolbar instead of clamping inside the `16:9` stage.

#### Example 8.3: Finicky Left-Rail Thumbnail Reorder & Ephemeral Poll Reload
- Dragging a slide thumbnail (`draggable="true"`) in the left rail requires landing carefully on the target card edge rather than showing Pitch's clear animated insertion bar.
- In `sweep_part3_brutal_clickflows`, casting a live poll vote inside a freshly inserted ephemeral `/poll` slide before an explicit deck save/flush returned `voteAfterReload: null` on immediate reload (`commitDeckState` persists saved deck polls).
- On Slide 1 in Dark Mode, disabled `← Prev` appears nearly invisible against the dark background.

### C. Missing Features vs. Pitch & Gamma
1. **Fluid Responsive Card Layouts & Nested Smart Blocks** (Gamma style: auto-expanding timelines, nested comparison columns, toggle cards rather than fixed coordinate text boxes).
2. **Native `.pptx` (PowerPoint) Export** alongside vector PDF.
3. **1-Click Master Layout Swap** (preserving existing headings/bullets when switching from Title -> 2-Column Comparison without re-inserting).
4. **Slide-Level Multiplayer Cursors, Assignee Workflow (`Alex · Draft`), & Per-Viewer Analytics Links** (Pitch style: "Who read slide 4 and for how long?").
5. **Embeddable Rich External Blocks** (live Loom/YouTube video players, interactive Figma/CodeSandbox iframes on slides).

---

## 9. Workspace & Enterprise Platform (`/workspace`, `/embed/:sceneId`) — *vs. Notion Enterprise & Miro Enterprise*

### A. How Features Are Presented
- **Left Sidebar + Top Bar ([WorkspaceDashboard.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/WorkspaceDashboard.tsx#L873-L1335))**: Sections (`Home`, `Starred`, `Shared & Links`, `Archived`, `Trash`, `Templates`, `Libraries`, `Project Spaces`, `Backups`, `Team & Plan`), nested Folders, global `Cmd+K` Search, `Cloud Scanner`, `Eraserbot CI`, and global `Inbox Bell`.
- **Governance & Backups ([WorkspaceTeamPlanView.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/workspace/WorkspaceTeamPlanView.tsx))**: Plan tiers, `Acting As` RBAC profile switcher (`Owner`/`Admin`/`Editor`/`Viewer`), Teams, SSO/SCIM settings, 2FA TOTP enrollment, API tokens, HMAC webhooks, BYOK AI config, Audit Log.
- **Public Surfaces**: [InteractiveEmbedViewer.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/embed/InteractiveEmbedViewer.tsx) (`/embed/:sceneId` with zoom, drag-pan, `<iframe>` generator) and `?mode=open-session` 24h Guest Links ([App.tsx:810-870](file:///c:/Users/dextop/Downloads/claque/src/App.tsx#L810-L870)).

### B. Real Examples of Clickflow Friction & Breakage

#### Example 9.1: Valid Open-Session Token Paired With Unknown Scene ID
- **What user opens**: `http://localhost:3000/?mode=open-session&token=<VALID_TOKEN>&scene=nonexistent_999`
- **Actual broken behavior ([App.tsx:840-857](file:///c:/Users/dextop/Downloads/claque/src/App.tsx#L840-L857))**: Because `payload.sceneSnapshot` from `/api/share/session` returns the token's embedded scene snapshot even when `sceneParam` (`nonexistent_999`) doesn't match any board ID, `targetDoc` evaluates truthy instead of throwing **`404 · Board Not Found`**, unexpectedly opening an empty/other Schema canvas.

#### Example 9.2: Filter Latch & Simulated DevOps Ambiguity
- **Hidden Filter Latch**: Enabling `Shared Live` on Home hides the filter strip in `Trash`/`Archived`; while `Trash` now cleanly bypasses those filters so trashed boards show accurately, returning to `Home` still keeps `Shared Live` active unless toggled off.
- **Simulated Mode Expectations**: Triggering `Eraserbot PR` or `Cloud Scanner` (GCP/AWS) outputs realistic PR notifications and `DRIFT FOUND` diffs locally without connecting real GitHub/AWS credentials, which should carry an explicit `"Sandbox Simulation"` badge unless live OAuth/IAM credentials are configured.
- **Low-Contrast Light Embed Subtitle**: In Light Mode `/embed/:sceneId`, the bottom-left metadata subtitle has subtle contrast against light canvas chrome.

### C. Missing Features vs. Notion Enterprise & Miro Enterprise
1. **Board-Level Granular ACLs & Team-Scoped Permissions** (e.g., locking `Production Infra` to `Platform Team` only, overriding org-wide `Editor` access).
2. **Real IdP SAML 2.0 / OIDC Handshake & Automated SCIM 2.0 Provisioning** (beyond local governance configuration tables).
3. **Real GitHub App OAuth & AWS/GCP IAM Read-Only Scanners** for live CI PR commits and live cloud topology discovery.
4. **Full Cross-Studio Visual Version History Diffs** (named checkpoint milestones showing side-by-side "Added / Modified / Deleted" elements instead of raw JSON vault restore).
5. **SIEM Audit Log Streaming & Compliance Export** (scheduled JSON/CSV audit downloads or Datadog/Splunk webhook sinks).

---

## Summary Priority Action List for Your Next Code Round

| Priority | Studio | Exact Fix Target | Concrete Example / Gain |
| :---: | :--- | :--- | :--- |
| **P1** | **Plan** | [PlanViews.tsx:590](file:///c:/Users/dextop/Downloads/claque/src/components/plan/PlanViews.tsx#L590) | Add `e.stopPropagation()` on right resize handle so dragging stretches duration instead of sliding bar. |
| **P1** | **Workspace** | [App.tsx:843](file:///c:/Users/dextop/Downloads/claque/src/App.tsx#L843) | Verify `targetDoc.id === sceneParam` when `sceneParam` is supplied on `open-session`, else show 404. |
| **P1** | **Schema** | [schemaEngine.ts:691,1686](file:///c:/Users/dextop/Downloads/claque/src/utils/schemaEngine.ts#L691) & DSL | Fix backward Crow's Foot on `users.id > orders.userId`, nullable Prisma `@relation?`, `aws_subnet`, C4 breadcrumbs, clickable edges. |
| **P1** | **Trace** | [SmartExportModal.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/SmartExportModal.tsx) & Library | Keep Library pinned + support drag-drop placement, fix blank Wireframe `<iframe>`, fix inline Wireframe `Input` text edit, fix Export Circle Mask/Elbow preview. |
| **P1** | **Huddle** | [SelectionQuickBar.tsx:995](file:///c:/Users/dextop/Downloads/claque/src/components/SelectionQuickBar.tsx#L995) | Add `Sort by Tag` directly in `SelectionQuickBar`, mask `+1 Vote` badge during Blind Mode, include widened stickies in 2×2 counters. |
| **P1** | **Flow** | [FlowStudioApp.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/flow/FlowStudioApp.tsx) & [flowEngine.ts:923](file:///c:/Users/dextop/Downloads/claque/src/utils/flowEngine.ts#L923) | Render standard circular BPMN event rings, implement working `Auto-Fix Issues` for `ORPHAN_NODE`, catch unterminated cycles. |
| **P2** | **Deck** | [DeckPresenterModal.tsx:1030](file:///c:/Users/dextop/Downloads/claque/src/components/deck/DeckPresenterModal.tsx#L1030) & [DeckSlideStage.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/deck/DeckSlideStage.tsx) | Clip laser overlay inside 16:9 slide frame; invert Trace portal ink in Dark Mode slides. |
| **P2** | **Frame** | [FrameInspectorPanel.tsx](file:///c:/Users/dextop/Downloads/claque/src/components/frame/FrameInspectorPanel.tsx) & Play Mode | Expose `@1x/@2x/@3x` slicing on artboard selection; hide comment pins in Play Mode; clean up duplicate `06` starter artboard. |
