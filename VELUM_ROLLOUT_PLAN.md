# Velum — Master Product Rollout Plan & Execution Tracker

*Persistent roadmap saved in workspace so every architectural decision, priority tier, and verification gate is remembered across sessions.*

## Core Strategic Thesis
**Velum is the local-first spatial studio for technical thinkers**: Excalidraw's zero-friction sketching speed + Draw.io's 100% local ownership & Git-file workflow + Eraser's living technical artifacts (bidirectional Mermaid, Markdown RFC specs, slide frames, and deterministic graph polish)—with zero seat tax, zero simulated enterprise bloat, and zero mandatory cloud lock-in.

---

## Phase 1: Trust, Continuity & Zero-Friction Core (P0.1 – P0.5)
**Goal:** Eliminate every trust killer, fix browser storage limits, persist local revision history, and make returning to work instantaneous.

- [x] **P0.1 — Eliminate Simulated Enterprise Chrome & Build Local Vault Inspector**
  - Remove fake guest teammates (`Elena Vance`, `Marcus Rivera`), fabricated `velum_studio_live_*` API token, non-functional guest SSO/domain capture toggles, and simulated `Voice` channel button in the editor.
  - Replace guest-mode Teams & MCP-API tabs in `WorkspaceDashboard` with a real **Local Vault & Privacy Inspector** (`src/components/LocalVaultPanel.tsx`) displaying live `navigator.storage.estimate()` usage, `navigator.storage.persist()` status + activation button, per-scene size breakdown, deduplicated image blob count, and 1-click `.velum.json` full vault backup/restore.
  - Preserve real Firebase Cloud workspace collaboration cleanly when a user explicitly signs in.

- [x] **P0.2 — Product-First Entry & Instant Return-to-Last-Board Routing**
  - Persist lightweight routing/session metadata (`velum_last_active_scene_v1`, `velum_returning_user_v1`) in `localStorage`.
  - Returning users bypass the marketing homepage and open directly into their last active board (preserving exact viewport & page) or workspace.
  - Preserve explicit `?view=home`, `?view=workspace`, `?view=editor`, `?autostart=1`, `?share=`, and `#velum-board=` deep links, plus an accessible Overview link.
  - Add an unobtrusive empty-board quick-start strip (*Blank Sketch*, *Paste Mermaid / SQL / Outline*, *System Architecture Starter*).

- [x] **P0.3 — Per-Scene IndexedDB v2 Storage Engine + Content-Addressed Blob Store**
  - Upgrade `src/utils/offlineVault.ts` to IndexedDB v2 with dedicated object stores: `scenes` (per-scene keyed records), `blobs` (SHA-256 content-addressed image store for deduplication), `checkpoints` (indexed by `sceneId`), and `meta` (`folders`, `libraries`, `recentColors`, `folderContexts`).
  - Eliminate the synchronous 5MB `localStorage.setItem(STORAGE_KEY_SCENES, ...)` write path via safe one-time automatic migration from legacy localStorage to IndexedDB v2.
  - Add per-scene schema validation & corruption quarantine so one malformed board never crashes the workspace.
  - Add an honest, quiet live save-status indicator (*Saved locally*, *Saving…*, *Linked to file*) and pending-write `beforeunload` guard.

- [x] **P0.4 — Persistent Local Revision History (Auto-Checkpoints + Named Milestones)**
  - Persist `HistoryCheckpoint` records per scene in IndexedDB `checkpoints` store (`loadSceneCheckpoints`, `saveSceneCheckpoint`, `pinSceneCheckpoint`, `deleteSceneCheckpoint`).
  - Support automatic debounced checkpoints (capped at 30 auto entries per board) plus unlimited user-named **Pinned Milestones** (*"v1 API Review"*, *"Pre-Migration"*).
  - Support both **Restore Board** and safe **Restore as New Page** from any saved checkpoint.

- [x] **P0.5 — Studio Chrome Simplification & Progressive Workspace UI**
  - Remove simulated `Voice` button and declutter primary toolbar/bottom rail.
  - Surface 1-click **Copy PNG / Copy SVG** quick-copy action and quiet Save Status indicator directly in the editor top chrome.
  - Apply zero-pill metadata discipline (clean typographic `·` separators, hairline depth, high-contrast light/dark surfaces).

---

## Phase 2: Daily Workflow Gravity (P1.1 – P1.5)
**Goal:** Embed Velum into engineers' and builders' daily Git, documentation, clipboard, and navigation workflows so returning is 3x faster than starting elsewhere.

- [x] **P1.1 — Direct Local File & Git-Repo Workflow (File System Access API)**
  - Add `src/utils/localFileSync.ts` supporting `window.showOpenFilePicker` / `window.showSaveFilePicker` (with graceful file-input/download fallback).
  - Bind the active board to a local `.excalidraw` or `.velum.json` file on disk so `Cmd+S` overwrites in place and displays linked filename + external modification status.

- [x] **P1.2 — Bidirectional Canvas ↔ Mermaid & Markdown RFC Sync**
  - Add `src/utils/mermaidSync.ts` with deterministic `serializeElementsToMermaid(elements)` supporting shapes, frames as `subgraph`, and labeled/dashed bound arrows, plus `exportBoardToMarkdownRFC(scene)`.
  - Upgrade the Mermaid tab in `AIStudioDrawer` into a live **Bidirectional Mermaid & RFC Sync** studio: pull live canvas → Mermaid, edit Mermaid, apply/sync cleanly, and 1-click copy Markdown RFC.

- [x] **P1.3 — Portable `.excalidrawlib` Library Ecosystem & Curated Technical Packs**
  - Add `src/utils/excalidrawLib.ts` for full `.excalidrawlib` v2 JSON import and export.
  - Provide curated technical starter packs (Cloud & Infra, C4 Architecture, Data & Queues, Wireframe UI) and expose saved libraries directly inside `/` Canvas Slash Menu insertion.

- [x] **P1.4 — Instant 1-Click Clipboard & Embed Outputs**
  - Wire `Cmd+Shift+C` (and header quick-copy dropdown) for instant 2x PNG or clean SVG clipboard copy (respecting selection or active frame) plus 1-click Zero-Server `#velum-board=` share link copy.

- [x] **P1.5 — Spring-Physics Organic Navigation & Unified `Cmd+K` Command Palette**
  - Add `src/utils/springViewport.ts` implementing critically damped spring-physics transitions for zoom presets, fit-to-content/selection, smooth wheel zoom easing, and camera bookmark / search jumps—while keeping direct pointer pan/drag 1:1 responsive.
  - Build `src/components/UnifiedCommandPalette.tsx` (`Cmd+K`) inside the Studio to jump across all boards, pages, frames, deep canvas text matches, and studio commands in milliseconds.

---

## Phase 3: Competitive Differentiation (P2.1 – P2.4)
**Goal:** Deliver high-leverage, human-in-the-loop spatial workflows no competitor combines offline-first.

- [x] **P2.1 — Selection-Scoped AI Co-Pilot with Translucent Ghost-Preview Diffing**
  - Upgrade `AIStudioDrawer` to detect active selection, display a transparent **Payload Preview** (exact selected text/topology sent, plus folder Project Context), and offer targeted actions (*Add failure & retry paths*, *Security & bottleneck audit*, *Expand into sequence flow*).
  - Render proposed additions on canvas as a **non-destructive translucent ghost layer** with a floating **Accept / Discard** action bar before committing.

- [x] **P2.2 — Local Folder-Level "Project Context Memory"**
  - Store persistent per-folder Markdown context notes (core services, naming rules, color semantics) in IndexedDB `meta.folderContexts`.
  - Editable inside each Workspace collection header and accessible inside the Editor (quick-insert Legend card + optional AI prompt context).

- [x] **P2.3 — Visual Diff Mode Between Revision Checkpoints**
  - Add `src/utils/sceneDiff.ts` (`computeSceneDiff`) classifying elements as **Added**, **Removed**, **Modified/Moved**, or **Unchanged**.
  - Render visual diff highlights directly on canvas (green halo for added, red dashed ghost for removed, amber outline for modified) with a clean Diff Inspection Banner triggered from Revision History.

- [x] **P2.4 — Offline Deterministic Structured Parsers (SQL DDL & JSON Schema → Diagram)**
  - Add `src/utils/structuredParsers.ts` parsing SQL `CREATE TABLE` DDL (columns, PK/FK arrows → native Velum `table` elements + bound FK connectors) and JSON objects/schemas (nested entity graph) 100% offline.
  - Integrate into Smart Paste, `/` slash menu, and structured import modal.

---

## Phase 4: Universal Responsive UI, Simplicity, Zero-Skill Customization, Accessibility & 120fps Performance
**Goal:** Make Velum effortless, fast, and customizable on every screen size (desktop, tablet, phone) for every user regardless of design skill or ability.

- [x] **P4.1 — Dedicated Mobile-First Studio Shell & Clean Tablet Chrome**
  - Added `src/components/MobileStudioChrome.tsx` (`< 640px`): single slim 48px top bar (Menu, Title, Undo, Redo, Share, `⋯`), 52px bottom thumb dock with 44×44px touch targets + `+ More` slide-up bottom sheet.
  - Added native 2-finger pinch-to-zoom + simultaneous 2-finger pan (`computeTwoFingerPinchViewport`), auto-collapsed minimap on `< 768px`, and automatic diagram fit-to-view on mobile/tablet scene open.
  - Tuned tablet (`768px`) top chrome to stay strictly ≤ 2 clean rows and decluttered mobile Workspace (single primary `+ New Scene` CTA, boards immediately above the fold).

- [x] **P4.2 — Zero-Skill "Instant Taste": 1-Click Board Looks & "Make It Clean" Auto-Beautify**
  - Added `src/utils/personalizationEngine.ts` with 5 complete **1-Click Board Looks** (*Clean Technical*, *Notebook Sketch*, *Executive Deck*, *Blueprint Dark*, *Warm Editorial*) and 1-click **"Make It Clean" Auto-Beautify** (untangle + harmonize + fit-to-screen in one undoable click).
  - Surfaced both directly in the Studio Polish popover, Mobile More sheet, and Personal Workspace Customizer.

- [x] **P4.3 — Personal Workspace Customizer & First-Visit Simplicity**
  - Upgraded `src/components/StudioStyleDrawer.tsx` into a two-tab **Personal Workspace Studio** (*Layout & Comfort* + *Fonts, Color & Motion*): Toolbar Position (`Top / Bottom / Left`), Button Size (`Compact / Balanced / Large Touch`), Default Drawing Feel (`Sketchy / Crisp`), Handedness Flip (`Right / Left`), Pin/Hide Extra Toolbar Tools, and 1-Click Board Looks.
  - Added a 3-step skippable first-visit Quick Tips strip that permanently disappears once dismissed.

- [x] **P4.4 — Universal Accessibility & Inclusion**
  - Added WCAG AAA **High-Contrast Mode** (light & dark), **Interface Text Scale** (`100% / 115% / 125%`), global `:focus-visible` keyboard rings, `prefers-reduced-motion` instant spring snapping, and spatial reading-order `Tab / Shift+Tab` canvas cycling (`getNextKeyboardFocusElementId`) with `aria-live="polite"` announcements.

- [x] **P4.5 — Bounded LRU RoughJS Drawable Cache (120fps Canvas Performance)**
  - Added `src/utils/roughDrawableCache.ts` (`RoughDrawableCache`, 1800-entry LRU cache) wired into `WhiteboardEditor.tsx` alongside viewport culling so panning and zooming never regenerate RoughJS geometry.

---

## Verification & Quality Gates
1. **Unit Tests (`npx --yes tsx --test`)**: Dedicated deterministic test suites for IndexedDB/blob/checkpoint logic, Mermaid sync, spring viewport physics, visual diffing, SQL/JSON parsers, `.excalidrawlib` import/export, and Phase 4 personalization, pinch-zoom, keyboard order, and RoughJS LRU caching.
2. **Build & Lint Gate**: Clean `compile_applet` + `lint_applet` with zero TypeScript or syntax errors.
3. **Browser E2E Verification (`playwright-cli`)**: Live headless Chromium checks across Desktop (`1440x900`), Tablet (`768x1024`), and Mobile (`390x844`) verifying Local Vault Inspector, returning-user continuity, persistent local milestones, Unified `Cmd+K`, Mermaid Sync, Spring Navigation, Visual Diff, SQL DDL, 1-Click Auto-Beautify, 1-Click Board Looks, Personal Workspace Customizer, Mobile bottom sheet, and zero console errors.
