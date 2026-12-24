# Calque (`velumpro`) — Brutally Honest Depth & Design Gap Audit

> **Purpose:** Unsparing, repository-grounded engineering & product-design audit covering **every major frontend component, all 8 studios, canvas rendering, icons/tokens, and the entire backend/DB/realtime/security/AI stack**. Written to be executed directly by the next agent or engineering team without sugarcoating.
>
> **Core Thesis:** Calque has **broad feature surface (~8 SaaS products in one repo: `259,106 LOC`)** but roughly **15–25% product depth, rendering polish, and backend production maturity** compared to category leaders (ClickUp, Figma, Linear, Miro, Eraser). Adding more features right now makes the app worse. The next phase must **freeze breadth**, **unify visual grammar**, **deconstruct monoliths**, and **cut over to real persistence & depth**.

---

## 1. Quantitative Reality Check (Measured Directly From Repo)

| Metric | Exact Repo Count | Why It Matters |
|---|---:|---|
| Frontend source files (`src/**/*.ts,tsx`) | **442 files** | Extreme surface area for one product |
| Total frontend LOC | **259,106 lines** | Massive maintenance burden with duplicated patterns |
| Largest single component (`WhiteboardEditor.tsx`) | **20,398 lines (882 KB)** | Unmaintainable god-component; 354 hooks + 477 raw `ctx.*` calls |
| Components > 2,000 lines | **20+ files** | `App.tsx` (4,862), `SketchDesignShell.tsx` (4,582), `WorkspaceDashboard.tsx` (3,605), `ArchitectWorkbenchShell.tsx` (3,075), `FrameStudioApp.tsx` (2,724), `SelectionQuickBar.tsx` (2,522), `InspectorSidebar.tsx` (2,424), `AtlasStudioApp.tsx` (2,389), `FrameInspectorPanel.tsx` (2,363), etc. |
| Raw `<button` outside `src/components/ui/` | **2,410** | Almost every screen hand-rolls button geometry, padding, hover, focus, and borders |
| `src/components/ui/` files | **41 files** | Good primitive library exists, **massively under-adopted** |
| `border border-` occurrences in `src/components/` | **1,520** | **Root cause of "box soup"**: nested borders instead of whitespace + tonal elevation |
| Ad-hoc `rounded-[...]` radii | **2,361** | No cohesive radius rhythm (`6px`/`8px`/`12px`/`16px`/`full` mixed arbitrarily) |
| `font-mono` occurrences in `src/components/` | **1,369** | Makes normal SaaS UI read like a raw developer console instead of ClickUp/Figma |
| Hardcoded `#RRGGBB` hex colors (non-icon components) | **1,213** | Breaks theme coherence, dark mode parity, and brand tinting |
| Inline `style={{...}}` in `src/components/` | **375** | Bypasses token system & CSS transition choreography |
| `motion/react` imports across 203 components | **2** | Effectively zero real motion system (only `MotionShowcase` + `MotionSegmentedTabs`) |
| Raw native `<select>` elements | **0** | Fixed in prior pass (good baseline) |
| Express routes (`server.ts` + `server/routes/*.ts`) | **157 routes** | Huge API surface |
| `server.ts` monolith size | **4,170 lines** | Mixes routing, WS, Yjs, OAuth, rate limiting, and file storage |
| `server/routes/studioAiRoutes.ts` size | **2,541 lines** | Giant prompt/endpoint monolith |
| Runtime `pg` / `redis` / `@aws-sdk` imports | **0** | **Critical:** `db/schema/001_initial.sql` exists as DDL only; runtime still uses local JSON files |
| Filesystem JSON persistence hits (`fs.writeFile`/`.velum-data`) | **53** | Cannot scale beyond 1 container; data loss risk on ephemeral hosts |
| `data-testid=` attributes | **2,184** | Heavy test coupling makes aggressive visual refactoring scary unless mapped carefully |

---

## 2. Systemic Frontend Defects (Why Boxes & Top Bars Don't Feel Like ClickUp / Figma)

### 2.1 "Box Soup" & Weak Visual Hierarchy
- **Problem:** `1,520` `border border-` declarations produce nested outlines everywhere: outer app shell border → panel border → card border → sub-section border → pill border → input border → icon chip border. The eye gets zero rest.
- **How ClickUp / Figma / Linear do it:**
  - **One primary canvas tone + subtle tonal steps** (`#F7F8FA` background → `#FFFFFF` elevated card with `0 1px 2px rgba(16,24,40,0.04)` shadow, **NO border** where contrast already separates).
  - **Spacing (`16px`/`24px`) and typography weight** establish groups first; hairlines (`1px`, 6–8% alpha) are used **only** for structural panel splits, never wrapped around every inner cluster.
- **Required Fix:**
  - Audit and strip at least **60–70% of nested `border border-`** across inspectors, dashboards, modals, and toolbars.
  - Lock **3 elevation tiers only**: L0 canvas, L1 panel/card (tonal or soft 1px hairline), L2 floating dock/popover (shadow + whisper hairline, zero thick borders).

### 2.2 Top-Bar Fragmentation & Clutter Across Studios
- **Problem:** Instead of **1 crisp unified `<StudioTopBar>`** with 3 predictable zones (`Left: Back + Doc Icon + Editable Title + Save dot` | `Center: 1 Segmented View Switcher` | `Right: Presence + Share (1 primary CTA) + •••`), **all 8 studios hand-roll their own top bar** (`ArchitectWorkbenchShell`, `SketchDesignShell`, `WorkshopBoardShell`, `PlanStudioApp`, `FrameStudioApp`, `FlowStudioApp`, `AtlasStudioApp`, `DeckStudioApp`):
  - Too many competing buttons squeezed in one row (`Filters`, `Critical Path`, `Triage`, `Updates`, `Ops`, `Theme Picker`, `Schema/Flow/Plan/Deck switcher`, `AI Plan`, `Export`, `+ New`).
  - Theme switcher label truncates awkwardly (`Calque Cobalt St...`) in **5 different studios** instead of living inside **Settings / `•••` View menu** as a compact color swatch.
  - Mixed heights (`h-7`, `h-8`, `h-8.5`, `h-11`), mixed pill vs square corners (`rounded-[6px]` next to `rounded-full` next to `rounded-[8px]`), mixed icon weights.
  - On narrow laptops (`1024px–1280px`), studio headers wrap, clip, or fight for space with floating canvas HUDs.
- **How ClickUp / Figma do it:**
  - **Calm single-row chrome** (`44px–48px` tall, zero wrapping).
  - **Max 1 primary filled CTA** (`Share` or `Present` or `+ New`).
  - Everything secondary (Theme, Grid, Snap, Rulers, Export presets, Stress Test, History, Studio Switcher) lives cleanly in a **compact icon popover or `•••` menu** with keyboard shortcuts shown right-aligned.
  - Contextual filters/view options live on a **slim optional sub-bar** only when relevant (never competing with document identity).

### 2.3 Component Chaos (2,410 Raw `<button>` Elements)
- **Problem:** `src/components/ui/` has 41 primitives, yet components across the app still render **2,410 raw `<button>`** tags with ad-hoc Tailwind strings. Every modal, popover, row, badge, and inspector field looks slightly different.
- **Duplicate primitives:**
  - **3 separate Command Palettes:** `UnifiedCommandPalette.tsx`, `SchemaCommandPalette.tsx`, `FrameCommandPalette.tsx` (inconsistent search ranking, keyboard nav, styling).
  - **Multiple Popover/Menu styles:** `StudioPopover`, Radix `Popover`, `DropdownMenu`, and custom absolute `<div>` popovers with manual `pointerDown` close hacks.
  - **Multiple Inspector/Toolbar engines:** `InspectorSidebar.tsx` (2,424 lines), `SelectionQuickBar.tsx` (2,522 lines), `FrameInspectorPanel.tsx` (2,363 lines), `DeckInspectorPanel.tsx`, `AtlasNodeSidecar.tsx`, `FlowRightPanel.tsx`, `PlanItemInspector.tsx`.
- **Required Fix:** Enforce **1 Button, 1 IconButton, 1 SegmentedControl, 1 Popover/Menu, 1 InspectorSection, 1 CommandPalette** (scoped modes inside one shell).

### 2.4 Radius, Color & Typography Drift
- **`2,361` arbitrary `rounded-[...]` values** (`3px`, `4px`, `5px`, `6px`, `7px`, `8px`, `9px`, `10px`, `11px`, `12px`, `18px`, `20px`, `22px`) destroy visual harmony. **Lock to 4 tokens:** `sm=6px`, `md=8px`, `lg=12px`, `pill=9999px`.
- **`1,369` `font-mono` usages** across non-code UI (task keys, statuses, KPI numbers, counters, SLA labels, headers, dates, durations). **Rule:** `IBM Plex Sans` + `tabular-nums` for **100% of product UI**. Reserve `JetBrains Mono` strictly for DSL editors, SQL/code blocks, JSON payloads, and API keys.
- **`1,213` hardcoded `#RRGGBB` hex colors** inside component files cause inconsistent light/dark contrast, harsh black-on-white or muted-gray failures, and inability to switch accent themes cleanly.

### 2.5 Near-Zero Motion Choreography & Tactility
- Only **2** files import `motion/react`. Everything else snaps open/closed or uses generic CSS fade.
- **Missing ClickUp / Figma feel:**
  - Animated `layoutId` pills on **every** segmented control and nav tab.
  - Spring-physics floating drawers, inspect panels, command palette, and toast stacks.
  - Subtle drag lift, snap-guide glow, magnetic drop previews, and connector-drawing feedback.
  - Shared-element hover tooltips with unified delay (`350ms` initial, `0ms` scrub across sibling buttons — currently inconsistent!).
  - Smooth canvas zoom/fit easing (`easeOutCubic`) and minimap camera glide.

### 2.6 Canvas Rendering & Performance Architecture (Conveying Ideas Clearly)
- **Problem:** `WhiteboardEditor.tsx` (**20,398 lines**, 354 hooks, 477 raw `ctx.*` calls) handles **everything in one file**: pointer events, selection marquee, hit-testing, undo/redo, text editing, rich frames, ERD rendering, sticky notes, hand-drawn RoughJS, orthogonal connectors, collaboration cursors, comments, zoom/pan, export, laser pointer, minimap, keyboard shortcuts, and clipboard.
- **Why boxes/shapes on canvas look noisy & complex to render:**
  - Overlapping text/label/badge draw loops (remember the double `"Figure 1"` bug!).
  - Inconsistent shadow, border stroke width, padding, and auto-sizing rules between DOM-rendered studios (`Atlas`, `Flow`, `Frame`, `Plan`) and Canvas2D-rendered studios (`Schema`, `Trace`, `Huddle`).
  - No spatial index (R-tree / quadtree) for O(log n) hit-testing & viewport culling above ~500 elements.
  - Re-renders in React trigger canvas/overlay churn because mutable interaction state (pointer drag, rubber-band, hover) lives alongside persisted scene state.
  - RoughJS/text layout lacks cached offscreen bitmaps/paths per zoom bucket, causing visual wobble or re-raster cost on pan/zoom.
- **How Figma / Excalidraw / tldraw / Miro solve this:**
  1. Pure headless **SceneStore** (transient interaction state separated from document graph).
  2. **R-tree spatial index** for culling & hit-testing.
  3. **Layered renderer:** Layer 0 grid/bg → Layer 1 cached static geometry → Layer 2 active drag/selection handles/snap guides → Layer 3 HTML DOM text editor overlay only on active text edit.
  4. **Deterministic visual language for nodes:** consistent corner radius, padding, crisp 2-line hierarchy (title + metadata), automatic elbow routing avoiding card interiors, clean magnetic ports on hover only.

---

## 3. Component-by-Component & Studio-by-Studio Depth Audit

### 3.1 Workspace Shell & Dashboard (`AppWorkspaceShell.tsx`, `WorkspaceDashboard.tsx` 3,605 LOC, `pages/*`)
- **Visual/UX gaps:**
  - Workspace Home mixes card grids, project rows, starred lists, and filter tabs with dense borders and repetitive badges.
  - `WorkspaceDashboard.tsx` is still a 3,605-line monolith housing overlapping legacy state with extracted `Workspace*Page.tsx` files.
  - Sidebar folder tree lacks ClickUp-grade drag-and-drop reparenting, custom folder colors/icons, nested favorites, unread notification indicators, inline rename on double-click, and multi-select bulk actions.
  - `WorkspaceFilesPage.tsx`: lacks column sorting/resizing, Shift-click range multi-select, bulk move/delete/tag bar, real server-side pagination/search indexing, virtualized list for 10,000+ files, and rich hover preview cards.
  - `WorkspaceProjectsPage.tsx`: shallow project summary cards — lacks real project statuses, health timelines, owners, linked goal rollups, activity feeds, and member permissions per project.
  - `WorkspaceIntegrationsPage.tsx`: mostly settings cards/mock connection states — lacks live webhook delivery logs, token health refresh, granular repo/project mapping UI, and sync conflict resolution.
  - `WorkspaceSettingsPage.tsx` / `WorkspaceTeamPlanView.tsx`: lacks true seat management, billing portal redirect, real invoice history, SSO/SAML config wizard, SCIM provisioning logs, and downloadable audit CSV/JSON verified against live Postgres.
  - `WorkspaceAiPage.tsx`: chat UI lacks true persistent multi-turn thread branching, inline artifact previews (live interactive mini-canvas instead of text dump), `@file` / `@studio` / `@member` rich mention autocomplete, source citations linked to exact element IDs, and streaming stop/regenerate/edit-message.
  - `WorkspaceTemplatesPage.tsx` / `WorkspaceLibraryPage.tsx` / `WorkspaceStylesPage.tsx`: static/local-heavy; lacks real org-published versioned templates, style inheritance across boards, and instant search filtering with live vector previews.

### 3.2 Core Canvas Engine (`WhiteboardEditor.tsx` — 20,398 LOC)
- **What's missing (85% depth gap):**
  - Split into clean modules: `SceneGraph`, `SpatialIndex (rbush)`, `ViewportController`, `ToolStateMachine`, `CanvasRenderer`, `OverlayHandles`, `TextEditorOverlay`, `ClipboardSerializer`, `HistoryManager (CRDT-aware per-user undo)`.
  - **Smart snapping & spacing:** Figma-style red/magenta dynamic spacing pills (`24px`), equal-gap indicators across 3+ items, midline snapping inside nested frames.
  - **Auto-layout containers / Frames:** True parent-child clipping, drag-into-frame reparenting, collapse/expand frames, frame export, resize constraints (`scale`, `pin`).
  - **Connector quality:** True A*/orthogonal obstacle avoidance (lines never cross card text!), draggable waypoints/bends, smooth jump arcs where edges cross, label drag along curve parameter `t`.
  - **Rich text inside shapes:** Bold/italic/inline links/lists/font-weight/line-height editing in-place (not plain `<textarea>` approximation).
  - **Performance:** Zero dropped frames at 2,000+ elements via spatial culling + offscreen caching + DPR-aware sharp rendering on 1x/2x/3x displays.

### 3.3 **Schema Studio** (`ArchitectWorkbenchShell.tsx` 3,075 LOC + `ArchitectDslPanel.tsx` 2,131 LOC + `architect/*`)
- **Visual/UX gaps:**
  - Competing chrome: top bar + left floating tool rail + right DSL/Studio/Inspector drawer + bottom `TactileCanvasDock` + floating canvas HUD (`Library`, `Inspect`, zoom) = **5 simultaneous floating chrome clusters**!
  - Basic tools (`Select`, `Rectangle`, `Arrow`, `Text`) are duplicated in **both** the left vertical rail **and** the bottom dock.
  - `ArchitectDslPanel.tsx` (2,131 LOC) lacks true Monaco/CodeMirror 6 LSP features: hover docs, inline squiggles linked to canvas node highlight, jump-to-definition (`Cmd+Click`), formatter, diff view between DSL revisions, and 2-way cursor sync.
  - `ArchitectModelsView`, `ArchitectProposalsView`, `ArchitectReviewsView`: surface-level views compared to real RFC/ADR workflows (missing line-by-line review comments, required approver gates, branch-vs-main visual diagram diff, Git PR bidirectional webhook sync).
  - Cloud/ERD depth: Terraform/K8s/OpenAPI import creates static snapshots rather than drift-checked live syncs with cost estimates, blast-radius simulation grounded in real traffic/latency metadata, and clickable table foreign-key highlighting.
  - `.schema-eraser-studio` CSS isolation exists as a workaround because styles aren't tokenized globally.

### 3.4 **Trace Studio** (`SketchDesignShell.tsx` — 4,582 LOC)
- **Visual/UX gaps:**
  - Huge 4,582-line shell mixing menus, style pickers, library drawer, layers, brush popovers, frame presets, comments, history, and collaboration chrome.
  - Hand-drawn rendering lacks cached SVG/path generation per element seed (so pan/zoom jitters or burns CPU on complex sketches).
  - Seed boards (e.g., `Product Impact vs. Effort Matrix`) still have minor connector label collisions (`Promote` pill touching quadrant label).
  - Missing Pro depth vs Excalidraw+/Linear: real pressure-sensitive Apple Pencil/stylus curves, laser trail smoothing, live frame presentation mode with transitions, custom `.excalidrawlib` marketplace sync, collaborative follow-speaker mode, and crisp inline sticky-note markdown formatting.

### 3.5 **Huddle Studio** (`WorkshopBoardShell.tsx` — 2,110 LOC + `workshop/*`)
- **Visual/UX gaps:**
  - Nice tactile left dock now, **but** underlying collaboration features (Dot-Voting, Timer, Magic Sort, Talktrack, High-Five, Randomizer) are mostly local/single-player simulations rather than rock-solid multi-user server-synced state machines.
  - Missing Miro/FigJam depth:
    - Real synced participant cursors with crisp nametags, spotlight/follow-me, cursor chat (`/`).
    - Live video/audio huddle integration or working recorded Talktrack persisted to object storage (S3/R2), not local blobs.
    - True dot-voting privacy (hide votes until facilitator clicks "Reveal"), vote allocation caps per user, results leaderboard exported directly to Plan tasks.
    - Smart clustering (`Magic Sort`) using real embeddings with undoable cluster frames and animated card flying (`motion`).
    - Facilitation agenda/step runner synced across all connected browsers.

### 3.6 **Plan Studio** (`PlanStudioApp.tsx` 2,126 LOC + `PlanViews.tsx` 2,116 LOC + `PlanItemInspector.tsx` + `PlanPrioritizeView.tsx`)
- **Visual/UX gaps:**
  - Top bar + secondary filter bar remain slightly busy; `+ New` split button spacing is tight and `Calque Cobalt St...` theme label truncates.
  - Gantt roadmap lacks Linear/ClickUp-grade depth:
    - No **virtualized scrolling** for 500+ issues across 2 years.
    - No **sub-task expansion hierarchy** (Epic → Story → Task → Subtask).
    - No **real-time assignee avatar stacks**, workload heatmaps, drag-between-squads with live capacity recalculation animation, baseline vs actual slip bars, or holidays/OOO calendar overlays.
    - Narrow Gantt bars truncate titles aggressively (`Core Runtim...`) with inconsistent inline-vs-external label placement.
  - Kanban / Table / Deps / Prioritize / Insights views: lack inline cell editing (`Enter`/`Tab` spreadsheet speed), custom fields schema builder, saved filter views persisted per user in DB, recurring task cron engine on the backend, and bidirectional GitHub/Linear/Jira status webhooks.
  - No real audit trail / activity stream / `@mention` notifications backed by DB.

### 3.7 **Frame Studio** (`FrameStudioApp.tsx` 2,724 LOC + `FrameInspectorPanel.tsx` 2,363 LOC + `FrameStageCanvas.tsx` + `FramePrototypePlayer.tsx`)
- **Visual/UX gaps:**
  - Currently mimics Figma's layout visually, **not** Figma's real engine depth (~10–15% of Figma):
    - No **true recursive auto-layout engine** (fill/hug/fixed axes, wrap, absolute positioning inside flex, min/max width/height constraints).
    - No **real component/variant/instance override system** (editing a master component doesn't reliably propagate non-overridden properties to nested instances).
    - No **design token/variable modes** (Light/Dark/Brand/Compact switching live across frames via semantic variable binding).
    - No **vector pen/bezier editor**, boolean ops (`union/subtract/intersect/exclude`), masks, blur effects, or image crop handles.
    - Prototype player lacks Smart Animate interpolation between matching layer IDs, variables/conditional logic, scroll overflow areas, overlays/modals with backdrop, and real shareable device-framed viewer telemetry.
    - Dev Inspect (`CSS/React/Tailwind` export) generates starter snippets rather than production-clean accessible component code matching actual design tokens.
    - `FrameInspectorPanel.tsx` (2,363 LOC) is visually dense with tiny grey chips and mixed border styles.

### 3.8 **Flow Studio** (`FlowStudioApp.tsx` 2,085 LOC + `FlowSopView.tsx` + `FlowRightPanel.tsx` + `FlowDmnView.tsx` + `FlowRaciComplianceView.tsx`)
- **Visual/UX gaps:**
  - SOP View now looks strong with ReUI `Timeline`, **but** the underlying **Model / Swimlane Canvas** still feels rigid and lacks BPMN 2.0 depth:
    - Manual lane resizing, drag-to-reorder swimlanes, automatic cross-lane orthogonal routing with clean gateway labels (`Yes`/`No` placement without overlapping lines).
    - Simulation (`Simulate` tab) uses simplified deterministic estimates rather than real Monte Carlo distributions (queue wait times, resource contention, shift schedules, bottleneck heatmaps).
    - DMN Decision Tables (`FlowDmnView.tsx`): lacks hit-policy validation (`UNIQUE`, `FIRST`, `PRIORITY`, `COLLECT`), overlap/gap detector, live test runner with fixture inputs, and FEEL expression parser.
    - RACI / Employee Portal / Approvals: no real email/Slack approval callbacks, e-signature timestamps, SLA escalation timers running in a backend job queue (BullMQ/Temporal), or immutable version snapshots in Postgres.

### 3.9 **Atlas Studio** (`AtlasStudioApp.tsx` 2,389 LOC + `AtlasTopologyCanvas.tsx` + `AtlasNodeSidecar.tsx`)
- **Visual/UX gaps:**
  - Clean card look now after hiding hover buttons, **but** depth vs real SRE/Architecture catalogs (Backstage, Datadog Service Catalog, IcePanel) is shallow:
    - Topology edges are simple curves without animated live traffic packets, error-rate coloring, latency labels, zoom-level semantic LOD (collapsing Tier-3 services when zoomed out), or pan/box-select multi-editing.
    - `AtlasNodeSidecar.tsx`: stores mock/static SLA, owner, and cost fields instead of ingesting live Prometheus/Datadog/OpenTelemetry/PagerDuty/GitHub CODEOWNERS feeds.
    - `Map` & `Matrix` views lack interactive drill-down filtering, impact heatmaps, and keyboard-first editing.
    - `"SRE Service Catalog — Load 7-service starter"` banner sits permanently above the canvas on seeded boards; should disappear cleanly or collapse into empty-state onboarding.

### 3.10 **Deck Studio** (`DeckStudioApp.tsx` 2,049 LOC + `DeckSlideStage.tsx` + `DeckInspectorPanel.tsx` + `DeckPublicRoutes.tsx`)
- **Visual/UX gaps:**
  - Slide Inspector has dense boxed textareas/inputs (`border border-`), truncated theme switcher in top bar, and limited direct on-canvas manipulation (true slide element drag/resize/rotate/align like Pitch/Figma Slides/Keynote instead of mostly rigid preset layouts!).
  - Missing depth:
    - True **rich master slides & theme engine** (fonts, color palettes, footers, page numbers auto-inheriting).
    - Smooth **speaker presenter view** (next slide preview, speaker timer, live audience Q&A/polls synced via Redis/WS across replicas, remote phone controller reliability).
    - Real **PPTX / PDF vector export** (preserving typography, live SVG diagrams, embedded charts — verify actual PowerPoint fidelity, not rasterized screenshots!).
    - Real **analytics** (per-slide dwell time & drop-off backed by DB events on public share links).
    - Live cross-app portals (`Schema`/`Flow`/`Plan` embeds inside slides) need crisp auto-scaling, click-to-jump-to-source, and stale-version indicators.

### 3.11 Shared Chrome, Quickbars & Modals
- **`SelectionQuickBar.tsx` (2,522 LOC):** Massive god-file handling floating toolbar states for every element type; inconsistent spacing, icon weights, and popover z-index/collision handling near viewport edges.
- **`InspectorSidebar.tsx` (2,424 LOC):** Heavy boxed form layout; needs unified `InspectorSection` (collapsible, hairline-divided, zero inner boxes) + compact numeric scrub-inputs (`drag label left/right` like Figma!).
- **3 Command Palettes** (`Unified`, `Schema`, `Frame`): Must merge into **1 global `Cmd+K` palette** with contextual priority boosting, fuzzy search, recency ranking, and keyboard shortcut badges.
- **`WorkspaceShareModal.tsx`:** Lacks real granular user invite sending (email adapter unwired), live seat role updates persisted to Postgres, expiring link cron cleanup, password-protected links, and domain allowlists.
- **`NotificationInboxDrawer.tsx`:** Needs real server-pushed unread stream, mark-all-read persistence, thread reply directly inside inbox, and digest email preferences.
- **`SmartExportModal.tsx` / `WireframeCodeExportModal.tsx`:** Export fidelity needs verification for high-DPI PNG, clean editable SVG (no raster fallbacks or missing webfont embeds), real React/Tailwind JSX, and PDF vector sharpness.

### 3.12 Marketing / Landing Pages (`VelumSuiteLanding.tsx`, `CatalogAppLandingView.tsx`, `MarketingViews.tsx`)
- Uses real screenshots (good start!), **but**:
  - Needs tighter editorial rhythm, sharper interactive micro-demos (real clickable canvas previews, not just static images), crisp dark/light contrast, faster LCP optimization (responsive `AVIF`/`WebP` `srcset` + lazy decoding below fold), SEO structured data (`JSON-LD`), and honest copy (zero exaggerated enterprise claims until backend compliance is real).

### 3.13 Icons, Illustrations & Design Tokens (`src/index.css`, `HdUiIcons.tsx`, `TactileCanvasDock.tsx`, `VelumIcons.tsx`)
- **Good:** `HdUiIcons.tsx` (user-approved solid HD colored icons) and `TactileCanvasDock.tsx` (24 colorful illustrated 24×24 canvas glyphs) look genuinely sharp and joyful.
- **Problem:** **`VelumIcons.tsx` (57 KB)** + `lucide-react` + `HdUiIcons` + `TactileCanvasDock` + `ShellAssetGlyphs` = **5 competing icon systems** with mixed stroke widths (`1.25px`, `1.5px`, `1.75px`, `2px`), mixed viewBoxes, and inconsistent dark-mode fills.
- **Required Fix:** Document exact usage rules:
  - **Product/App Identity & Nav:** `HdUiIcons.tsx` (solid colored HD).
  - **Canvas Drawing Tools:** `TactileCanvasDock.tsx` (colorful illustrated `24×24`).
  - **Standard UI Actions (arrows, chevrons, close, copy, search, align):** `lucide-react` ONLY at uniform `16px` / `strokeWidth={1.75}` — phase out redundant glyphs from `VelumIcons.tsx`.

---

## 4. Backend, Database, Auth, Realtime & Security Depth Audit

### 4.1 Critical Gap: Local JSON Storage Instead of Real Database
- **`db/schema/001_initial.sql`** defines 20+ PostgreSQL 16+ tables with `ENABLE/FORCE ROW LEVEL SECURITY`, **but `server.ts` and `server/routes/*.ts` have `0` runtime imports of `pg`, `redis`, or `@aws-sdk/client-s3`!**
- **53 runtime hits** still read/write `.velum-data/` JSON & `.yjs` files on local disk.
- **Consequences:**
  - Cannot run >1 server instance (split-brain corruption).
  - Zero ACID transactions, zero foreign-key integrity at runtime, zero full-text search indexes (`pgvector` / `tsvector`), zero point-in-time recovery.
  - Files/images/audio recordings cannot safely scale via S3/R2 presigned URLs + CDN.
  - **Action:** Wire Drizzle or `pg` connection pool + repository layer behind clean interfaces, run SQL migrations on boot/CI, add Redis for pub/sub + rate limiting + job queue, and move uploads to S3/R2.

### 4.2 `server.ts` (4,170 Lines) & Route Monoliths
- `server.ts` mixes HTTP app setup, WS upgrade handling, Yjs room sync, Deck live rooms, OAuth helpers, rate limiting, static serving, and workspace CRUD.
- `server/routes/studioAiRoutes.ts` (2,541 LOC) and `phases3to8Routes.ts` (1,555 LOC) are sprawling.
- **Action:** Split cleanly into `server/modules/{auth,workspaces,files,rooms,ai,billing,webhooks,integrations,admin,audit}/` with typed Zod request/response validation, centralized error handling, and OpenAPI schema generation.

### 4.3 Authentication, Multi-Tenancy & Enterprise Identity
- Current `serverAuth.ts` + guest bearer tokens work for single-node demo/local dev, **not** production SaaS:
  - Missing real signup/login flow backed by Postgres `users` + `argon2id` passwords + verified emails + password reset tokens.
  - Missing **MFA/TOTP + recovery codes** & org-enforced MFA policy wired at login time.
  - Missing **per-tenant DB RLS session binding** (`SET LOCAL app.current_org_id = ...` inside transaction middleware).
  - Missing **SAML 2.0 / OIDC SSO** (WorkOS / BoxyHQ / Okta / Entra ID) and **SCIM 2.0** directory sync.
  - OAuth tokens (`serverOAuthHelpers.ts`) should be encrypted with `server/security/crypto.ts` (AES-256-GCM envelope encryption + KMS/Vault rotation) and stored in `oauth_connections` table, never fragile cookies/in-memory stores.
  - Missing **session management UI** (list active devices, revoke sessions, forced logout on password change).

### 4.4 Realtime Collaboration & CRDT Scaling
- Currently uses a single-process `WebSocketServer` + in-memory `deckLiveWsRooms` `Map` + local disk `.yjs` snapshots.
- **Missing:**
  - **Redis Pub/Sub / Liveblocks / Hocuspocus / PartyKit** horizontal sync so users connected to Pod A see users on Pod B instantly.
  - **Per-user UndoManager** inside Yjs (so Ctrl+Z doesn't undo your teammate's edits!).
  - **Snapshot compaction & revision history** stored in object storage + Postgres metadata (restore any historical board state cleanly).
  - **Offline-first conflict reconciliation UI** (banner showing "3 offline edits merged" or manual conflict picker for text/DSL).
  - **Presence scaling** (throttle cursor packets at 20–30Hz, quantize coordinates, graceful degradation above 50 simultaneous cursors).

### 4.5 AI Platform Depth (`studioAiRoutes.ts` 2,541 LOC + `providerRouter.ts`)
- **Missing real SaaS AI depth:**
  - **No vector RAG / embeddings pipeline** (`pgvector` indexing every board, DSL doc, SOP, Atlas service, and Plan item with incremental re-indexing & ACL filtering so AI never leaks private files across tenants!).
  - **No runtime token metering / cost ledger** enforcing workspace AI credit quotas (`ai_usage_ledger` exists in SQL only, not enforced on `/api/*` AI calls).
  - **No prompt/eval regression harness** (golden datasets measuring valid DSL compilation rate, JSON schema pass rate, latency p50/p95, hallucination rate across model versions).
  - **No streaming patch preview** (real SSE token/diff streaming with partial cancel/abort).
  - **No zero-data-retention / BYOK vault** persisted securely per org with audit logging.

### 4.6 Billing, Transactional Email, Webhooks & 3rd-Party Integrations
- **Stripe:** `POST /api/webhooks/stripe` safely returns honest `503` until `STRIPE_WEBHOOK_SECRET` is configured. Missing live Checkout session route, Customer Portal route, idempotent event replay table (`stripe_webhook_events`), trial expiry cron, and hard seat/storage/AI quota enforcement.
- **Email (`emailService.ts`):** Clean Resend adapter exists, **not wired** into real invite/verify/reset/mention/digest routes or queued with retries.
- **Webhooks (`webhookDispatcher.ts`):** HMAC signing + SSRF guard + retry logic exist, **not backed** by durable Postgres queue / BullMQ worker with dead-letter queue + user retry UI.
- **Integrations (GitHub, Linear, Jira, Slack, Datadog, PagerDuty):** Mostly one-way/mock import helpers rather than true OAuth-backed bidirectional webhook sync with conflict policies and rate-limit backoff.

### 4.7 Security, Compliance & Observability
- **Rate Limiting:** `rateLimitBuckets` is an **in-memory `Map`** — resets on every deploy/restart and fails across multiple replicas. Move to Redis sliding-window limiter.
- **CSP:** Currently allows `'unsafe-inline'` in `script-src` / `style-src` — migrate to per-request cryptographic nonces for production hardening.
- **Upload Safety:** Need strict MIME sniffing (magic bytes, not extension), size limits, SVG sanitization (strip `<script>`/`on*` handlers to prevent stored XSS!), EXIF stripping, and optional virus scan (ClamAV).
- **CSRF Protection:** Audit every cookie-authenticated mutating route (`POST/PUT/PATCH/DELETE`) for explicit `SameSite` + CSRF token / `Origin` header validation.
- **Observability:** Zero structured OpenTelemetry traces, Prometheus/OTLP metrics, Sentry error tracking, correlation `requestId` logs, or SLO burn-rate alerts.
- **Disaster Recovery:** Zero automated Postgres backup/restore verification drill, zero runbook, zero privacy/data-export (GDPR Article 20) & hard-delete cascade (GDPR Article 17) job wired end-to-end.
- **Legal/Compliance:** Privacy Policy, Terms of Service, DPA, Subprocessor list, and SOC 2 evidence collection not yet automated.

### 4.8 Testing & CI Depth
- Current 626 unit tests + 25-route Playwright smoke check are solid regression coverage, **but**:
  - **Missing visual diff snapshots** (`expect(page).toHaveScreenshot()`) at `1440px` + `390px` in **both Light and Dark** across all 8 studios.
  - **Missing canvas stress benchmarks** (1,000 / 5,000 elements FPS, drag latency, zoom smoothness, memory leak checks).
  - **Missing multi-user E2E collab tests** (2+ simultaneous browser contexts editing the same Yjs room, undoing independently, dropping offline & reconnecting).
  - **Missing backend integration tests** executing real SQL queries against live Postgres 16 with RLS tenant-isolation assertions (`org_a` cannot read `org_b`).
  - **Missing load test** (k6 / Artillery: 100 concurrent WS peers + AI route spike).
  - **Build warnings:** Vite reports 3 `INEFFECTIVE_DYNAMIC_IMPORT` warnings (`flowEngine.ts`, `planEngine.ts`, `frameEngine.ts`); Windows `npm run qa` occasionally hits a Rolldown native exit code (`3221225477`) after emitting `dist/sw.js`.

---

## 5. Brutal Depth Scorecard (Current vs Category Benchmark)

| Dimension | Est. Real Depth | Benchmark | Biggest Gap |
|---|---:|---|---|
| Feature Breadth (number of ideas) | **85%** | ClickUp + Figma + Eraser | *Too broad* — needs freeze & pruning |
| Shared UI System Consistency | **35%** | Linear / Figma | `2,410` raw `<button>`, `1,520` borders, `1,369` `font-mono` |
| Studio Top-Bar Clarity & Hierarchy | **40%** | ClickUp 4.0 / Figma UI3 | 8 hand-rolled bars, truncated theme picker, duplicate controls |
| Visual Polish (Icons & Palette) | **55%** | ClickUp / Pitch | Good HD + tactile icons; 5 competing icon sets & `1,213` hex leaks |
| Motion & Interaction Feel | **15%** | Linear / Framer / Figma | Only 2 `motion/react` imports across 203 components |
| Canvas Engine Architecture | **25%** | Excalidraw / tldraw / Figma | 20,398-line monolith, no R-tree, no layered caching |
| Studio Functional Depth (avg of 8) | **20%** | Category leaders | Frame ~12%, Plan ~30%, Schema ~35%, Trace ~30%, Huddle ~20%, Flow ~25%, Atlas ~20%, Deck ~25% |
| Backend Persistence & Scalability | **15%** | Production SaaS | Local JSON files; `0` runtime `pg`/`redis`/`s3` |
| Auth, Multi-Tenancy & Enterprise | **20%** | SOC 2 B2B SaaS | No live Postgres RLS binding, no MFA/SSO/SCIM runtime |
| Realtime Multiplayer Reliability | **25%** | Miro / Figma | Single-node WS + in-memory rooms; no Redis pub/sub |
| AI Depth (RAG, Metering, Evals) | **30%** | Notion AI / ClickUp Brain | Strong routing/patch UX; no `pgvector` RAG, billing meter, or evals |
| Observability, Billing & Compliance | **15%** | Launch-ready SaaS | No Sentry/OTel, Stripe 503, no GDPR jobs or backup drills |

---

## 6. Recommended Execution Plan for the Next Agent (Stop Spreading Thin!)

> **Golden Rule:** Do **NOT** add a 9th studio or new speculative features. Execute these phases strictly in order.

### Phase 0 — Freeze Breadth & Clean Up Repo Hygiene
1. Ignore runtime junk (`.velum-data/rooms/scene_diag_*`, `dev-dist/`) in `.gitignore`.
2. Decide your **2 flagship hero studios** (recommended: **`Schema`** + **`Plan`** or **`Schema`** + **`Huddle`**) to push to **85%+ depth** before polishing all 8 equally.

### Phase 1 — One Unified Design Grammar (Biggest Immediate Visual Leap)
1. Build **1 canonical `<StudioTopBar>`** (strict `44px` height, 3 zones, max 1 primary CTA, theme switcher moved into `•••` menu as a swatch row — zero truncation anywhere!). Migrate all 8 studios onto it.
2. **Kill Box Soup:** Strip nested `border border-` from inspectors, dashboards, and cards down from `1,520` → `< 450`. Replace with L0/L1 tonal surfaces + whitespace + hairline dividers.
3. **Purge `font-mono` (`1,369` → `< 150`):** Keep only for code/DSL/SQL/keys; everything else uses `IBM Plex Sans` + `tabular-nums`.
4. **Lock Radii (`2,361` arbitrary → 4 tokens)** and replace hardcoded hex colors (`1,213` → `< 100`) with semantic CSS vars.
5. **Unify Buttons & Popovers:** Migrate high-traffic raw `<button>` tags to `src/components/ui/Button` / `IconButton`; merge the 3 command palettes into **1 `CommandPalette`**.
6. **Add Real Motion System:** Install `layoutId` segmented pills, spring drawers/popovers, subtle list reorder animations, and unified tooltip hover-scrubbing across the core shell.

### Phase 2 — Break Up God-Files & Rebuild Canvas Core
1. Split `WhiteboardEditor.tsx` (20,398 LOC) into headless store, spatial index (`rbush`), layered Canvas2D/SVG renderer, connector obstacle router, and isolated React HUD overlays.
2. Split `WorkspaceDashboard.tsx` (3,605 LOC), `SelectionQuickBar.tsx` (2,522 LOC), `InspectorSidebar.tsx` (2,424 LOC), `SketchDesignShell.tsx` (4,582 LOC), and `App.tsx` (4,862 LOC).
3. Fix Vite's 3 `INEFFECTIVE_DYNAMIC_IMPORT` warnings (`flowEngine`, `planEngine`, `frameEngine`).

### Phase 3 — Drive Flagship Studios from 20% → 85% Depth
- **Schema:** Live Monaco/CM6 LSP sync, visual diff for PR reviews, true obstacle-avoiding connectors, single unified tool rail (no duplicate basic tools).
- **Plan:** Virtualized rows, subtask hierarchy, inline table cell editing, real DB-backed saved views/comments/mentions, recurring cron jobs, clean Gantt bar text placement.
- **Frame:** Real recursive auto-layout engine, true component/instance overrides, variable modes, Smart Animate, clean React+Tailwind token codegen.
- **Huddle:** Multi-user server-synced timer/voting/agenda, private-until-reveal votes, S3-backed Talktrack recordings, animated clustering.
- **Flow / Atlas / Deck / Trace:** Execute after flagship studios reach bar-raising craft.

### Phase 4 — Cut Over Backend From JSON → Production Stack
1. Split `server.ts` (4,170 LOC) + `studioAiRoutes.ts` (2,541 LOC) into domain modules with Zod validation.
2. Wire live **PostgreSQL 16 + Drizzle/`pg`** using `db/schema/001_initial.sql` with **per-request RLS transaction binding** (`SET LOCAL app.current_org_id`).
3. Wire **Redis** for WS pub/sub horizontal scaling, sliding-window rate limits, and **BullMQ** jobs (emails, webhooks, recurring tasks, AI indexing, GDPR export/delete).
4. Wire **S3/R2** presigned uploads with magic-byte MIME validation + SVG XSS sanitization + EXIF stripping.
5. Wire **real Stripe Checkout/Portal/Webhooks**, **Resend transactional emails**, **encrypted KMS-backed OAuth tokens**, and **OpenTelemetry + Sentry**.

### Phase 5 — Depth Verification Gates
- Automated **Playwright visual diff snapshots** (`1440px` & `390px`, Light & Dark) for all studios.
- **Multi-user Yjs E2E test** + **1,000-element canvas FPS benchmark** + **live Postgres RLS isolation integration test**.
- Preserve existing invariants: `src/utils/wave1..5Regressions.test.ts`, `uiKitQuality.test.ts`, `suiteRouting.test.ts`, `moduleLoader.test.ts`, `productionSecurity.test.ts`, `.schema-eraser-studio` scoping, and approved `HdUiIcons.tsx` / `TactileCanvasDock.tsx`.
