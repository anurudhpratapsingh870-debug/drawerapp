# Calque Studio Suite — Hardened 500-Method QA & Competitor Parity Playbook

- **Document ID**: `CALQUE-QA-500-V2`
- **Target System**: Calque Studio Suite (8 Flagship Studios + Unified Workspace & Enterprise Platform)
- **Total Hardened Methods**: **500** (`M-001` through `M-500`)
- **Benchmarked Competitors**: **18 Real Industry Leaders** (2 per studio, pre-analyzed below)
- **Baseline Reference**: Round-1 102-Method Audit (`qa_reports/00_executive_qa_summary.md` through `09_workspace_enterprise_qa.md`)

---

## 1. Real QA Team Execution Architecture (6 Passes × 3 Tiers)

To guarantee zero blind spots—down to every individual button, tooltip, `aria-label`, shortcut, corrupt input, and pixel alignment—execute every release using **3 execution tiers** across **6 mandatory QA passes**:

### Execution Tiers
| Tier Tag | Mechanism | Scope | Target Runtime |
| :--- | :--- | :--- | :--- |
| **`[UNIT]`** | Vitest pure-function assertions | Math, CSV/SQL/DSL/BPMN/ORM parsers, RBAC guards, cost/health calculators | `< 15s` |
| **`[AUTO-SWEEP]`** | Playwright DOM/Layout/Network Crawler | Every `<button>`, `[role="tab"]`, `<select>`, modal, `scrollWidth > clientWidth` clipping, bounding-box overlaps, missing `aria-label`, console/4xx/5xx errors across **3 viewports (`1440×900`, `1280×800`, `900×800`) × 2 themes (`Light`, `Dark`)** | `< 90s` |
| **`[E2E]`** | Playwright Multi-Context & File I/O Tests | Incognito Guest Open Sessions, offline `setOffline(true)` IndexedDB reload, real file downloads (`.png`, `.svg`, `.bpmn`, `.prisma`, `.csv`, `.velum.json`), 2-tab `/deck-live/:id` & `/room/:id` sync, RBAC/API rejection handling | `< 4m` |
| **`[MANUAL]`** | Interactive Human-Style Browser QA | Freehand brush pressure/taper feel, node/connector/frame dragging, obstacle routing visuals, transition smoothness, screenshot inspection, subtle UX friction | `~15m / studio` |

### The 6 Mandatory Passes Per Studio
1. **Pass A — 100% UI Control & Button Sweep (`[AUTO-SWEEP]`)**: Click every header, rail, toolbar, popover, context-menu, and inspector control; confirm zero no-ops, proper disabled states, and accessible labels.
2. **Pass B — Layout, Clipping & Theme Contrast (`[AUTO-SWEEP]` + `[MANUAL]`)**: Verify `1440×900`, `1280×800`, `900×800` in Light & Dark Mode; zero occluded buttons, clipped columns, wrapped badges, or white-on-white controls.
3. **Pass C — Keyboard, Mouse & Canvas Ergonomics (`[MANUAL]` + `[E2E]`)**: Test all shortcuts from `ShortcutsModal`, `Escape` dismissal, `Delete`/`Backspace`, `Shift`-resize, `Alt`-hover, double-click vs. single-click, and undo/redo.
4. **Pass D — Negative, Corrupt & Stress Inputs (`[UNIT]` + `[E2E]`)**: Test 0-match searches, empty boards, malformed JSON/CSV/SQL/HCL, invalid IDs/tokens, `100+` nodes, and 120-char labels.
5. **Pass E — Security, Roles, Offline & Multi-Tab Sync (`[E2E]` + `[MANUAL]`)**: Enforce `Host`/`Participant`, `Viewer`/`Admin`, `24h Open Session` expiry in incognito, IndexedDB offline survival, and `0` unhandled `403`/`500` responses.
6. **Pass F — Round-1 Regression & Competitor Parity Grading (`[MANUAL]`)**: Re-test every Round-1 defect (`FIXED` / `STILL BROKEN` / `REGRESSED`) and score `1–5` against the 2 benchmarked competitors.

### Severity & Defect Ticket Standard
- **`P0 (Blocker)`**: Data loss, React crash/duplicate keys, security/RBAC/lock bypass, silent false-success on corrupt/403 actions.
- **`P1 (Critical)`**: Broken core studio workflow, invalid exported code/XML/CSV, broken mouse ports, completely missing advertised features.
- **`P2 (Major)`**: Occluded buttons, clipped table columns, broken shortcuts (`Escape`/`Cmd+E`/`Delete`), missing animations, `<1024px` hidden panels.
- **`P3 (Minor)`**: Truncated headers, legacy `velum`/`ARCHITECT` strings, missing `aria-label`s, minor contrast/alignment polish.

---

## 2. Pre-Analyzed Competitor Benchmark Intelligence (18 Real Competitors)

| Studio | Competitor 1 (Strengths to Match) | Competitor 2 (Strengths to Match) | Calque Round-1 Gaps to Harden |
| :--- | :--- | :--- | :--- |
| **1. Trace** | **Excalidraw**: Signature roughness `0/1/2`, zero-conflict shortcuts (`Alt+Z` + `Esc`), rich wireframe kits, lossless SVG/PNG export with embedded scene | **tldraw**: Fluid vector/pen feel, "Make Real" selection-to-code HTML/React, clean image crop & `Shift` aspect ratio, responsive toolbar | Fix toolbar overlap (`20.7px`), inverted `Shift`-resize, missing `Circle Mask` & `Washi Tape`, `Escape` Zen exit, `C`/`L`/`Cmd+E` shortcuts, Dark Mode active pill contrast |
| **2. Huddle** | **FigJam**: Instant `/` cursor bubble next to cursor, playful stamps + bounce, open sessions, AI sticky clustering, audio timer | **Miro**: Enterprise facilitation locks (unbypassable), bulk stickies with color preservation, 2×2 matrix snapping, Doc cards, multi-round voting | Fix `type: 'sticky'` filter bug in Magic Sort/2×2/Stamps, Participant `Alt+L` lock & Reveal bypasses, Doc Card `callout` variant bug, 1–5 Alignment Scale, Bulk color ignore |
| **3. Schema** | **Eraser.io**: Dual-pane live DSL, Terraform `.tf` ingestion/generation, Prisma/Drizzle export, architecture docs | **dbdiagram.io**: Gold-standard DBML Crow's Foot (`>`, `<`, `||`, `o<`), clean SQL DDL round-trip, column notes/dictionary | Fix Prisma `@relation` & Drizzle `.references()`, reverse `>` Crow's Foot, BOM billing plain shapes, HCL drift ignore, missing ADR/Blast Radius/Data Dict/Tags/TF export |
| **4. Plan** | **Linear**: Blazing-fast Kanban + Triage + Cycles, accurate header-mapped CSV import, blocking/blocked-by graph, real milestone dates | **Jira Product Discovery**: Impact/Effort prioritization matrices, capacity/effort modeling, multi-criteria filtering, stakeholder roadmaps | Fix positional CSV parser (`W2028` bug), Swimlane WIP miscount (`0/3`), `Plan->Deck` `W0-Wundefined`/`0 pts`, Roadmap bar missing priority/owner, `By Epic` swimlane |
| **5. Frame** | **Figma**: Exact device frames + orientation flip, Flexbox Auto-Layout (drag-reorder & cross-frame), `Alt` sibling pixel guides, Dev Mode CSS parity, `@1x/@2x/@3x` slicing | **Framer**: Production transitions (`Slide Left`), responsive edge-drag breakpoints, true CSS/React/Tailwind parity | Fix `Slide Left` zero animation, clickable `Disabled` buttons, wrong Tailwind spacing (`p-5`/`rounded-[10px]`), `START` screen ignore, artboard edge resize, Asset Slicing |
| **6. Flow** | **Lucidchart**: Multi-pool swimlanes, clean orthogonal obstacle-avoiding routing, readable auto-placed branch labels | **Camunda Modeler**: Strict BPMN 2.0 shapes (diamond XOR, SVG event/task icons, `End Error`, `Script Task`), cycle linting, parallel `AND` token simulation, `<bpmndi:BPMNDiagram>` XML | Fix swallowed mouse `+` port, `200%->101%` Auto-Fix math, obstacle-crossing connectors, `AND` parallel simulation, missing Complexity bar & BPMN DI XML |
| **7. Atlas** | **Spotify Backstage**: Service Catalog (`Tier-1`, language, owner), runtime SLA/health telemetry, runbook/on-call/repo links | **IcePanel**: C4/VPC topology containment, upstream/downstream dependency & blast-radius impact, technology filtering | Resolve Atlas vs. Schema split (Mind Map vs. SRE Catalog), fix 340px right-sidecar column clipping (`Table 5`/`Matrix 7`), `0`-match search dimming, Pitch `[[WikiLinks]]` |
| **8. Deck** | **Pitch**: Left-rail drag-reorder, dual-screen presenter + pauseable timer + notes at all widths, crisp 16:9 vector PDF, comments/approvals, slide analytics | **Gamma**: Fast card/layout switching without blanking data, smooth 60fps transitions, clean responsive stage | Fix live poll persistence (`commitDeckState`) & bar CSS transitions, left-rail `draggable`, `@media print` 16:9 PDF, `/room/:id` comments & Approve, `<1024px` notes |
| **9. Workspace** | **Notion Enterprise**: Persistent global Inbox, deep search across all content, strict Teamspace RBAC, Universal Importer, clean embeds | **Miro Enterprise**: Project Spaces health, interactive pan/zoom embeds, strict guest session expiry, deterministic backups | Fix `403` optimistic RBAC invite + enforce Viewer role, 24h Open Session `/api/share` expiry, Cloud Import duplicate `scene_cloud_arch` key, false-success corrupt Vault restore, Embed pan & 404 |

---

## 3. 4-Dimension UI, Working Reliability, Maturity & Competitor Polish Rubric

Pass/fail checks alone miss shallow stubs and poor UX. Every studio in Round 2 is judged across **4 weighted dimensions (`1–5` scale)** against its 2 real competitors:

| Dimension | Weight | What QA Judges (Beyond "Button Clicked") | Example Failure Caught in Round 1 |
| :--- | :-: | :--- | :--- |
| **A. UI & Visual Craft** | **25%** | Zero overlap/clipping at `1440px`, `1280px`, `900px`; clean truncation + tooltips; icon consistency; WCAG `>= 4.5:1` Light & Dark contrast | Sketch `20.7px` occluded toolbar button; Atlas clipped `WEIGH` / `CHECKLIST ROLL-UP`; Dark Mode white-on-white toggles |
| **B. Working Reliability & Data Integrity** | **30%** | `0` console errors, `0` duplicate React keys, `0` silent `403`/`500` masked by green banners; true round-trip parsing of exported `.csv`/`.prisma`/`.ts`/`.bpmn`/`.png`; reload & multi-tab persistence | Plan CSV `W2028 W4` date corruption; Workspace `403` green invite & corrupt Vault false-success; Deck poll votes lost on reload |
| **C. Product Maturity & Completeness** | **25%** | Zero stubbed/mismatched variants, zero unmounted dead inspector panels, enforced RBAC/Participant locks & incognito expiry, predictable industry shortcuts | Huddle `Doc Card` using `callout` & Participant `Alt+L` lock bypass; Trace inverted `Shift` aspect lock; Atlas SRE catalog gaps |
| **D. Competitor-Grade Polish & "Feel"** | **20%** | Smooth CSS/canvas animations, natural drag/snapping physics, obstacle avoidance, context-aware placement, zero legacy `velum`/`ARCHITECT` copy | Frame `Slide Left` zero animation; Flow `Step A -> Step B` cutting through obstacle; Deck static laser dot without trail |

### Studio Maturity Scale (`1–5`)
- **`1 — Broken / Stub`**: Core workflow missing, crashes, corrupts data, or security/RBAC bypassed.
- **`2 — Early Prototype`**: UI exists, but key actions no-op, exports are invalid, or heavy layout clipping occurs.
- **`3 — Functional Beta`**: Main happy path works, but lacks polish, animations, keyboard parity, or edge-case hardening.
- **`4 — Production Parity`**: Clean UI across viewports & themes, accurate exports/persistence, enforced security—matches competitors.
- **`5 — Best-in-Class`**: Matches competitor standards *and* executes Calque's cross-studio differentiators seamlessly.

### Round-2 Studio Release Gate Scorecard Template
A studio clears the release gate only with **`0` P0**, **`0` P1**, **`>=95%` pass rate**, and **`>=4.0 / 5.0` weighted parity**:

| Studio | UI Craft (25%) | Reliability (30%) | Maturity (25%) | Polish & Feel (20%) | Weighted Score | Release Gate |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| 1. Trace *(vs. Excalidraw / tldraw)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 2. Huddle *(vs. FigJam / Miro)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 3. Schema *(vs. Eraser.io / dbdiagram.io)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 4. Plan *(vs. Linear / JPD)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 5. Frame *(vs. Figma / Framer)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 6. Flow *(vs. Lucidchart / Camunda)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 7. Atlas *(vs. Backstage / IcePanel)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 8. Deck *(vs. Pitch / Gamma)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |
| 9. Workspace *(vs. Notion Ent. / Miro Ent.)* | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5` | `_ / 5.0` | `PASS / HOLD` |

---

## 4. Hardened 500-Method QA Catalog (`M-001` – `M-500`)

---

### STUDIO 1: Calque Trace (`/sketch` & `/app/sketch`) — 55 Methods (`M-001` – `M-055`)
*Benchmarks: Excalidraw & tldraw | Key Files: `WhiteboardEditor.tsx`, `SketchDesignShell.tsx`, `AIStudioDrawer.tsx`, `SmartExportModal.tsx`, `TraceReferenceModal.tsx`, `RichCanvasTextEditor.tsx`, `traceEngine.ts`*

#### Pillar 1: Creation, Brushes & Editing (`M-001` – `M-011`)
- **`M-001` `[MANUAL]` Freehand Pen (`P` / `7`) & Pressure/Velocity Taper**: Select `P`, draw fast vs. slow strokes; verify smooth variable-width ink without jagged polygon artifacts. *(vs. tldraw)*
- **`M-002` `[MANUAL]` Complete 5-Brush Preset Fidelity**: Switch `Fineliner`, `Calligraphy`, `Highlighter`, `Marker`, and `Washi Tape` in Sketch brush popover; verify all 5 presets exist (no silent fallback of `washi` to `calligraphy`) and render distinct stroke physics.
- **`M-003` `[MANUAL]` Translucent Highlighter Layering (`M`)**: Draw Highlighter over dark text at default translucent opacity; verify underlying text remains crisp and readable (`Excalidraw` parity).
- **`M-004` `[MANUAL]` Organic Rough (`1–2`) vs. Architectural Clean (`0`)**: Toggle `Sloppiness` (`0/1/2`) and `Edges` (`Sharp`/`Round`) on both newly drawn shapes and multi-selected existing shapes; verify availability even when `freedraw` is active.
- **`M-005` `[MANUAL]` Core Geometry Primitives (`R`, `D`, `O`, `L`)**: Draw Rectangle (`R`/`2`), Diamond (`D`/`3`), Ellipse (`O`/`4`), and Line (`L`/`6`); verify Shift-constrained perfect square/circle/45° line snapping.
- **`M-006` `[MANUAL]` Typography Text Node (`T` / `8`) & Font Families**: Place text node, switch font families (`Sans`, `Serif`, `Mono`, `Handwriting`), sizes, and alignment via `FloatingTextToolbar`.
- **`M-007` `[MANUAL]` Inline Double-Click Text Editing Inside Shapes**: Double-click Rectangle, Diamond, Ellipse, and Sticky; type multi-line text, press `Cmd/Ctrl+Enter` or `Escape` to commit, verify centered bounds without clipping.
- **`M-008` `[MANUAL]` Eraser Tool (`E` / `0`) & Spring-Hold `E`**: Click unlocked elements with Eraser to delete; test holding `E`, erasing, and releasing `E` to snap back to Select (`V`).
- **`M-009` `[MANUAL]` Eyedropper Color Sampling (`I`)**: Press `I`, sample stroke/fill color from an existing colored shape or pasted image, verify `ColorStudioPopover` / active color updates accurately.
- **`M-010` `[AUTO-SWEEP]` Keep Tool Active Lock (`Q`)**: Toggle `Q` ON, draw 3 rectangles consecutively without re-selecting `R`; toggle `Q` OFF and verify tool reverts to Select (`V`) after 1 shape.
- **`M-011` `[MANUAL]` Undo / Redo History & History Scrubber**: Perform 10 mutations (draw, move, style, delete), press `Cmd/Ctrl+Z` (10×) and `Cmd/Ctrl+Shift+Z` (10×), plus inspect `StudioBottomTabsAndHistory` scrubber.

#### Pillar 2: Studio Signature Mechanics (`M-012` – `M-024`)
- **`M-012` `[MANUAL]` Callout Pin Auto-Increment & Shortcut (`C`)**: Verify `C` resolves cleanly vs. Comment Pin (`C`) and Cylinder (`C`); place 3 Callout Pins and confirm labels auto-increment `1 -> 2 -> 3` even after deleting `#2`.
- **`M-013` `[MANUAL]` Callout Pin Elastic Leader-Line Drag**: Drag the circular pin head independently from the caption pill (`leaderOffset`); verify the leader line stretches smoothly without detaching.
- **`M-014` `[MANUAL]` Wireframe Kit Placement & Double-Click Padding**: Open Library (`Shift+L` / verify `L` conflict) -> `Lo-Fi Wireframes`; place `Input`, `Button`, and `Card`; double-click to edit text and verify `RichCanvasTextEditor` aligns cleanly with `wire-card` media offset and `wire-input` left padding.
- **`M-015` `[E2E]` Selection-Scoped Wireframe-to-Code Synthesis**: Select *only* 2 wireframe cards (with 5 other shapes unselected on canvas), invoke `AI Wireframe-to-Code` -> verify modal opens dual-pane React + Tailwind TSX + live `<iframe srcDoc>` preview scoped to the selection.
- **`M-016` `[E2E]` Wireframe-to-Code Offline AST Fallback**: When `/api/ai/wireframe-code` has no Gemini key, verify graceful deterministic AST fallback without throwing unhandled `503` user-blocking errors.
- **`M-017` `[MANUAL]` Smart Shape Recognition (600ms Hold vs. Auto-Straighten)**: Draw rough circle/rectangle and hold still `600ms` before pointerUp AND test `Auto-straighten ink ON`; verify crisp geometric vector conversion and `"Clean to ..."` chip.
- **`M-018` `[MANUAL]` Port-Snapping Arrow Connectors (`A` / `5`)**: Connect two shapes with Straight (`Sharp`), Curved, and Elbow arrows; drag/resize both shapes and verify real-time port tracking and perpendicular exit angles.
- **`M-019` `[MANUAL]` Inline Type-to-Flow (`A -> B -> C`) & `Tab` Branching**: Test `/` slash menu (`CanvasSlashMenu`) and typing `Tab` / `Shift+Enter` while editing a shape to spawn connected next/sibling nodes.
- **`M-020` `[MANUAL]` Dark Mode & Curated Mineral Palette Harmonization**: Toggle Dark Mode + select `Cobalt Architectural` / `Prussian Blueprint`; verify existing elements harmonize legibly (no dark-on-dark strokes) and active toggles (`Top Bar`, `Balanced`) are NOT white-on-white.
- **`M-021` `[MANUAL]` Image Paste (`Cmd+V`) & Crop Masks (`Circle Mask`)**: Paste PNG via clipboard or tool `9`, open Image Mask controls (verify reachable in Sketch, not stranded in dead `InspectorSidebar`), apply `Circle`, `Rounded`, `Rect` masks.
- **`M-022` `[MANUAL]` Image `Shift`-Resize Aspect Ratio Lock**: Resize pasted image *with* `Shift` held vs *without* `Shift`; verify `Shift` preserves aspect ratio (fixing Round-1 inverted `Shift` bug).
- **`M-023` `[MANUAL]` Reference Image Overlay (`TraceReferenceModal`)**: Open Reference/Tracing overlay, adjust opacity/pin lock, trace over reference image, and toggle visibility cleanly.
- **`M-024` `[MANUAL]` Web Embed Modal (`SketchWebEmbedModal` / Overlay)**: Insert an interactive web embed frame, verify URL sanitization (blocks `javascript:` XSS), resize/pan around it cleanly.

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-025` – `M-032`)
- **`M-025` `[E2E]` High-Res PNG Export (`2×` / `3×` HD + Transparent)**: Press `Cmd/Ctrl+E` (and `Cmd+Shift+E`), enable `Transparent background`, select `2×`, download PNG, verify actual PNG dimensions (`2×`), alpha channel, and anti-aliased Elbow arrow preview thumbnail.
- **`M-026` `[E2E]` Vector SVG Export & Embedded Scene Re-Import**: Export SVG (transparent & solid), inspect downloaded XML (`<svg>` valid, readable fonts/paths, zero missing `<g>`), and re-import into Trace (`Excalidraw` parity).
- **`M-027` `[E2E]` Export Modal Live Preview Parity**: With bound Elbow arrows, Washi/Highlighter strokes, and Circle-masked images on canvas, verify Export modal `Live preview` matches final downloaded PNG/SVG.
- **`M-028` `[E2E]` JSON Scene Export & Re-Import**: Export `.excalidraw` / `.calque.json`, clear canvas, re-import, verify exact element IDs, bindings, and styles restore.
- **`M-029` `[MANUAL]` Cross-Studio Bridge: Trace -> Frame (`Graduate Wireframe to Frame`)**: Select wireframe layout in Trace, trigger `Promote To -> Frame`, verify artboards and UI components map cleanly in `/app/frame`.
- **`M-030` `[MANUAL]` Cross-Studio Bridge: Trace -> Deck (`Present Live in Deck`)**: Promote Trace board to Deck; verify live portal renders without `"PERSIST_IDB_CHECK"` or overlapping frame borders.
- **`M-031` `[E2E]` Multi-Format Export Scope (`Selection Only` vs. `Full Canvas` vs. `All Boards`)**: Export with 2 of 10 shapes selected and `Selection Only` checked; confirm only those 2 shapes render in downloaded PNG/SVG.
- **`M-032` `[MANUAL]` Template Gallery (`NewCanvasTemplateModal` / `TemplateStudioView`)**: Open Templates in Trace, insert a template with non-overlapping placement, verify existing canvas elements aren't overwritten.

#### Pillar 4: Shortcuts, Navigation & Canvas Ergonomics (`M-033` – `M-038`)
- **`M-033` `[MANUAL]` Zen Focus Mode (`Alt+Z` & `Escape` Restore)**: Press `Alt+Z` -> confirm `0` visible floating toolbars; press `Escape` -> verify toolbars restore cleanly (fixing Round-1 `Escape` bug and `Z`/`Alt+Z` conflict).
- **`M-034` `[MANUAL]` Hand Pan (`H` / Space-drag), Zoom (`+/-`, `Shift+1` Fit, `Cmd+0` 100%)**: Pan across large canvas, verify Rulers (`CanvasRulersOverlay`) and Minimap (`CanvasMinimapOverlay`) sync smoothly.
- **`M-035` `[MANUAL]` Find & Replace (`FindReplacePanel` / `Cmd+F`)**: Search shape text on canvas, replace `"Checkout"` with `"Payment"` across single/all matches, verify Undo reverts all replacements.
- **`M-036` `[AUTO-SWEEP]` Command Palette (`Cmd/Ctrl+K`) in Trace**: Open `UnifiedCommandPalette`, test filtering commands, executing an action, and closing on `Escape`.
- **`M-037` `[MANUAL]` Multi-Select Uniform Spacing Pills**: Select 8 tightly stacked shapes; verify `"Adjust uniform spacing"` pills do not overlap each other illegibly and evenly distribute gaps on click.
- **`M-038` `[MANUAL]` Multi-Page / Board Tabs (`StudioBottomTabsAndHistory`)**: Add Board 2 & Board 3, rename, reorder/switch, delete a board, verify per-board viewport zoom and undo isolation.

#### Pillar 5: Sharing, Permissions & Collab (`M-039` – `M-042`)
- **`M-039` `[MANUAL]` Comment Pin Threads (`CanvasShareReviewModal`)**: Drop a review comment pin, reply, resolve thread, reopen thread, verify pin position stays anchored on zoom/pan.
- **`M-040` `[E2E]` Offline Share URL Hash (`#calque-board=...`)**: Generate offline hash link, open in fresh tab, confirm board reconstructs deterministically without server dependency.
- **`M-041` `[MANUAL]` Laser Pointer (`K` / Hold `K`)**: Activate Laser Pointer, draw temporary fading highlight trail over canvas shapes, verify auto-fade without mutating scene elements.
- **`M-042` `[MANUAL]` Canvas Context Menu (`CanvasContextMenu`)**: Right-click single shape, multi-selection, and blank canvas; verify Bring Forward, Send Backward, Group/Ungroup, Copy as PNG/SVG, Lock, Delete.

#### Pillar 6: Persistence & Offline Resilience (`M-043` – `M-046`)
- **`M-043` `[E2E]` True Offline IndexedDB Edit + Instant Refresh (`<450ms`)**: Toggle `context.setOffline(true)`, draw a shape, reload *immediately* (`beforeunload` flush test), verify zero data loss from `velum_offline_vault_v2`.
- **`M-044` `[E2E]` Multi-Board + Uploaded Image Blob Persistence**: Upload PNG, switch boards, reload offline, verify image blob restores from IndexedDB `blobs` store.
- **`M-045` `[E2E]` Local Vault Panel (`LocalVaultPanel`) Storage Meter & Quarantine**: Check Vault size calculation updates live after edits and handles corrupted scene records gracefully via `validateAndQuarantineScenes`.
- **`M-046` `[E2E]` Server Sync Conflict Handling (`/api/workspace/state`)**: Edit offline, go online, verify offline edits aren't silently wiped by stale server snapshot.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-047` – `M-050`)
- **`M-047` `[MANUAL]` Empty Canvas Export & AI Compile Guard**: Click Export and `Wireframe to Code` on a completely blank board; verify friendly validation message instead of crash or blank PNG.
- **`M-048` `[E2E]` 200-Element Pan/Zoom Frame Rate & Memory Check**: Spawn 200 sketchy shapes + 50 bound arrows; pan/zoom continuously and verify no frame freeze or console error.
- **`M-049` `[MANUAL]` Corrupt / Oversized Image Drop**: Drop a 0-byte `.png` or `.txt` renamed to `.png`; verify graceful error toast without breaking canvas render loop.
- **`M-050` `[UNIT]` XSS / HTML Injection in Shape Text & Embeds**: Type `<img src=x onerror=alert(1)>` in text shapes and `Wireframe to Code` output; verify proper escaping and iframe sandbox isolation.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-051` – `M-055`)
- **`M-051` `[AUTO-SWEEP]` Header & Floating Toolbar Collision (`1440px`, `1280px`, `900px`)**: Verify `Toggle Sketch Style & Properties` has `0px` overlap with `Excalidraw Sketch Tools`, and `Sketch Title` has clean truncation/tooltip.
- **`M-052` `[AUTO-SWEEP]` Style Drawer Bounds & Hex Input Width**: Verify `CANVAS PAPER` swatches are unclipped at `768px` height and `Stroke hex`/`Fill hex` inputs display full `TRANSPARENT` / `#FFFFFF`.
- **`M-053` `[AUTO-SWEEP]` Dark Mode Contrast Audit**: Verify every active toggle, button, dropdown, and placeholder (`"Press ⌘K for Quick Finder"`) passes WCAG `>= 4.5:1` contrast without overlapping glyphs.
- **`M-054` `[AUTO-SWEEP]` Mobile Studio Chrome (`390×844`)**: Open `/app/sketch` at mobile width; verify `MobileStudioChrome` renders reachable tools and Zen exit works via tap.
- **`M-055` `[E2E]` Marketing Landing (`/sketch`) Links & Interactive Demo**: Visit `/sketch`, test interactive `HeroInteractiveCanvas`, verify zero dead buttons/404s and CTA routes cleanly to `/app/sketch`.

---

### STUDIO 2: Calque Huddle (`/workshop` & `/app/workshop`) — 55 Methods (`M-056` – `M-110`)
*Benchmarks: FigJam & Miro | Key Files: `WorkshopBoardShell.tsx`, `BulkStickyModal.tsx`, `MagicSortPopover.tsx`, `WorkshopAiAssistModal.tsx`, `WorkshopBreakoutOverlays.tsx`, `WorkshopCommentsDrawer.tsx`, `WorkshopEstimationModal.tsx`, `WorkshopRandomizerPopover.tsx`, `TalktrackModal.tsx`, `huddleEngine.ts`, `canvasAudioEngine.ts`*

#### Pillar 1: Creation, Stickies & Widgets (`M-056` – `M-066`)
- **`M-056` `[MANUAL]` Native Sticky Note Creation (`S`) Across All Viewport Quadrants**: Press `S`, click top, middle, and bottom (`y > 750`) of viewport; verify uniform square sticky dimensions (fixing tall vertical strip bug near bottom edge).
- **`M-057` `[MANUAL]` Sticky Picker Popover Click-Through & Active State**: With Sticky Picker open, click canvas -> verify sticky places or popover closes cleanly without leaving BOTH `Sticky Note` and `Section Container` visually highlighted.
- **`M-058` `[MANUAL]` Bulk Sticky Notes Paste & Shortcut (`Shift+S` vs. Section)**: Verify `Shift+S` matches documented shortcut; paste 6 lines, Columns=`3`, select **`Warm Coral`** (verify swatch `aria-label` & `title`), spawn -> confirm all 6 stickies use chosen color (fixing rainbow-override bug) and non-overlapping placement.
- **`M-059` `[MANUAL]` Bulk Sticky Organic Jitter & Column Math**: Test Columns `1` through `6` with 1–12 lines; verify clean grid + subtle organic rotation (`jitter`) and zero `-180px` spacing badge overlap.
- **`M-060` `[MANUAL]` Section Containers & Frame Wrapping**: Wrap 4 stickies in a Section Container, rename section, drag section -> verify all enclosed stickies move cleanly inside.
- **`M-061` `[MANUAL]` Collaborative Long-Form Doc Card (`workshop-doc`)**: Insert `Doc Card`, double-click, write `# Heading`, `**Bold**`, and `- [ ] Checklist` -> verify `workshop-doc` renderer (NOT `callout` pin `'1'`) renders full multi-line Markdown headings & interactive checkboxes!
- **`M-062` `[MANUAL]` 1-to-5 Team Alignment Scale**: Insert Alignment Scale -> verify 1-to-5 scale (`1 Low` to `5 High`, NOT static 1–10 primitives with leaked `'light'` text), drag numbered token to `4`, verify real-time distribution histogram updates.
- **`M-063` `[MANUAL]` Icebreaker Drawer & Random Prompt + Reply Spaces**: Open Icebreaker drawer, click `"Draw Random Prompt"`, verify prompt card spawns with attached collaborator reply slots (`WorkshopRandomizerPopover` / Widgets).
- **`M-064` `[MANUAL]` Estimation Poker / Sizing (`WorkshopEstimationModal`)**: Open Estimation modal, pick Fibonacci/T-shirt deck, submit team estimates, reveal consensus, and spawn estimated cards.
- **`M-065` `[MANUAL]` Talktrack Audio/Walkthrough (`TalktrackModal`)**: Record/preview a workshop walkthrough track or script, attach to board, verify playback controls.
- **`M-066` `[AUTO-SWEEP]` Widgets Flyout Icon & Label Parity**: Inspect all tiles in Widgets (`Doc Card`, `Alignment Scale`, `Bulk Stickies`, `Icebreaker Card`, `2×2 Matrix`); verify every tile has an SVG icon and clear tooltip.

#### Pillar 2: Studio Signature Mechanics (`M-067` – `M-080`)
- **`M-067` `[MANUAL]` 1-Click Magic Sort by `#Tag` on Native Stickies**: Create 6 native stickies (`type: 'sticky'`) tagged `#frontend` and `#database`, select all (`Ctrl+A`), run `Magic Sort -> Sort by Tag` -> verify all 6 native stickies cluster into `#FRONTEND` and `#DATABASE` columns (fixing `0 stickies` bug).
- **`M-068` `[MANUAL]` Magic Sort Selection Scoping & By Color / Sentiment**: Select only 4 of 10 stickies, run `Magic Sort`; verify unselected stickies remain untouched and `"By Color"` / `"By Author"` modes group cleanly without overlapping existing boards.
- **`M-069` `[MANUAL]` 2×2 Priority Matrix (`Value vs. Complexity`)**: Spawn `2×2 Matrix`, verify `"Major Bets"` / `"Value vs. Complexity"` preset availability and clean quadrant fills (fixing broken dark opaque `"Fill-Ins"` fill).
- **`M-070` `[MANUAL]` 2×2 Matrix Coordinate Snapping & Counter Increments**: Drag native `type: 'sticky'` notes into `"Major Bets"` / `"Big Bets"`; verify coordinates snap inside quadrant bounds (`snapX`/`snapY`), quadrant counter increments (`0 -> 1 -> 2`), and snap toast fires.
- **`M-071` `[MANUAL]` Ephemeral Cursor Chat (`/`)**: Press `/`, type `"Hello team!"` -> verify `/` is NOT leaked into input (`"You: /"`), pressing `Enter` anchors a floating speech bubble beside the cursor (NOT just a bottom toast), and smoothly fades after `6s`.
- **`M-072` `[E2E]` Focus Timer (`5:00`) + Web Audio Soundscapes (`Lo-Fi`, `Rain`, `Chimes`)**: Set `5m`, select `Lo-Fi Ambient Beats`, adjust Volume (`0%–100%`), test `Pause`/`Resume`/`Reset`/`+1m`, fast-forward/complete to `0:00` and verify chime plays with `0` `AudioContext` errors.
- **`M-073` `[E2E]` Live Dot-Voting Budget & Blind Mode**: Start Voting with `3` votes and `Blind Mode` ON; cast 3 votes, verify 4th click blocked, verify `🔒 Secret Vote` badge does NOT overlap sticky card text, and double-clicking a sticky during voting does NOT spawn an empty connected sticky.
- **`M-074` `[MANUAL]` Dot-Voting Reveal (Confetti & `#1` / `#2` Rank Badges)**: Click `"End Voting & View Results"`; verify celebration confetti triggers, canvas cards display `#1` and `#2` rank badges (not just `#1` `TOP`), and Leaderboard drawer matches exact vote counts.
- **`M-075` `[MANUAL]` Emoji Stamp Reactions on Native Stickies & Cards**: Arm `🔥` / `👍` Stamp tool, rapidly click both pre-existing template stickies, freshly created native `type: 'sticky'` notes, AND non-sticky cards; verify spring-bounce animation + counter pills increment cleanly, and clicking an already-armed stamp keeps it armed.
- **`M-076` `[MANUAL]` Live Emote Bursts (`👏`, `🎉`, `🔥`)**: Trigger live emote bursts from facilitation bar; verify floating animations rise smoothly without blocking canvas clicks.
- **`M-077` `[MANUAL]` Private Brainstorming Blind Mode (Author vs. Peers)**: Enable Private Brainstorming, create a new sticky (`My secret idea`) -> verify **the author CAN still read their own card** while other authors' cards are strongly blurred (`CanvasAriaMirror` must NOT leak raw text in DOM!).
- **`M-078` `[MANUAL]` Workshop AI Assist (`WorkshopAiAssistModal`)**: Run AI Assist actions (Summarize Cluster, Generate Ideas, Mind Map Starter Tree, Action Items); verify clean canvas insertion without overlaps.
- **`M-079` `[MANUAL]` Breakout Rooms / Overlays (`WorkshopBreakoutOverlays`)**: Open Breakout Overlays, assign/open breakout timers or sub-rooms, navigate back to main board smoothly.
- **`M-080` `[MANUAL]` Mind Map & Table Quick-Insert in Workshop**: Insert `createMindMapStarterTree` and `createWorkshopTableElement` (`workshopProEngine`); verify double-click cell editing and branch expansion.

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-081` – `M-086`)
- **`M-081` `[E2E]` Export Huddle Board as PNG / SVG / PDF**: Export board with stickies, doc cards, and 2×2 matrix; verify all text and reaction pills render in exported file.
- **`M-082` `[E2E]` Sticky Notes CSV / Miro `.rtb` Import**: Import `.csv` lines or `.rtb` board into Huddle; verify stickies preserve text, tags, and positions.
- **`M-083` `[MANUAL]` Cross-Studio Bridge: Huddle -> Plan (`Promote to Plan`)**: Convert prioritized `"Major Bets"` stickies into Calque Plan work items; verify titles/tags/owners carry over.
- **`M-084` `[MANUAL]` Cross-Studio Bridge: Huddle -> Deck (`Present Live in Deck`)**: Promote Huddle retro board to Deck; verify clean live portal summary slide.
- **`M-085` `[MANUAL]` Cross-Studio Bridge: Huddle -> Flow / Atlas**: Promote workshop flow stickies to Flow or Atlas; verify clean element mapping.
- **`M-086` `[E2E]` Action Items Markdown / JSON Export**: Export Workshop summary / action items from AI Assist or Comments drawer; verify valid formatting.

#### Pillar 4: Shortcuts & Navigation (`M-087` – `M-091`)
- **`M-087` `[MANUAL]` Workshop Shortcuts (`S`, `Shift+S`, `/`, `F`, `C`, `Escape`)**: Verify every shortcut in `ShortcutsModal` matches actual runtime behavior without conflicts.
- **`M-088` `[MANUAL]` Spotlight / "Bring Everyone to Me" (`facilitation:spotlight`)**: Toggle Spotlight in header, pan viewport, verify follower counter/sync state.
- **`M-089` `[MANUAL]` Raise Hand (`facilitation:raise-hand`) & Participant Queue**: Toggle Raise Hand, verify badge renders in facilitation bar and clears cleanly.
- **`M-090` `[MANUAL]` Multi-Select Alignment & Distribute**: Select 5 scattered stickies, use `SelectionQuickBar` Align Left / Distribute Horizontally / Tidy Grid; verify clean grid alignment.
- **`M-091` `[MANUAL]` Quick Stickies Chain (`Tab` / `Enter` While Editing)**: Press `Tab` while editing a sticky note to spawn an adjacent sticky immediately (`FigJam` parity).

#### Pillar 5: Permissions, Sharing & Security (`M-092` – `M-097`)
- **`M-092` `[E2E]` Facilitator Lock (`Gold` Badge & Participant Block)**: Apply `"Facilitator Lock"` on a frame; switch to Participant View and verify canvas drag, selection toolbar Unlock, and `Delete` are all blocked.
- **`M-093` `[E2E]` Facilitator Lock Bypass Check in Layers Panel (`Alt+L`)**: In Participant View, open `Layers & outline (Alt+L)` -> verify the lock icon/button on Facilitator-Locked frames is **disabled/blocked** (fixing Round-1 P0 bypass!).
- **`M-094` `[E2E]` Private Brainstorm Reveal Guard**: In Participant View, verify `"Reveal Private Brainstorm"` is **disabled or hidden** so standard participants cannot force-reveal everyone's hidden ideas.
- **`M-095` `[E2E]` Two-Tab WebSocket Sync (`cursor:chat`, `facilitation:emote`, Yjs)**: Open the same Huddle room in 2 tabs; verify cursor chat bubble, raised hand, and sticky edits sync over WebSocket.
- **`M-096` `[E2E]` Multi-Voter Blind Tally Isolation**: In 2-tab Voting with `3`-vote budget, cast 2 votes in Tab A and 2 in Tab B; verify per-peer vote budgets don't overwrite each other (`appState.votingSession` desync check).
- **`M-097` `[MANUAL]` Workshop Comments Drawer (`WorkshopCommentsDrawer`)**: Add, filter (`Open`/`Resolved`), mention, and jump-to-sticky comments cleanly.

#### Pillar 6: Persistence & Offline Resilience (`M-098` – `M-100`)
- **`M-098` `[E2E]` Offline Edits & Timer/Voting State Reload**: Edit stickies offline, reload page, verify stickies, reaction counts, and lock flags persist in IndexedDB.
- **`M-099` `[E2E]` Undo/Redo After Magic Sort & Bulk Stickies**: Undo (`Cmd+Z`) immediately after Magic Sort or Bulk Stickies; verify all stickies revert atomically in 1 step.
- **`M-100` `[E2E]` Scene Version History (`SceneHistoryDrawer`)**: Save checkpoint before workshop sorting, restore checkpoint, verify board reverts cleanly.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-101` – `M-105`)
- **`M-101` `[MANUAL]` Bulk Stickies Empty / 100-Line Stress Input**: Paste blank lines and 100 lines into Bulk Stickies; verify empty lines are skipped and 100 stickies spawn without freezing UI.
- **`M-102` `[MANUAL]` Magic Sort on 0 Stickies / Untagged Stickies**: Run `By #Tag` on stickies with no `#tags`; verify clear `"Untagged"` bucket or informative empty message.
- **`M-103` `[MANUAL]` Cursor Chat Long Text & Special Chars**: Type 200+ characters and emojis/HTML into `/` cursor chat; verify clean 140-char cap and pill wrapping without breaking layout.
- **`M-104` `[MANUAL]` Dot-Voting Reset Mid-Session**: Reset votes while Blind Mode is active; verify counts zero out and remaining budgets restore cleanly.
- **`M-105` `[MANUAL]` AudioContext Blocked / Muted Resilience**: Load `/app/workshop` without prior user gesture, toggle Lo-Fi soundscape; verify graceful resume on first click with zero uncaught Promise rejections.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-106` – `M-110`)
- **`M-106` `[AUTO-SWEEP]` Header Overflow When Timer + Voting + Spotlight Active (`1280px`)**: Activate Timer + Dot-Voting + Spotlight simultaneously at `1280×800`; verify `"Present"` button stays visible and never pushes off-screen.
- **`M-107` `[AUTO-SWEEP]` Board Title Truncation & Tooltip (`1280px`)**: Verify board title shows full tooltip on hover and clean sizing.
- **`M-108` `[AUTO-SWEEP]` Sticky & Bulk Modal `aria-label` Audit**: Confirm every color swatch (`Butter`, `Warm Coral`, etc.) and modal `×` button has valid `aria-label` and keyboard focus ring.
- **`M-109` `[AUTO-SWEEP]` Dark Mode Sticky & Matrix Legibility**: Switch to Dark Mode; verify sticky note dark-text contrast, 2×2 Matrix quadrant backgrounds, and Doc Card readability.
- **`M-110` `[E2E]` Landing Page (`/workshop`) Verification**: Visit `/workshop`, test interactive widgets/CTA links, verify `0` console/network errors.

---

### STUDIO 3: Calque Schema (`/architect` & `/app/architect`) — 55 Methods (`M-111` – `M-165`)
*Benchmarks: Eraser.io & dbdiagram.io | Key Files: `ArchitectWorkbenchShell.tsx`, `ArchitectDslPanel.tsx`, `ArchitectMapOverlays.tsx`, `ArchitectModelsView.tsx`, `ArchitectProposalsView.tsx`, `ArchitectReviewsView.tsx`, `ArchitectDocSplitPane.tsx`, `ErdTableEditorModal.tsx`, `architectDslEngine.ts`, `schemaEngine.ts`, `architectMapEngine.ts`, `architectFileImporters.ts`*

#### Pillar 1: Creation, ERD Tables & C4 Stencils (`M-111` – `M-121`)
- **`M-111` `[MANUAL]` Dual-Pane DSL & Visual ERD Sync**: Locate DSL editor (verify pane position & `Live ON`/`OFF` default), type `users` & `orders` entities with `pk` & `unique`, confirm `PK`, `FK`, and `UNIQUE`/`UQ` badges render cleanly without toast overlap.
- **`M-112` `[MANUAL]` Interactive ERD Table Editor (`ErdTableEditorModal`)**: Double-click or edit ERD table columns, add/remove/reorder columns, toggle `PK`/`FK`/`UQ`/`NN` flags and types, verify canvas table height updates.
- **`M-113` `[MANUAL]` C4 & Cloud Stencil Palette (`More C4 & Cloud stencils`)**: Verify all stencils (`Person`, `External`, `System`, `Container`, `Comp`, `SLA Tag`, `Status`) are visible without vertical clipping (`1280×800`) and drag/click cleanly onto canvas.
- **`M-114` `[MANUAL]` VPC Network Boundary Container Movement**: Place a `VPC Boundary` around 3 service nodes; drag the VPC Boundary -> verify enclosed services move together (`frame` parent-child containment, fixing Round-1 `rectangle` bug).
- **`M-115` `[MANUAL]` Attachable SLA Metric Pills (`REST`, `gRPC`, `Kafka`, `99.99% SLA`)**: Drag an `sla-pill` within 64px of a service node -> verify snap docking (`attachedToId`), parent-follow movement, and status dot color changes from green (`#10B981`) to amber/red on SLA breach.
- **`M-116` `[MANUAL]` Service Node Telemetry Health Tag (`PROD`/`OK`/`STAGE`/`WARN`/`OUTAGE`)**: Change node health status in `Properties`; verify canvas badge and optional crimson border highlight update.
- **`M-117` `[MANUAL]` Node Inline Formatting & `Model Record` Drawer**: Double-click service node to edit label/technology; verify `Model Record` drawer does not truncate technology text (`"Envoy · JWT / Ra..."`).
- **`M-118` `[MANUAL]` Outline Panel Synchronization**: Click `Production VPC Mesh` and nested nodes in `Outline`; verify canvas selects/pans to node AND `Properties` inspector updates immediately.
- **`M-119` `[MANUAL]` + Row / + Table Canvas Overlay Controls**: Verify `+ Row` and `+` table overlay buttons do not obscure ERD column text or collide with `SelectionQuickBar`.
- **`M-120` `[MANUAL]` Architecture Proposals / RFC View (`ArchitectProposalsView`)**: Create/edit an RFC proposal in Proposals view, insert `+ ADR` snippet, save, and link to board context.
- **`M-121` `[MANUAL]` Architecture Reviews & Verification Rules (`ArchitectReviewsView` / `Verify`)**: Run `Verify` rule checks (missing protocol labels, orphan nodes, missing owner/SLA); verify `Diagram Verification` panel does NOT occlude right-pane `Code & Schema` tabs.

#### Pillar 2: Studio Signature Mechanics (`M-122` – `M-137`)
- **`M-122` `[E2E]` SQL DDL Ingestion (Tab & `Ctrl+V` Paste)**: Paste PostgreSQL `CREATE TABLE` with inline `REFERENCES` and `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY` into `SQL DDL` tab AND via `Ctrl+V` on canvas; verify non-overlapping layout and intact FK connections.
- **`M-123` `[MANUAL]` Crow's Foot Cardinality Semantics (`-`, `<`, `>`, `<>`)**: Compile `users.id > orders.userId` and `users.id < orders.userId`; verify `1:N` puts Crow's Foot on `orders.userId` (FK side) and single bar `|` on `users.id` (PK side) (`dbdiagram.io` parity).
- **`M-124` `[MANUAL]` Crow's Foot Column Row-Height Snapping & Drag Persistence**: Connect column `users.id` to `orders.userId`, drag `users` vertically/horizontally -> verify endpoints stay locked to exact column row heights (`recomputeBoundArrows` must preserve row offset).
- **`M-125` `[MANUAL]` Crow's Foot Full Notation Glyphs (`||`, `o|`, `|<`, `o<`) & Connector Selection**: Click a connector line or `1:N` pill on canvas -> verify connector selects cleanly in `Properties` and renders optional (`o`) / mandatory (`|`) Crow's Foot glyphs.
- **`M-126` `[E2E]` Prisma Schema Export (`schema.prisma`) Accuracy**: Export from `Prisma` tab AND `Export Modal (Ctrl+Shift+E)`; verify `@relation(fields: [userId], references: [id])` sits on the child `orders` model (NOT `[id]` on `users`), no `userss` typo, and no duplicate `model orders` blocks.
- **`M-127` `[E2E]` Drizzle ORM Export (`schema.ts`) Accuracy**: Export from `Drizzle` tab AND `Export Modal`; verify `pgTable` preserves actual column types (`uuid`, `bigint`, NOT hardcoded `serial('id')`), emits `.references(() => users.id)` FKs, and deduplicates tables.
- **`M-128` `[MANUAL]` Multi-Level C4 Hierarchy Navigation (L1 -> L2 -> L3 + Breadcrumbs)**: Switch L1 Context, L2 Container, L3 Component; double-click/drill into `API Gateway`, navigate breadcrumbs back, and verify Present/Edit badges (`↗ User Flow`) don't leak across modes.
- **`M-129` `[E2E]` Architecture Drift Detection (Terraform HCL + JSON)**: Click `"Detect Drift"`, paste sample Terraform `.tf` HCL (`resource "aws_db_instance" "main" {}`) AND JSON state; verify HCL parses (not silently ignored!) and drifted/missing nodes highlight visually on canvas.
- **`M-130` `[E2E]` Live Cloud Cost Estimator & BOM Filtering**: Build EC2 + RDS + Redis architecture, open `BOM` tab; verify realistic tier-based pricing (not billing VPC boundary frames, plain text notes, or generic rectangles as `$25/mo` compute!) and valid CSV download.
- **`M-131` `[MANUAL]` Architecture Decision Records (ADR) Linking & Drawer**: Create `ADR-004: gRPC Migration`, link to a service node, verify canvas node displays clickable `ADR-004` badge that opens the ADR decision drawer.
- **`M-132` `[MANUAL]` Blast Radius & Dependency Impact**: Select a database node (`PostgreSQL 16`), click `"Blast Radius"`; verify upstream callers spotlight in blue and downstream consumer counts calculate accurately.
- **`M-133` `[MANUAL]` Data Dictionary Inspector**: Open `Data Dictionary` tab, search columns by name/type, verify data types, nullability (`NN`/`NULL`), `PK`/`UQ`, and FK references display cleanly.
- **`M-134` `[MANUAL]` Dynamic Tag Overlays (`#pci`, `#as-is`)**: Tag nodes with `#pci` and `#as-is`, click `#pci` in `Map Filters` bar; verify in-scope nodes spotlight and non-PCI nodes dim cleanly.
- **`M-135` `[MANUAL]` Architect Doc Split Pane (`Doc` / `Split` / `Canvas`)**: Toggle `Doc -> Split -> Canvas`; verify canvas NEVER blanks out until `Shift+1` (fixing Round-1 blank canvas regression) and markdown diagrams embed live.
- **`M-136` `[MANUAL]` Architect Flow Player (`ArchitectFlowPlayerBar`)**: Auto-trace request flows (`Auto-Trace Flow`), step forward/backward through `1 -> 2 -> 3`, verify animated dash flow and dimmed inactive nodes.
- **`M-137` `[MANUAL]` Architect Models Registry (`ArchitectModelsView`)**: Switch to `Models` view; inspect Service/Component table, filter by tier/status/owner, verify column/link accuracy.

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-138` – `M-143`)
- **`M-138` `[E2E]` Diagram-to-Terraform Scaffold (`main.tf`) Export**: Click `Export -> Terraform Scaffold`, download `main.tf`, verify valid HCL blocks (`aws_vpc`, `aws_db_instance`, `aws_elasticache_cluster`, `aws_instance`).
- **`M-139` `[E2E]` Terraform `.tf` Import (`parseTerraformToDsl`)**: Import a multi-resource `.tf` file; verify VPC, subnets, EC2/ECS, RDS, and connections spawn cleanly without overwriting unrelated workspaces unintentionally.
- **`M-140` `[E2E]` DBML Import & Export (`generateDbml`)**: Export DBML from Schema, re-import into DSL/DBML parser, verify tables and cardinality survive round-trip.
- **`M-141` `[E2E]` Mermaid / Draw.io Architecture Import**: Import a Mermaid flowchart/ERD and `.drawio` file into Schema; verify clean container and arrow mapping.
- **`M-142` `[MANUAL]` Cross-Studio Bridge: Schema -> Deck (`Present Live in Deck`)**: Promote architecture diagram to Deck; verify portal preview doesn't clip or overlap.
- **`M-143` `[E2E]` Export Modal Live Preview & Format Parity**: Open `Ctrl+Shift+E` with ERD tables; verify Export `Live preview` renders table columns (NOT blank empty rectangles!).

#### Pillar 4: Shortcuts & Navigation (`M-144` – `M-147`)
- **`M-144` `[MANUAL]` `Fit to Screen (Shift+1)` & Default Load Zoom**: Load `/app/architect` at `1280×800`; verify `"PostgreSQL 16"` and outer nodes are NOT clipped at initial zoom.
- **`M-145` `[MANUAL]` `Code & Schema` Tab Bar Visibility**: Check `DSL`, `SQL DDL`, `Prisma`, `Drizzle`, `Drift`, `BOM` tabs at default split width; verify all 6 tabs are visible or clearly scrollable without hidden truncation.
- **`M-146` `[MANUAL]` `Share` Modal `Escape` & Keyboard Focus**: Open `Share` modal, press `Escape`, verify modal closes cleanly (fixing Round-1 `Escape` ignore bug).
- **`M-147` `[MANUAL]` Present Mode vs. Edit Mode State Isolation**: Toggle Present mode on/off; verify Edit selection handles/`+` ports do NOT leak into Present mode and Present badges don't stick in Edit mode.

#### Pillar 5: Sharing, Permissions & Collab (`M-148` – `M-151`)
- **`M-148` `[E2E]` Schema Interactive Embed (`/embed/scene_cloud_arch`)**: Embed Schema board and inspect ERD + C4 rendering fidelity.
- **`M-149` `[E2E]` Architecture Review Sign-Off Workflow**: Submit review comment on `API Gateway`, approve proposal in `Reviews`, verify audit timestamp.
- **`M-150` `[E2E]` Multi-Tab DSL Compile Sync**: Edit DSL in Tab 1 (`Live ON`), verify Tab 2 receives updated table positions via Yjs/WS.
- **`M-151` `[MANUAL]` Map Filters (`Boundary`, `Service`, `Gateway`, `Event Bus`, `Cache`, `Datastore`, `Tier 1/2/Infra`)**: Toggle each filter chip individually and combined; verify canvas spotlights matching nodes.

#### Pillar 6: Persistence & Offline Resilience (`M-152` – `M-154`)
- **`M-152` `[E2E]` DSL + Canvas Sync Offline Reload**: Compile SQL DDL offline, reload page, verify both DSL code text and visual ERD tables restore identically.
- **`M-153` `[E2E]` Manual Layout Lock Across DSL Re-Compile**: Drag a compiled table manually (`Manual layout active`), add a column in DSL, verify moved table keeps its manual coordinates while gaining the new column.
- **`M-154` `[E2E]` Checkpoint Restore on Schema Refactor**: Save version snapshot before dropping a table, restore snapshot, verify table and FK connectors return.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-155` – `M-160`)
- **`M-155` `[UNIT]` Malformed DSL Syntax Error Reporting**: Enter unclosed braces `users { id uuid`, duplicate table names, and self-referential loops; verify line-numbered syntax errors without crashing canvas.
- **`M-156` `[UNIT]` Non-PostgreSQL / Broken SQL DDL Tolerance**: Paste MySQL backticks, `ENUM`, composite primary keys, or invalid SQL; verify graceful error banner rather than corrupt tables.
- **`M-157` `[UNIT]` Invalid JSON & HCL in Drift Tab**: Paste `{ bad json` and broken HCL; verify explicit inline parse error message (NOT blank silent output).
- **`M-158` `[E2E]` 40-Table ERD Stress Test**: Compile 40 tables with 60 FK relations; verify Crow's Foot lines and pan/zoom remain responsive.
- **`M-159` `[MANUAL]` Canvas `Ctrl+V` Non-Overlapping Table Placement**: Paste SQL DDL onto an already-populated canvas; verify new tables spawn in clear space instead of overlapping existing tables.
- **`M-160` `[UNIT]` Circular Foreign-Key Reference in Prisma/Drizzle**: Define `A -> B -> A` FKs; verify Prisma/Drizzle export doesn't infinite-loop.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-161` – `M-165`)
- **`M-161` `[AUTO-SWEEP]` Header & Bottom Toolbar Clipping (`1280px` & `900px`)**: Verify `"System Architecture Studio"` and `"Code & Schema"` labels don't clip abruptly, and placeholders read `"Calque"` (not `// Velum Architect`).
- **`M-162` `[AUTO-SWEEP]` Drizzle & Prisma Horizontal Code Overflow**: Verify code viewer wraps or provides visible horizontal scrollbar without clipping line ends.
- **`M-163` `[AUTO-SWEEP]` Dark Mode Erd Table & Crow's Foot Contrast**: Toggle Dark Mode; verify `PK`/`FK`/`UQ` badge contrast, table borders, and dark-canvas connector visibility.
- **`M-164` `[AUTO-SWEEP]` Keyboard Tab Order Across DSL & SQL Tabs**: Navigate `Code & Schema` tabs and buttons with `Tab` / Arrow keys.
- **`M-165` `[E2E]` Landing Page (`/architect`) Audit**: Visit `/architect`, verify HTTP 200, interactive demo canvas, and CTA navigation to `/app/architect`.

---

### STUDIO 4: Calque Plan (`/plan` & `/app/plan`) — 55 Methods (`M-166` – `M-220`)
*Benchmarks: Linear & Jira Product Discovery | Key Files: `PlanStudioApp.tsx`, `PlanViews.tsx`, `PlanItemInspector.tsx`, `PlanInsightsView.tsx`, `PlanPrioritizeView.tsx`, `PlanOpsDrawers.tsx`, `planEngine.ts`*

#### Pillar 1: Creation, Views & Editing (`M-166` – `M-176`)
- **`M-166` `[MANUAL]` Create Work Item (`C`) & Triage (`T`)**: Press `C`, create item across `Epic`, `Task`, `Milestone`; press `T` to open Triage inbox and accept/decline items into Backlog.
- **`M-167` `[MANUAL]` Single-Click vs. Double-Click Task Detail Drawer**: Verify card click/double-click opens `PlanItemInspector` cleanly across Kanban, Roadmap, Table, and Dependency Grid.
- **`M-168` `[MANUAL]` Rich Task Detail Fields (Priority, Points, Owner, ARR, Subtasks)**: Set Priority `P0`, Est Points `5`, Actual Points, Owner (check team picker vs. free-text), Customer ARR, and add/toggle Subtasks.
- **`M-169` `[MANUAL]` Kanban Card & Roadmap Bar Live Badge Sync**: After editing `P0`, `5 pts`, and `Owner`, verify **both** Kanban cards AND Roadmap timeline bars render updated Priority, Points, and Owner badges (fixing Round-1 Roadmap omission).
- **`M-170` `[MANUAL]` Keyboard Quick-Mutations (`P` Priority, `S` Status, `Escape`)**: Select a work item, press `P` (`p0..p3`), press `S` (`backlog..shipped`), press `Escape` to close drawer.
- **`M-171` `[MANUAL]` Table View (`4`) Inline Editing & Bulk Selection**: Switch to `Table (4)`, sort columns, multi-select items, batch-update status/priority/squad.
- **`M-172` `[MANUAL]` Prioritize View (`PlanPrioritizeView`, `5`) RICE Scoring**: Switch to `Prioritize (5)`, edit Reach/Impact/Confidence/Effort values, verify RICE score recalculates and re-ranks items automatically.
- **`M-173` `[MANUAL]` Insights View (`PlanInsightsView`, `6`) Telemetry**: Verify Sprint Velocity, Owner Workload, and Status distribution update accurately after card mutations.
- **`M-174` `[MANUAL]` Git Branch & PR Link Attachment**: Attach Git branch/PR string inside `PlanItemInspector`; verify link renders cleanly on item details.
- **`M-175` `[MANUAL]` Ops Drawers (`PlanOpsDrawers` / `Updates`) Live Summary**: Click `"Refresh auto-summary from live metrics"` and verify summary updates immediately after point/status changes (fixing stale `8/77 pts` prefill).
- **`M-176` `[MANUAL]` Unmatched `squadId` Visibility Check**: Create/import an item with empty or custom `squadId`; confirm Roadmap renders an `"Unassigned Squad"` lane instead of silently hiding the item (`PlanViews.tsx`).

#### Pillar 2: Studio Signature Mechanics (`M-177` – `M-191`)
- **`M-177` `[MANUAL]` Kanban (`2`) Drag-and-Drop Across Columns & WIP Cap (`3`)**: Drag 4th card into `In Progress` (`WIP 3`); verify amber over-limit warning badge/border triggers cleanly.
- **`M-178` `[MANUAL]` WIP Limit Cycle Controls (`1`, `2`, `3`, `4`, `5`, `6`, `No WIP`)**: Click column WIP cycle button; verify `1` and `2` are selectable (fixing Round-1 `null -> 3 -> 4 -> 5 -> 6` omission).
- **`M-179` `[MANUAL]` Swimlane WIP Calculation Accuracy**: Enable Swimlane grouping with `In Progress` (`WIP 3`); verify empty or under-cap lanes NEVER display false `"WIP CAP EXCEEDED (0 / 3)"` / `"(1 / 3)"` warnings (`PlanViews.tsx:524`).
- **`M-180` `[MANUAL]` Swimlane Grouping Including `By Epic` (`parentEpicId`)**: Group Kanban by `Epic`, `Squad`, `Priority`, and `Type`; verify `By Epic` renders horizontal partitions using `parentEpicId` (`Linear` / `Jira` parity).
- **`M-181` `[MANUAL]` Gantt / Roadmap Timeline (`1`) Drag & Edge Resize**: Switch to `Roadmap (1)`, drag bar left/right across weeks, resize start/end handles smoothly without per-pixel lag or sidebar bleed.
- **`M-182` `[MANUAL]` Real Calendar Dates on Timeline Header**: Verify Timeline columns show real calendar week dates (e.g. `Aug 03`, `Aug 10`) alongside sprint markers (`Linear` parity).
- **`M-183` `[MANUAL]` Canvas Dependency Blocker Wires (`Blocks` / `Blocked By`)**: Drag/connect a `"Blocks"` wire from Task A to Task B on Roadmap/Dependencies AND configure via Inspector; test cycle-prevention on `A -> B -> A`.
- **`M-184` `[MANUAL]` Scheduling Conflict Banner & `Auto-Resolve`**: Schedule blocked Task B earlier than blocker Task A; verify red dashed conflict wire, card alert, conflict count badge, and click `"Auto-Resolve"` to shift Task B safely after Task A.
- **`M-185` `[MANUAL]` Multi-Criteria Filters (`Priority` + `Assignee` + `Squad` + `Search`)**: Filter by `P0` + dedicated `Assignee` selector; verify non-matching cards fade out (or filter cleanly) while Kanban totals, metrics strip, AND `Insights` update dynamically.
- **`M-186` `[MANUAL]` Saved Views Creation & Switching**: Configure multi-criteria filter, save as Custom View (`"P0 Launch Blockers"`), switch views, verify filter state restores cleanly.
- **`M-187` `[MANUAL]` Active Filter vs. True WIP Breach Integrity**: With `WIP 3` exceeded (`4` cards), apply a filter showing only `1` matching card; verify real column WIP breach remains visible.
- **`M-188` `[MANUAL]` Velocity & Capacity Threshold Line & Gauge**: Exceed squad/sprint capacity (`>57 pts`) in `Insights 6` and `Deps 3`; verify visual capacity threshold line and overload warning gauge on `"Sprint Velocity & Capacity"` chart (`PlanInsightsView.tsx`).
- **`M-189` `[MANUAL]` Owner Workload Overload Meter**: Assign `>20 pts` to one owner; verify warning indicator updates dynamically across Kanban/Insights.
- **`M-190` `[MANUAL]` Milestone Countdown Flags & Progress Bars**: Create a Milestone 3 weeks out; verify Roadmap displays `◆` + **visible milestone title**, days remaining (`21d left`), and completion progress bar (`PlanViews.tsx:370`).
- **`M-191` `[MANUAL]` Dependencies Grid (`3`) Squad × Sprint Allocation**: Switch to `Deps 3`; verify per-squad sprint allocation (`pts / cap`) highlights `OVER` accurately.

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-192` – `M-198`)
- **`M-192` `[E2E]` Calque CSV Export & Lossless Round-Trip Re-Import**: Export Plan to CSV, clear/new board, re-import exact CSV; verify `Title`, `Status`, `Priority`, `Start Week`, `Duration`, `Points`, `Owner`, `Dependencies`, `RICE`, and `ARR` restore without shifting columns!
- **`M-193` `[E2E]` External Linear CSV Import Compatibility**: Import Linear-formatted CSV (`ID,Title,Status,Priority,Estimate,Assignee,Team,Created` with `LIN-401`, `"2026-08-01"`); verify header-mapped parsing preserves `LIN-401`, maps `Assignee` -> `Owner`, and does NOT parse `"2026"` into `W2028 W4`!
- **`M-194` `[E2E]` Multi-Line Quoted Cell CSV Parsing**: Import CSV containing commas and newlines inside `"quoted descriptions"`; verify RFC-4180 parser keeps rows intact (`parsePlanCsvToItems`).
- **`M-195` `[MANUAL]` Cross-Studio Bridge: Plan -> Deck (`Promote Sprint Summary to Calque Deck`)**: Select sprint items / summary and promote to Deck; verify executive roadmap slide renders **exact week ranges** (NOT `W0–Wundefined`) and **exact point totals** (NOT `0 pts`), with zero card-to-header overlap!
- **`M-196` `[MANUAL]` Cross-Studio Bridge: Plan -> Flow / Atlas**: Promote Plan epic to Flow or Atlas; verify tasks map cleanly.
- **`M-197` `[E2E]` Plan JSON Export & Restore**: Export full Plan JSON (`items`, `squads`, `wipLimits`), re-import, verify parity.
- **`M-198` `[MANUAL]` Linear / GitHub Issue Tracker Linking (`linkedTrackerUrl`)**: Attach external Linear/Jira issue URL in Inspector; verify clickable badge and external URL validation (`https://` only).

#### Pillar 4: Shortcuts & Navigation (`M-199` – `M-202`)
- **`M-199` `[MANUAL]` Number Tab Shortcuts (`1`–`6`)**: Press `1` (`Roadmap`), `2` (`Kanban`), `3` (`Dependencies`), `4` (`Table`), `5` (`Prioritize`), `6` (`Insights`) when not typing in inputs; verify instant view switch.
- **`M-200` `[MANUAL]` Command Palette (`Cmd+K`) in Plan**: Verify `Cmd+K` works inside `/app/plan` to jump to items or switch views.
- **`M-201` `[MANUAL]` Undo/Redo on Bar Drag & Status Move**: Drag bar or move card, undo (`Cmd+Z`), verify exact position/status restoration.
- **`M-202` `[MANUAL]` Horizontal Scroll Sync on Roadmap**: Scroll Roadmap horizontally past `Oct W1`; verify timeline bars and background squad watermarks (`CORE PLATFORM`) do **not** bleed over the left Squads sidebar.

#### Pillar 5: Sharing, Permissions & Server Sync (`M-203` – `M-206`)
- **`M-203` `[E2E]` `PUT /api/workspace/state` Clean Save Verification**: Edit cards/timelines and monitor Network; verify `200 OK` (and if disk/server fails with `500`, verify clear non-silent user alert + IndexedDB fallback).
- **`M-204` `[E2E]` Share Link & Read-Only Roadmap Mode**: Open Plan in Viewer/Share mode; verify edits are disabled cleanly.
- **`M-205` `[E2E]` Multi-Tab Plan Update Broadcast**: Move item from `Backlog` to `In Progress` in Tab 1; verify Tab 2 reflects change cleanly.
- **`M-206` `[MANUAL]` Board Switcher Dropdown (`Plan ▾`)**: Switch between Plan boards and starter templates without losing unsaved local changes.

#### Pillar 6: Persistence & Offline Resilience (`M-207` – `M-209`)
- **`M-207` `[E2E]` Offline Task Edit + Reload**: Edit priority/points/schedule offline, reload, verify persistence via IndexedDB.
- **`M-208` `[E2E]` Offline CSV Import + Reload**: Import CSV while offline, reload, verify imported tasks survive.
- **`M-209` `[E2E]` Reload Preserves Selected Tab & Filter State**: Refresh `/app/plan` while on Kanban or with active filters; verify clean state restoration.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-210` – `M-214`)
- **`M-210` `[UNIT]` Circular Blocker Detection (`A -> B -> C -> A`)**: Attempt to create cycle via UI or import; verify cycle guard blocks it cleanly.
- **`M-211` `[UNIT]` Corrupt / Empty CSV Upload**: Upload binary file or empty CSV; verify error toast and zero existing tasks deleted.
- **`M-212` `[E2E]` 150-Item Roadmap & Kanban Stress Test**: Load 150 work items across 5 squads; verify smooth scrolling and `<50ms` filter responsiveness.
- **`M-213` `[UNIT]` Negative / NaN Story Points & Extreme Dates**: Enter `-5` or `99999` points or `2099-01-01`; verify clamping/validation.
- **`M-214` `[MANUAL]` Empty Squad / Empty Search State**: Filter to an impossible combination; verify helpful `"No matching tasks"` empty state + `"Clear filters"` button.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-215` – `M-220`)
- **`M-215` `[AUTO-SWEEP]` Kanban Column Headers & WIP Badge Clipping (`1280px`)**: Open Inspector with Kanban active at `1280×800`; verify `Planned`, `In Progress`, and `Review` `WIP` buttons aren't clipped (`Plan...`, `In Pro...`).
- **`M-216` `[AUTO-SWEEP]` Top Conflict Banner & `Auto-Resolve` Button Spacing**: With conflicts active at `1280px`, verify `"Auto-Resolve"` has zero overlap with `"N conflicts"` pill.
- **`M-217` `[AUTO-SWEEP]` Roadmap `"Overflow / Next Quarter"` Header Fit**: Verify rightmost column header doesn't clip awkwardly.
- **`M-218` `[AUTO-SWEEP]` Dark Mode Roadmap Bars & Blocker Wires**: Switch to Dark Mode; verify red conflict wires, milestone diamonds, and card text contrast.
- **`M-219` `[AUTO-SWEEP]` Keyboard Focus & ARIA Roles on Kanban Cards**: Tab through Kanban columns and Inspector inputs; verify focus visibility.
- **`M-220` `[E2E]` Landing Page (`/plan`) Audit**: Verify `/plan` loads HTTP 200, zero broken assets, CTA routes to `/app/plan`.

---

### STUDIO 5: Calque Frame (`/frame` & `/app/frame`) — 55 Methods (`M-221` – `M-275`)
*Benchmarks: Figma & Framer | Key Files: `FrameStudioApp.tsx`, `FrameLeftRail.tsx`, `FrameStageCanvas.tsx`, `FrameInspectorPanel.tsx`, `FrameNodeRenderer.tsx`, `FramePrototypePlayer.tsx`, `FrameAccessibilityPanel.tsx`, `FrameTokensDrawer.tsx`, `frameEngine.ts`*

#### Pillar 1: Creation, Device Frames & Editing (`M-221` – `M-231`)
- **`M-221` `[MANUAL]` Exact Device Viewport Presets (`Mobile`, `Tablet`, `Desktop`)**: Click `+mobile`, `+tablet`, `+desktop`; verify exact dimensions (`393×852`, `820×1180`, `1440×900` — or aligned with `catalogAppSpecs`) instead of `390×740` / `768×820` / `1080×720`.
- **`M-222` `[MANUAL]` Portrait / Landscape Orientation Toggle & Custom `W × H`**: Toggle Portrait/Landscape on any artboard and edit `Width` / `Height` inputs directly in `FrameInspectorPanel`.
- **`M-223` `[MANUAL]` Artboard Edge-Drag Resize Handle & Responsive Reflow**: Drag Desktop artboard's right edge handle down to `400px`; verify responsive cards dynamically reflow into single column (`Framer` parity).
- **`M-224` `[MANUAL]` UI Kit Insertion (`Navigation Bar`, `Content Card`, `KPI Stat Tile`, `Button`, `Icon`)**: Insert every UI Kit component into artboard; verify clean rendering and presence of an `Icon` primitive.
- **`M-225` `[MANUAL]` Keyboard `Delete` / `Backspace` Element Deletion**: Select child element on canvas and press `Delete` or `Backspace`; verify element deletes cleanly (fixing Round-1 no-op bug) and Undo (`Cmd+Z`) restores it.
- **`M-226` `[MANUAL]` Left `Artboards` List Click-to-Pan**: Click any artboard in the left rail; verify canvas automatically scrolls/centers onto that artboard (`Figma` parity).
- **`M-227` `[MANUAL]` Layers Reordering & Auto-Layout Sync**: Drag or move layers up/down in Layers panel; verify z-order and Flex order update identically.
- **`M-228` `[MANUAL]` Design Tokens Drawer (`FrameTokensDrawer`)**: Edit primary brand color, surface palette, font scale, and border radius token; verify all frames using tokens update instantaneously.
- **`M-229` `[MANUAL]` Accessibility Panel (`FrameAccessibilityPanel`) & Disabled Contrast**: Inspect WCAG ratios; verify `Disabled` buttons do **not** falsely display `21:1 AAA` when visually dimmed (`<= 0.45` opacity).
- **`M-230` `[MANUAL]` Canvas Comment Pins Layering**: Place comment pin on an artboard; open Prototype Play Mode or modal overlays and confirm comment pin badge does **not** bleed through on top of modals.
- **`M-231` `[MANUAL]` Duplicate / Copy-Paste Element Across Artboards**: `Cmd+D` / `Cmd+C` + `Cmd+V` a button from Frame 1 into Frame 2; verify new parent assignment and offset.

#### Pillar 2: Studio Signature Mechanics (`M-232` – `M-246`)
- **`M-232` `[MANUAL]` Auto-Layout Gap & Padding (`16px` gap, `24px` padding)**: Enable `Flex Column` (`auto-vertical`) and `Flex Row` (`auto-horizontal`), set `gap: 16px`, `padding: 24px`, add 4 cards -> verify automatic stack & spacing.
- **`M-233` `[MANUAL]` Dragging Child Cards Inside & Across Auto-Layout Frames**: Drag a child card vertically inside `Flex Column` AND drag a card from Frame 1 into Frame 2 -> verify children **reorder/reparent and reflow** cleanly (fixing Round-1 raw `x/y` overlap bug).
- **`M-234` `[MANUAL]` Auto-Layout Artboard Shrink-to-Fit on Delete**: Add children until artboard grows vertically, then delete children; verify artboard shrinks back toward min height (`hug contents`).
- **`M-235` `[MANUAL]` CSS Grid Layout Mode (`css-grid`)**: Switch artboard to Grid mode, adjust columns/gap, verify 2D card grid alignment and Dev Inspect codegen output.
- **`M-236` `[MANUAL]` Interactive Prototype Wire Dragging (`Prototype 2`)**: Switch to `2`, drag prototype noodle from Button `+` port in Frame 1 to Frame 2 (plus test click-port fallback); select `"Slide Left"` transition.
- **`M-237` `[MANUAL]` Same-Artboard Overlay / Scroll & Multi-Edge Wiring**: Wire a button to an overlay/section on the same artboard AND add 2 triggers (e.g., `Hover` + `Click`) on one node without overwriting the first.
- **`M-238` `[MANUAL]` Prototype Wire Pill Label Non-Overlap**: With 4+ wires across screens, verify pills (`click · slide-left`) don't collide over card text, and clicking a row in `Active Flow Connections` focuses/edits that wire.
- **`M-239` `[MANUAL]` Prototype Play Mode Shortcut (`Cmd/Ctrl+Enter`) & `START` Screen**: Press `Cmd+Enter` while Frame 2 is selected; verify Play Mode launches on the designated **`START`** screen (`01`)—and `Restart (R)` resets to `START` too!
- **`M-240` `[MANUAL]` Prototype Play Mode Animated Transitions (`Slide Left`, `Fade`, `Slide Up`, `Modal Sheet`)**: Click wired button in Play Mode; verify smooth animated CSS slide/fade transition (`Framer`/`Figma` parity, fixing Round-1 instant DOM swap) and accurate overlay positioning (`FramePrototypePlayer.tsx:478-502`).
- **`M-241` `[MANUAL]` Disabled Button & Trigger Isolation in Play Mode**: Click a `Disabled` state button (`cursor: not-allowed`) -> verify it does **NOT** trigger navigation; verify `Hover`-triggered edges fire on hover, not click.
- **`M-242` `[MANUAL]` Component Variant State Matrix (`Default`, `Hover`, `Active`, `Disabled`)**: Select Button component; inspect Variant Matrix grid showing all 4 states side-by-side (fixing missing matrix & `Pressed` vs. `Active` naming).
- **`M-243` `[MANUAL]` Responsive Breakpoint Copy & Live Reflow**: Test both `"Responsive Reflow (Create Breakpoint Copy)"` AND live frame resize to `400px` -> verify single-column mobile card layout.
- **`M-244` `[MANUAL]` Pixel Distance Guides (`Alt` + Hover Siblings & Edges)**: Select an element, hold `Alt`, hover over surrounding sibling elements AND artboard edges in `Design (1)` and `Dev Inspect (3)`; verify **all 4 edges (`T/R/B/L`) + sibling-to-sibling pixel distances** render on canvas (`FrameStageCanvas.tsx:400-451`).
- **`M-245` `[MANUAL]` CSS & Tailwind Inspector Box-Model Accuracy**: Set `Padding: 16px`, `Radius: 12px` (then `20px`), `Shadow: Elevated MD`; verify `React` Tailwind classes emit exact matching `p-4 rounded-[12px] shadow-md` (fixing Round-1 `p-5 rounded-[10px]` & missing shadow bugs!), plus copyable raw utility-class string.
- **`M-246` `[MANUAL]` Full-Screen TSX & Multi-Language (`CSS`, `Swift`, `Flutter`) Parity**: Select `Full Screen` in Dev Inspect; verify emitted `.tsx` uses actual `padding`/`gap`/`css-grid` (NOT hardcoded `p-6 space-y-4`), respects active theme tokens, and keeps `CSS`/`Tokens`/`Swift`/`Flutter` accessible.

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-247` – `M-254`)
- **`M-247` `[E2E]` Multi-Scale Asset Slicing (`@1x SVG`, `@2x PNG`, `@3x WebP`)**: Select an Icon/Card element, open Asset Slicing export, simultaneously export `@1x SVG`, `@2x PNG`, and `@3x WebP`; verify 3 valid files with exact pixel dimensions (`1×`, `2×`, `3×`) and MIME formats!
- **`M-248` `[E2E]` Standalone HTML Prototype Export (`emitStandaloneHtmlPrototype`)**: Export `.html` prototype, open standalone HTML in browser, click wired button, verify transition animation & navigation work offline.
- **`M-249` `[E2E]` React `.tsx` & W3C Design Tokens JSON Export**: Export `.tsx` and W3C `.tokens.json`; validate JSON schema and React JSX syntax.
- **`M-250` `[E2E]` Dev Spec Markdown (`.md`) & Artboard `.svg` Export**: Export `.md` spec and artboard `.svg`; confirm valid SVG markup and complete component measurements.
- **`M-251` `[MANUAL]` Cross-Studio Bridge: Frame -> Trace (`Promote to Sketch & Annotate`)**: Trigger `Promote to Sketch & Annotate`; verify wireframe artboards transfer cleanly into `/app/sketch` for freehand annotation (fixing missing bridge).
- **`M-252` `[MANUAL]` Cross-Studio Bridge: Frame -> Deck (`Present Live in Deck`)**: Promote Frame screens to Deck; verify Live Frame Portal cards fit inside 16:9 slide without overlapping header/footer.
- **`M-253` `[MANUAL]` Cross-Studio Bridge: Frame -> Atlas (`Map Screens in Atlas`)**: Promote Frame screens to Atlas; verify screen flow nodes spawn cleanly.
- **`M-254` `[E2E]` Frame JSON Export & Deterministic Re-Import**: Export Frame JSON, import into blank Frame board, verify artboards, prototype wires, and tokens restore identically.

#### Pillar 4: Shortcuts & Navigation (`M-255` – `M-258`)
- **`M-255` `[MANUAL]` Mode Switch Shortcuts (`1` Design, `2` Prototype, `3` Dev Inspect)**: Press `1`/`2`/`3` outside inputs; verify mode tabs and canvas overlays switch immediately.
- **`M-256` `[MANUAL]` Play Mode Keyboard Controls (`R` Restart, `ArrowLeft`/`ArrowRight`, `Escape`)**: Inside Play Mode, press `R` to reset to `START` screen and `Escape` to exit cleanly.
- **`M-257` `[MANUAL]` Grid Snap (`G`) & Rulers/Guides Toggle**: Toggle snap grid (`g`), drag elements, verify crisp alignment snapping.
- **`M-258` `[MANUAL]` Canvas Zoom & Multi-Artboard Panning**: Pan/zoom across 6+ artboards; verify smooth performance and `Shift+1` Fit All.

#### Pillar 5: Sharing, Permissions & Multi-User (`M-259` – `M-262`)
- **`M-259` `[E2E]` Shared Interactive Prototype Link**: Share prototype link in read-only mode; verify reviewer can click through screens without editing artboards.
- **`M-260` `[E2E]` Inspector Draft State Reset Across Node Switches**: Start configuring an interaction edge on Node A without saving, click Node B -> verify `FrameInspectorPanel` clears stale draft target/transition state (`FrameInspectorPanel.tsx:112-115`).
- **`M-261` `[E2E]` Frame Embed Viewer Rendering**: Open Frame board in `/embed/:id`; verify device frames render crisply.
- **`M-262` `[MANUAL]` Prototype Flow Validation Warnings**: Wire an orphan screen or dead-end modal; verify Flow summary highlights unreachable screens.

#### Pillar 6: Persistence & Offline Resilience (`M-263` – `M-265`)
- **`M-263` `[E2E]` ServiceWorker Registration Check (`/dev-sw.js`)**: Load `/app/frame` and verify `0` `UnknownError: Failed to register a ServiceWorker` console errors!
- **`M-264` `[E2E]` Offline Artboard, Auto-Layout & Prototype Wire Reload**: Create artboard + Auto-Layout + Slide Left wire offline, reload, verify full state restoration.
- **`M-265` `[E2E]` Token Customization Persistence**: Modify brand colors in `FrameTokensDrawer`, reload page, verify custom tokens persist.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-266` – `M-270`)
- **`M-266` `[UNIT]` Zero-Width / Extreme Padding Auto-Layout**: Set `padding: 200px` on a `300px` mobile frame; verify child widths clamp safely without negative CSS width values.
- **`M-267` `[MANUAL]` Play Mode With 0 Prototype Wires**: Launch Play Mode on a board with no wires; verify clean viewer with helpful hint and zero errors.
- **`M-268` `[UNIT]` Missing Target Artboard Reference**: Delete target artboard of an existing wire; verify dangling edge is pruned cleanly without Play Mode crash.
- **`M-269` `[E2E]` 15-Artboard / 100-Component Canvas Stress**: Populate 15 frames with UI components; test switching Design/Prototype/Inspect modes smoothly.
- **`M-270` `[UNIT]` Malformed Frame JSON Import**: Import truncated JSON into Frame; verify error banner without corrupting current board.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-271` – `M-275`)
- **`M-271` `[AUTO-SWEEP]` Left Rail & Inspector Fit (`1280×800` & `900×800`)**: Verify UI Kit, Artboards, Prototype Flow, and Dev Inspect tabs don't clip horizontally or overlap canvas.
- **`M-272` `[AUTO-SWEEP]` Dark Mode Artboard Surface vs. Chrome Separation**: Toggle studio Dark Mode vs. Light preview artboard (`tokens.previewMode`); verify readable contrast on both.
- **`M-273` `[AUTO-SWEEP]` Button & Tab `aria-label` Audit**: Verify `+mobile`, `+tablet`, `+desktop`, `+` wiring ports, and `Play` have clear accessible labels.
- **`M-274` `[MANUAL]` Keyboard Navigation in Prototype Play Mode**: Tab across interactive hotspots in Play Mode and activate with `Enter`.
- **`M-275` `[E2E]` Landing Page (`/frame`) Verification**: Visit `/frame`, verify HTTP 200, viewport specs match actual app, CTA opens `/app/frame`.

---

### STUDIO 6: Calque Flow (`/flow` & `/app/flow`) — 55 Methods (`M-276` – `M-330`)
*Benchmarks: Lucidchart & Camunda Modeler | Key Files: `FlowStudioApp.tsx`, `FlowSwimlaneCanvas.tsx`, `FlowRightPanel.tsx`, `FlowGovernanceDrawer.tsx`, `FlowDmnView.tsx`, `FlowRaciComplianceView.tsx`, `FlowSopView.tsx`, `flowEngine.ts`*

#### Pillar 1: Creation, Pools, Swimlanes & Events (`M-276` – `M-286`)
- **`M-276` `[MANUAL]` BPMN 2.0 Pools & Multi-Lane Boundaries**: Add BPMN **Pool** (`Customer Organization`, `Internal Platform`) and horizontal swimlanes (`Customer`, `Billing`); verify cross-pool message flow vs. intra-pool sequence flow.
- **`M-277` `[MANUAL]` Swimlane Drag Snapping & Target Lane Highlight**: Drag `Automated KYB Check` from `Customer` to `Billing`; verify target lane **highlights visually during drag**, snaps cleanly, updates lane color & total duration.
- **`M-278` `[MANUAL]` Swimlane Management (Add, Inline Rename, Reorder, Delete)**: Add `Actor Lane 5`, rename inline, reorder lane up/down, delete empty lane; verify `Actor Lanes (5)` sidebar scrolls cleanly without clipping.
- **`M-279` `[MANUAL]` Semantic BPMN Event Nodes (`Start`, `Intermediate Timer`, `Message`, `Boundary SLA`, `End`, `End Error`)**: Place all event types including **`End Error`**; verify standardized BPMN thin/double/thick circular borders and SVG clock/envelope/bolt glyphs (NOT plain text pills with `hasSvg: false`).
- **`M-280` `[MANUAL]` Activity Task Subtypes (`User`, `Service`, `Script`, `Rule`, `Manual`, `Sub-Process`)**: Place and switch all subtypes including **`Script Task`**; verify standard BPMN corner SVG icons (person, gear, script, table) render, and switching to `Service Task` auto-updates automated execution flag.
- **`M-281` `[MANUAL]` Exclusive (`XOR`), Parallel (`AND`) & Inclusive (`OR`) Gateways**: Insert `XOR`, `AND`, `OR` gateways; verify standardized **BPMN diamond shape** (`×`, `+`, `○`), NOT dashed rounded rectangles!
- **`M-282` `[MANUAL]` Mouse-Click `+` Connect Port Functionality**: Select a node and **mouse-click** its `+` connect port (`Connect from Step A`), then click target node; verify connection triggers reliably on mouse click (fixing Round-1 drag-swallowed bug where only keyboard `Enter` worked!).
- **`M-283` `[MANUAL]` DMN Decision Table View (`FlowDmnView`)**: Open `DMN` view, add/edit decision rules and hit policy (`UNIQUE`/`FIRST`), link to `Rule Task`, verify evaluation.
- **`M-284` `[MANUAL]` RACI Compliance Matrix (`FlowRaciComplianceView`)**: Open `RACI` view; assign Responsible/Accountable/Consulted/Informed per lane/task, verify compliance gaps flag when a task lacks an `A` owner.
- **`M-285` `[MANUAL]` SOP & Runbook Generator (`FlowSopView`)**: Open `SOP` view; verify step-by-step Standard Operating Procedure auto-generates from the BPMN flow including runbook URLs.
- **`M-286` `[MANUAL]` Process Governance Drawer (`FlowGovernanceDrawer` -> `Roles & Systems`)**: Open Governance drawer -> `Roles & Systems`; verify all 5 capacity rows display explicit lane/role names (not unlabeled `Role Staff $/Hr` rows).

#### Pillar 2: Studio Signature Mechanics (`M-287` – `M-300`)
- **`M-287` `[MANUAL]` Obstacle-Avoiding Orthogonal Elbow Routing**: Place `Step A`, `Obstacle`, and `Step B` inline in one lane; connect `Step A -> Step B` -> verify orthogonal elbow connector **routes cleanly around `Obstacle`** (`connectorRouting.ts`) instead of cutting straight through it!
- **`M-288` `[MANUAL]` Gateway Decision Branches & Dynamic Attached Labels**: Add `"Approved"` and `"Rejected"` paths from `XOR` gateway; verify new branches split default probabilities (`50%/50%` or `60%/40%`, NOT `100%+100%=200%`!), labels do NOT hard-truncate at 17 chars without ellipsis, and labels remain cleanly attached when dragging nodes.
- **`M-289` `[MANUAL]` Backward Rework Loop Routing & Label Clearance**: Connect `Outcome Rejected` back to upstream `Approval Check` in same lane; verify backward elbow path arcs cleanly above/below nodes without occluding `"Rejected"` label.
- **`M-290` `[MANUAL]` Process Syntax Validator (`Validate Syntax` / `Lint 2`)**: Leave an orphan task and dead-end task; run validator -> verify `ORPHAN_NODE`, `DEAD_END`, `MISSING_START`, `MISSING_END`, and `GATEWAY_PROBABILITY` flag accurately with `Focus Node` pan.
- **`M-291` `[UNIT]` Isolated Cycle Without End Event Detection**: Create `A -> B -> A` cycle disconnected from any End event; verify `lintFlowProcess` flags trapped cycle (`NO_PATH_TO_END`) instead of passing!
- **`M-292` `[UNIT]` `Auto-Fix Lint Issues` Math & Count Accuracy**: Trigger `Auto-Fix Lint Issues` on `200%` gateway and dead-ends; verify gateway normalizes to **exact `100%`** (fixing Round-1 **`1% + 100% = 101%`** bug!), toast count matches actual resolved count (`9` not `10`), and auto-wired edges avoid overlapping labels.
- **`M-293` `[MANUAL]` Step Execution Simulator (`Simulate 3`) Default Subtab & Smooth Pulse**: Click `Simulate (3)` -> verify **`Token Flow`** tab opens immediately (NOT `Monte Carlo`!), click `Play` -> verify smooth animated SVG pulse traverses edges from Start to End (`Camunda` parity).
- **`M-294` `[MANUAL]` Parallel `AND` Gateway Dual-Token Execution**: Route through an `AND Parallel` split (`Provision SSO` + `Manual Compliance Review`); verify `Token Flow` forks and advances **both parallel branches** simultaneously instead of skipping one!
- **`M-295` `[MANUAL]` Monte Carlo Process Simulation (`1000` runs)**: Switch to `Monte Carlo (1000)`, run simulation, verify P50/P90 cycle-time histogram, bottleneck detection, and cost metrics.
- **`M-296` `[MANUAL]` Heatmap Latency Overlay & Legend Positioning**: Toggle `Heatmap` ON; verify latency colors apply to bottleneck nodes AND `HEATMAP · LATENCY` pill does NOT overlap the `Customer` swimlane header.
- **`M-297` `[MANUAL]` Flow Complexity Metrics Bottom Status Bar**: Inspect bottom status bar of Flow Studio; verify **Cyclomatic Complexity** ($M = E - N + 2P$) and **Hand-Off Count** (cross-lane transitions) compute live as edges/lanes change (fixing Round-1 missing footer).
- **`M-298` `[MANUAL]` Boundary SLA Event Attachment**: Attach a `Boundary SLA` timer event to a `User Task`; drag the host task and verify the boundary event stays attached (`attachedToRef`).
- **`M-299` `[MANUAL]` Edge Probability & Condition Editing**: Select any connector, edit condition text and `%` probability, verify live validation feedback when sibling branches `!= 100%`.
- **`M-300` `[MANUAL]` Sub-Process Drill-Down / Expansion**: Select `Sub-Process` node, toggle expand/link child flow, verify parent/child linkage.

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-301` – `M-307`)
- **`M-301` `[E2E]` BPMN 2.0 XML Export (`.bpmn`) Standards Compliance**: Download `.bpmn` via Playwright CLI (`application/xml`), parse XML, verify valid `<bpmn:definitions>`, `<bpmn:collaboration>`/`<bpmn:participant>` pools, `<bpmn:timerEventDefinition/>`, `<bpmn:messageEventDefinition/>`, `attachedToRef`, AND complete **`<bpmndi:BPMNDiagram>` (`BPMNShape` + `BPMNEdge` waypoints)**!
- **`M-302` `[E2E]` BPMN 2.0 XML Re-Import (`importBpmnXmlToFlowState`)**: Re-import exported `.bpmn` (and a standard Camunda `.bpmn` sample with `<scriptTask>` & `<errorEventDefinition>`); verify nodes, lanes, and coordinates restore accurately.
- **`M-303` `[MANUAL]` Cross-Studio Bridge: Flow -> Schema (`Graduate to Schema`)**: Promote Flow diagram to Schema; verify Pools/Swimlanes -> VPC zones, `Service Task` -> Service nodes, `User Task` -> Web UI, Gateways -> Diamond routers, AND verify `or_gateway`/`intermediate_message`/`boundary_sla_event` convert to proper types (not generic containers).
- **`M-304` `[MANUAL]` Graduated Schema `From Canvas` & `Verify` Cleanliness**: In the Schema board created by `Graduate to Schema`, click `From Canvas` and `Verify`; verify zero syntax errors (`Unexpected closing brace '}'`) and clean elbow clearance around event nodes.
- **`M-305` `[MANUAL]` Cross-Studio Bridge: Flow -> Plan (`Convert to Tasks`)**: Promote Flow tasks into Plan backlog items grouped by lane/squad.
- **`M-306` `[MANUAL]` Cross-Studio Bridge: Flow -> Deck (`Present Live in Deck`)**: Promote Flow board to Deck; verify clean flow preview slide.
- **`M-307` `[E2E]` Flow JSON / SVG / PNG Export**: Export Flow diagram to PNG/SVG/JSON; verify swimlane colors, diamond gateways, and edge labels render cleanly.

#### Pillar 4: Shortcuts & Navigation (`M-308` – `M-311`)
- **`M-308` `[MANUAL]` Right-Panel Tab Shortcuts (`1` Model, `2` Lint, `3` Simulate)**: Press `1`, `2`, `3`; verify panel switches cleanly.
- **`M-309` `[MANUAL]` Simulator Step Controls (`Play`, `←`, `Step →`, `Reset`)**: Step forward and backward manually through every token step; verify step highlight syncs.
- **`M-310` `[MANUAL]` Sticky Swimlane Header Scroll Clearance**: Scroll canvas horizontally left/right; verify sticky lane header does **not** overlap `"Step A"` or clip `"Cleared · 100%"` edge labels, and right nodes don't clip behind inspector.
- **`M-311` `[MANUAL]` Undo/Redo on Lane Drag & Edge Delete**: Drag task across lanes, delete edge, press `Cmd+Z` twice; verify exact restoration.

#### Pillar 5: Sharing, Permissions & Multi-Tab (`M-312` – `M-315`)
- **`M-312` `[E2E]` Flow Embed Viewer Rendering (`/embed/:id`)**: Embed a Flow diagram; verify swimlanes and labels fit without clipping.
- **`M-313` `[E2E]` Shared Read-Only Process Walkthrough**: Share Flow board with Viewer/Guest; verify Viewer can run `Token Flow` simulation without mutating diagram nodes.
- **`M-314` `[E2E]` Governance Audit Trail Export**: Export SOP/RACI/Audit summary for compliance sign-off.
- **`M-315` `[E2E]` Two-Tab Swimlane Edit Sync**: Move a node to another lane in Tab 1; verify Tab 2 reflects updated lane and complexity metrics.

#### Pillar 6: Persistence & Offline Resilience (`M-316` – `M-318`)
- **`M-316` `[E2E]` Offline Node/Lane/DMN Edits + Reload**: Add a lane, DMN rule, and gateway branch offline; reload and confirm persistence.
- **`M-317` `[E2E]` `PUT /api/workspace/state` Stability on Flow Mutations**: Perform 20 rapid Flow edits; confirm `0` HTTP `500` responses.
- **`M-318` `[E2E]` Version History Snapshot Restore**: Restore previous Flow revision; verify removed edges/lanes return cleanly.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-319` – `M-324`)
- **`M-319` `[UNIT]` Empty Canvas Syntax Lint & Simulation**: Run `Lint` and `Simulate` on an empty Flow canvas; verify clear `"Add a Start Event"` prompt without crashing.
- **`M-320` `[UNIT]` Malformed `.bpmn` XML Upload**: Import invalid XML (`<bpmn><broken`); verify friendly error toast without wiping current flow.
- **`M-321` `[UNIT]` Zero-Probability / >100% Gateway Branches**: Set branches to `0%` and `150%`; verify Monte Carlo doesn't divide by zero or `NaN`.
- **`M-322` `[E2E]` 60-Node / 8-Lane BPMN Stress Test**: Populate 8 lanes and 60 nodes; verify orthogonal routing and complexity bar stay responsive.
- **`M-323` `[MANUAL]` Self-Loop Edge (`Node A -> Node A`)**: Attempt connecting a node back to itself; verify clean loop arc or clear validation guard.
- **`M-324` `[UNIT]` Very Long Condition Labels (80+ chars)**: Enter an 80-char condition label; verify clean middle/end ellipsis (`…`) and hover tooltip rather than raw 17-char cut.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-325` – `M-330`)
- **`M-325` `[AUTO-SWEEP]` Top Title & Inspector Width Fit (`1280×800`, `900×800`)**: Verify `"Order-to-Cash Process Flow"` title and right panel don't clip or hide controls.
- **`M-326` `[AUTO-SWEEP]` Dark Mode Swimlanes, Gateways & Edge Labels**: Toggle Dark Mode; verify lane contrast, readable edge pills, and SVG icon inversion.
- **`M-327` `[AUTO-SWEEP]` Palette & Connect Handle ARIA Audit**: Verify all 14 palette items and `+` connect buttons have accessible labels and keyboard focus (`Enter`).
- **`M-328` `[MANUAL]` Keyboard-Only Flow Creation**: Build `Start -> User Task -> XOR -> End` using only keyboard navigation (`Tab`, `Enter`, `Arrow` keys).
- **`M-329` `[AUTO-SWEEP]` Governance & SOP Modal Scroll & Escape**: Open Governance / DMN / RACI / SOP modals at `768px` height; verify clean scroll and `Escape` close.
- **`M-330` `[E2E]` Landing Page (`/flow`) Verification**: Visit `/flow`, verify HTTP 200, zero console/network errors, CTA routes to `/app/flow`.

---

### STUDIO 7: Calque Atlas (`/atlas` & `/app/atlas`) — 55 Methods (`M-331` – `M-385`)
*Benchmarks: Spotify Backstage & IcePanel | Key Files: `AtlasStudioApp.tsx`, `AtlasSpatialCanvas.tsx`, `AtlasNodeSidecar.tsx`, `AtlasTreeMatrixView.tsx`, `AtlasOutlineView.tsx`, `AtlasDecisionMatrixView.tsx`, `AtlasExperienceOverlays.tsx`, `atlasEngine.ts`*
*(Note: Covers BOTH Atlas's Strategy Mind-Map/Matrix engine AND the SRE Service Catalog/Topology expectations so neither gap slips through!)*

#### Pillar 1: Creation, Nodes & Multi-View Modes (`M-331` – `M-342`)
- **`M-331` `[MANUAL]` Map View (`1`) Root, Branch & Sibling Creation**: Add root branch (`+ Add Branch`), child node (`+ Add Child`), sibling node (`Enter`), edit inline title, verify layout auto-balances without card overlap.
- **`M-332` `[MANUAL]` Org Tree View (`2`) Hierarchy & Collapse/Expand**: Switch to `Org (2)`, collapse/expand subtree counts, verify orthogonal tree lines stay crisp.
- **`M-333` `[MANUAL]` Ishikawa Fishbone RCA View (`3`)**: Switch to `Fishbone (3)`, add cause/sub-cause nodes, verify diagonal bone alignment and labels.
- **`M-334` `[MANUAL]` Timeline Roadmap View (`4`)**: Switch to `Timeline (4)`, verify timeframe buckets (`Q3`, `Q4`, etc.) align nodes without right-sidecar clipping.
- **`M-335` `[MANUAL]` Comparison Table View (`5`) Full Column Visibility**: Switch to `Table (5)` with sidecar open; verify **`CHECKLIST ROLL-UP`** and rightmost columns are **NOT clipped off-screen** behind the 340px sidecar!
- **`M-336` `[MANUAL]` Outline View (`6` — `AtlasOutlineView`)**: Switch to `Outline (6)`, edit titles/priorities inline, expand/collapse bullets, verify instant sync back to `Map (1)`.
- **`M-337` `[MANUAL]` Weighted Decision Matrix View (`7` — `AtlasDecisionMatrixView`)**: Switch to `Matrix (7)`, adjust criteria weights and option scores; verify **`WEIGHTED`** header and score numbers (`4.2`, `3.8`) are **NOT clipped** (`WEIGH` / `4.`).
- **`M-338` `[MANUAL]` Depth Controls (`L1`, `L2`, `All`)**: Toggle depth levels; verify collapsed node badges show accurate hidden descendant counts.
- **`M-339` `[MANUAL]` Parking Lot Drawer (`+ Parking Lot`)**: Add ideas to Parking Lot, drag/promote parked card into main Map tree cleanly.
- **`M-340` `[MANUAL]` Node Colors & `Monochrome` vs. `Rainbow` Palette**: Switch between `Monochrome` and `Rainbow` in both Light & Dark Mode; verify `Monochrome` button text does **NOT** become dark-on-dark unreadable in Dark Mode!
- **`M-341` `[MANUAL]` Action Checklist & Roll-Up Calculation**: Add 3 checklist items in `AtlasNodeSidecar`, check 2 of 3; verify `Table (5)` `CHECKLIST ROLL-UP` updates to `2/3 (67%)`.
- **`M-342` `[MANUAL]` Decision Pros & Cons + `[[WikiLinks]]` Backlinks**: Add Pros/Cons and `[[WikiLink]]` inside Markdown Note; verify `Incoming Backlinks` updates on target node.

#### Pillar 2: Signature Mechanics & SRE Service Catalog Parity (`M-343` – `M-358`)
- **`M-343` `[MANUAL]` Service Catalog Definition Mode (Name, Tier-1, Language, Team)**: Verify whether Atlas provides a Service Card / Catalog mode with `Tier-1 / Tier-2`, language (`Go`/`Node`/`Python`), and owning team (`Backstage` parity—flagged FAIL in Round 1).
- **`M-344` `[MANUAL]` Attachable SLA Metric Pills (`p99: 42ms · 99.99%`)**: Drag and dock SLA pill onto a service card; verify docked movement and breach color indicator.
- **`M-345` `[MANUAL]` Telemetry Health Aura (`Healthy`, `Degraded`, `Outage`)**: Toggle node health between Healthy, Degraded, and Outage; verify crimson border shift and radar aura pulse (`Backstage` parity).
- **`M-346` `[MANUAL]` Microservice Dependency Tracing (`API Gateway` -> Downstream DBs)**: Select `API Gateway`; verify downstream services & DBs spotlight cleanly while unrelated services dim (`IcePanel` parity).
- **`M-347` `[MANUAL]` Movable VPC Network Boundaries**: Group services inside a VPC container, drag VPC container, verify all enclosed services move together.
- **`M-348` `[MANUAL]` Failure Blast-Radius Simulation (`Redis` Outage)**: Simulate outage on a `Redis` / DB node; verify upstream/downstream impact warnings propagate across edges.
- **`M-349` `[MANUAL]` Multi-Cloud Tag Switcher (`AWS`, `GCP`, `On-Premises`)**: Toggle cloud environment tags; verify hybrid cloud boundary containers and filtering.
- **`M-350` `[MANUAL]` Service Runbook Drawer (Runbook URL, On-Call, Git Repo)**: Open service info drawer; verify dedicated fields for `Runbook URL`, `On-Call Rotation`, and `Repo URL` (not just strategy WikiLinks).
- **`M-351` `[MANUAL]` Focus Branch Mode (`Focus`)**: Select a deep branch, toggle `Focus`, verify selected branch + ancestor path spotlight while unrelated branches dim.
- **`M-352` `[MANUAL]` Cross-Branch Relationship Arcs**: Draw dashed `Supports`/`Depends On` arc between branches; verify arc label (e.g. `"Shared template metadata"`) does **NOT** overlap card headers!
- **`M-353` `[MANUAL]` Knowledge Graph Modal (`Graph`)**: Open `Graph` modal; verify node/wikilink/tag/arc edges render cleanly and node labels truncate gracefully with `…` (not abrupt 24-char mid-word chop).
- **`M-354` `[MANUAL]` Catalog Search & `0`-Match Empty State**: Search `"Postgres"` (0 matches) and `"SSO"` (matches); verify matching dims unrelated nodes AND `0`-match search dims all nodes + displays clear `"No matching nodes"` feedback (fixing Round-1 silent no-op!).
- **`M-355` `[MANUAL]` Tag Dropdown (`#sso`, `#postgres`) Filtering & Caret Layout**: Filter via `All tags` dropdown; verify caret alignment does not wrap awkwardly and clears cleanly.
- **`M-356` `[MANUAL]` Flashcards Study Mode (`Flashcards`)**: Launch `Flashcards` mode from toolbar; cycle cards, flip front/back notes, exit cleanly.
- **`M-357` `[MANUAL]` Pitch Mode (`Pitch`) WikiLink Parsing & Sidecar Clearance**: Enter `Pitch` mode; verify `[[WikiLinks]]` render as clickable/formatted links (NOT raw `[[...]]` brackets!) and canvas nodes don't clip behind dark pitch panel.
- **`M-358` `[MANUAL]` Atlas AI Studio**: Trigger AI branch expansion / synthesis in `AI Studio`; verify generated child nodes attach without overlap.

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-359` – `M-364`)
- **`M-359` `[MANUAL]` Cross-Studio Bridge: Atlas -> Deck (`Present Live in Deck`)**: Promote Atlas to Deck; verify cover, live Atlas portal, and closing slides generate cleanly with no title truncation or portal card overlap.
- **`M-360` `[MANUAL]` Cross-Studio Bridge: Atlas -> Plan (`1-Click Branch-to-Plan Sync`)**: Convert prioritized Atlas branch into Plan tasks; verify owner, priority, and checklist transfer.
- **`M-361` `[E2E]` Export Atlas as Markdown Outline / OPML / JSON**: Export Outline/JSON; verify hierarchy indentation and metadata survive.
- **`M-362` `[E2E]` Export Atlas Visual Diagram (PNG / SVG / Print)**: Print/export Map/Org/Fishbone; verify zero clipped outer nodes.
- **`M-363` `[E2E]` Source Excerpts (`+ Spawn Child`) Workflow**: Add source excerpt in sidecar, click `+ Spawn Child`, verify child node links to excerpt.
- **`M-364` `[E2E]` Calque Board Backlinks Navigation**: Link an Atlas node to another Calque board; click backlink and verify navigation to target board.

#### Pillar 4: Shortcuts & Navigation (`M-365` – `M-368`)
- **`M-365` `[MANUAL]` View Shortcuts (`1`–`7`)**: Press `1` through `7` outside text inputs; verify instant switch across `Map`, `Org`, `Fishbone`, `Timeline`, `Table`, `Outline`, `Matrix`.
- **`M-366` `[MANUAL]` Atlas Zen Mode & Timer Bar Clearance**: Toggle `Zen` mode; verify bottom timer input (`"Select Q3 anchor initiative..."`) and right bracket labels (`"PLG Activation Pa"`) do **NOT** clip at viewport edges.
- **`M-367` `[MANUAL]` Sidecar Toggle & Canvas Viewport Padding**: Open and close 340px `AtlasNodeSidecar`; verify canvas/bottom-bar controls (`Print` + rightmost button) shift with `340px` margin instead of getting buried under sidecar!
- **`M-368` `[MANUAL]` Undo/Redo on Node Delete & Reparent**: Delete a branch with 3 children, press `Cmd+Z`, verify entire subtree restores.

#### Pillar 5: Sharing, Permissions & Collab (`M-369` – `M-372`)
- **`M-369` `[E2E]` Atlas Embed Viewer (`/embed/:id`)**: Embed Atlas map; verify nodes and connectors center cleanly.
- **`M-370` `[E2E]` Two-Tab Atlas Sidecar & Node Edit Sync**: Edit node `Status` and `Priority` in Tab 1; verify Tab 2 updates view and `Table (5)` roll-up.
- **`M-371` `[E2E]` Share Link Read-Only Mode**: Open shared Atlas view without edit rights; verify `AtlasNodeSidecar` inputs are read-only.
- **`M-372` `[MANUAL]` Decision Matrix Scope Boundary Toggle (`Scope`)**: Toggle `Scope` on nodes; verify `"Phase 1 Priority Scope"` dashed boundary updates dynamically around scoped nodes.

#### Pillar 6: Persistence & Offline Resilience (`M-373` – `M-375`)
- **`M-373` `[E2E]` Offline Branch/Matrix/Checklist Edit + Reload**: Edit Matrix weights, checklist, and Markdown notes offline; reload and confirm persistence.
- **`M-374` `[E2E]` Multi-Atlas Board Switching**: Switch between Atlas boards via `Atlas ▾` dropdown without losing active filters or edits.
- **`M-375` `[E2E]` Restore Atlas Version Checkpoint**: Save and restore a checkpoint after structural node deletion.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-376` – `M-380`)
- **`M-376` `[UNIT]` Broken `[[WikiLink]]` & Self-Referential Links**: Link `[[NonExistent Node]]` and `[[Self]]`; verify graceful rendering with no broken-ref crash.
- **`M-377` `[UNIT]` Zero-Weight Criteria in Decision Matrix (`Matrix 7`)**: Set all weights to `0`; verify weighted scores show `0.0` (no `NaN` / divide-by-zero).
- **`M-378` `[E2E]` 100-Node Mind Map / Org Tree Stress Test**: Spawn 100 branches at depth 4; verify `Map`, `Org`, `Table`, and `Graph` remain responsive.
- **`M-379` `[MANUAL]` Long Owner / Long Node Title Overflow**: Enter 80-char owner (`P3 Elena Rostova...`) and title; verify clean ellipsis instead of abrupt truncation (`"Rosto.."`).
- **`M-380` `[MANUAL]` Delete Root Node Guard**: Attempt deleting the Root Map Node; verify deletion is safely blocked with explanatory tooltip.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-381` – `M-385`)
- **`M-381` `[AUTO-SWEEP]` Sub-Toolbar Summary & Bottom Bar Clearance (`1354×946`, `1280×800`)**: Verify `"Top: Self-Serve Team..."` summary and rightmost bottom-bar buttons never clip or go off-screen.
- **`M-382` `[AUTO-SWEEP]` Table & Matrix Horizontal Scroll at `900×800`**: Verify `Table 5` and `Matrix 7` remain horizontally scrollable inside narrow viewports.
- **`M-383` `[AUTO-SWEEP]` Dark Mode Contrast Across All 7 Views**: Audit `Map`, `Org`, `Fishbone`, `Timeline`, `Table`, `Outline`, `Matrix` in Dark Mode.
- **`M-384` `[MANUAL]` Keyboard Tree Navigation (`Arrow` Keys in Map/Outline)**: Navigate parent/child/sibling nodes using arrow keys.
- **`M-385` `[E2E]` Landing Page (`/atlas`) Verification**: Visit `/atlas`, verify HTTP 200, zero console/network errors, CTA routes to `/app/atlas`.

---

### STUDIO 8: Calque Deck (`/deck`, `/app/deck`, `/deck-live/:id`, `/room/:id`) — 55 Methods (`M-386` – `M-440`)
*Benchmarks: Pitch & Gamma | Key Files: `DeckStudioApp.tsx`, `DeckSlideStage.tsx`, `DeckInspectorPanel.tsx`, `DeckPresenterModal.tsx`, `DeckModalsAndPanels.tsx`, `DeckPublicRoutes.tsx`, `PresentationRemoteModal.tsx`, `deckEngine.ts`, `server.ts`*

#### Pillar 1: Creation, Templates & Slide Management (`M-386` – `M-396`)
- **`M-386` `[MANUAL]` Left Thumbnail Rail Drag-and-Drop Reordering**: Drag Slide 4 above Slide 2 in the **left thumbnail rail** (`DeckStudioApp.tsx:980-1029`); verify `draggable` works, drop indicator shows, and `#1–#N` recalculate (fixing Round-1 `draggable=null`!).
- **`M-387` `[MANUAL]` Slide Grid (`2`) Drag Reordering, `←`/`→` Buttons & Tab Highlight**: Reorder cards in `Slide Grid 2` via drag-and-drop AND `←`/`→` buttons; verify **`Edit 1` does NOT remain highlighted dark** while `Slide Grid 2` is active!
- **`M-388` `[MANUAL]` `+ Slide` Picker & Index Kicker Accuracy**: Click `+ Slide`; verify accurate slide kicker index (NOT `06 · Split Narrative` at `02/06`).
- **`M-389` `[MANUAL]` Slash Menu (`/`) Insert Templates**: Press `/` on slide stage; verify `Title Cover`, `Split Narrative`, `KPI Metric Grid`, `2-Column Comparison`, `Data Chart`, `Word Cloud`, `Quote/Code`, `Interactive Poll/Quiz`, `Closing CTA` all insert cleanly.
- **`M-390` `[MANUAL]` Inspector `Master Layout` Switch Preservation/Seeding**: Switch an existing `Split` slide to **`Comparison & Poll`** in `DeckInspectorPanel`; verify it seeds/preserves `Option A` & `Option B` items and exposes Inspector inputs (fixing Round-1 blank columns!).
- **`M-391` `[MANUAL]` Slide Surface Themes (`Paper White`, `Warm Neutral`, `Ink Dark`) & Brand Masters**: Toggle Slide Surface and `Brand · Masters`; verify master styling applies consistently across slides.
- **`M-392` `[MANUAL]` Notes View (`3`) Bulk Speaker Notes Editing**: Switch to `Notes (3)`, edit speaker notes across multiple slides, verify sync back to Presenter View.
- **`M-393` `[MANUAL]` Slide Status (`Draft`, `In Review`, `Approved`) & `Audit` Checker**: Change status to `Approved`; click `Audit (N)` modal to inspect remaining `Draft` slides or missing titles and jump to fix them.
- **`M-394` `[MANUAL]` AI Slide Polish (`Tighten Copy`, `-> 3 Metrics`, `Draft Notes`, `ES/FR/DE/JA`)**: Run AI Slide Polish actions in `DeckInspectorPanel`; verify clean copy/note updates or graceful offline fallback.
- **`M-395` `[MANUAL]` Duplicate (`Copy`), Hide Slide (`+ Master / Hide`), & Delete Slide**: Duplicate and hide slides in Grid/Inspector; verify hidden slides are excluded from Presenter & `/deck-live/:id`.
- **`M-396` `[MANUAL]` `16:9 Slide` vs. `Fluid Card` Stage Toggle**: Toggle stage format; verify 16:9 aspect ratio locks cleanly without clipping slide headlines.

#### Pillar 2: Studio Signature Mechanics (`M-397` – `M-411`)
- **`M-397` `[MANUAL]` Presenter Mode (`Cmd+P` / `Ctrl+P` & `Present`)**: Launch Presenter View; verify `Cmd+P` AND `Ctrl+P` trigger Presenter View (not OS print dialog), and evaluate dual-screen vs. modal layout.
- **`M-398` `[MANUAL]` Presenter Timer Controls (`Pause`, `Resume`, `Reset`)**: Verify elapsed timer is interactive (Pause/Resume/Reset), not just a static `<span>` resetting on close.
- **`M-399` `[MANUAL]` Presenter Speaker Notes Visibility `<1024px` (`900×800`)**: Resize viewport to `900×800` inside Presenter View with `Notes (N)` active; verify speaker notes remain visible (fixing Round-1 `hidden lg:flex` bug!).
- **`M-400` `[MANUAL]` Step-by-Step Build Reveal (`ArrowRight` / `ArrowLeft`)**: Navigate multi-bullet slides in Presenter View (`Build step 1/3 -> 2/3 -> 3/3`); verify smooth incremental reveal.
- **`M-401` `[E2E]` Live Audience URL (`/deck-live/:id`) Multi-Tab Real-Time Sync**: Click `Go Live · QR`, open `/deck-live/:id` in Tab 2; advance slides rapidly in Presenter View -> verify Tab 2 syncs via WebSocket (or race-free polling without jump-backs!) and locks 16:9 stage.
- **`M-402` `[E2E]` Mobile Presenter Remote (`Remote` Tab & `PresentationRemoteModal`)**: Switch Tab 2 to `Remote`, tap `Next Slide ->` and `<- Prev Slide`; verify Presenter View advances cleanly.
- **`M-403` `[E2E]` Live Audience Polls (Launch from Console, Animate Bars, Deduplicate, Persist)**: Launch/open poll from Presenter Console, vote in `/deck-live/:id`; verify: (1) progress bars **animate smoothly** via CSS transition, (2) repeated clicks from same attendee don't stack infinitely, and (3) **reloading `/app/deck` preserves live vote tallies** (`commitDeckState` fix!).
- **`M-404` `[E2E]` Live Quiz Reveal & 1–5 Rating Scale**: Test `Knowledge Check Quiz` (`Reveal Quiz Answer`) and `1–5 Rating Scale` in `/deck-live/:id`; verify live score/average updates.
- **`M-405` `[E2E]` Audience Q&A Queue (`Ask`, Upvote `▲`, `Pin on Stage`, `Mark Answered`)**: Submit a question in `/deck-live/:id`, upvote it, pin it on stage from Presenter Console, verify live display.
- **`M-406` `[MANUAL]` Interactive Laser Pointer (Hold `L`, Glowing Trail & Audience Sync)**: Press-and-hold (and toggle) `L`, sweep cursor across slide; verify **smooth glowing red SVG trail** (not static single dot) AND real-time sync onto `/deck-live/:id`!
- **`M-407` `[MANUAL]` Presenter Pen Annotation (`D`) & Clear Ink (`X`)**: Toggle `D`, draw ink notes over a slide during presentation, press `X` to clear cleanly.
- **`M-408` `[E2E]` Stakeholder Review Room (`/room/:id`) Anchored Comments & Approval**: Publish Review Room from `Analytics 4`, open `/room/:id`; verify **anchored comment pins/composer** AND **`"Approve Slide Deck"`** workflow exist and persist back to Deck status!
- **`M-409` `[MANUAL]` Multi-Studio Board Compiler (`Storyteller` & Workspace Bulk Compile)**: Select `1 Trace + 1 Schema + 1 Plan` board in `Storyteller` (`Instant Board Compile`) AND Workspace bulk compile; verify all selected studios appear (no `Trace` omission, no `.slice(0, 3)` silent drop of 4th board, no `W0–Wundefined` / `0 pts`, and no portal card text overlap).
- **`M-410` `[MANUAL]` Slide Transition Animations (`Smooth Push`, `Fade`, `Slide`, `Subtle Scale`)**: Select `"Smooth Push"` (and existing transitions), navigate slides forward/backward with Arrow keys in Presenter View (and Edit/Grid); verify directional 60fps push animation.
- **`M-411` `[E2E]` Deck Engagement Analytics (`Analytics 4`) Accuracy**: View slides in Presenter & Review Room, open `Analytics 4`; verify `keepalive` beacons record last-slide dwell on unmount (`DeckReviewRoomPage`) and `Completion Rate` uses 1-based slide count (not 0-based `maxSlideIdx`).

#### Pillar 3: Import, Export & Cross-Studio Bridges (`M-412` – `M-417`)
- **`M-412` `[E2E]` High-Resolution 16:9 Vector PDF Export (`@media print` / PDF)**: Click Export PDF / `Print Multi-Page PDF`; verify `@media print` CSS rules (`>0` rules!) hide editor chrome, format clean `16:9` slide pages without browser-hang blocking, and keep crisp vector text (`Pitch` parity).
- **`M-413` `[E2E]` Deck JSON / Markdown Script Export**: Export Deck JSON & Markdown speaker notes script; verify exact slide/note parity.
- **`M-414` `[E2E]` Live Portal Synchronization When Source Board Mutates**: Edit a linked Trace/Plan/Atlas board, return to Deck Portal slide; verify live portal card updates dynamically.
- **`M-415` `[MANUAL]` Click-Through From Portal Slide (`Open Live <Studio> ->`)**: Click portal CTA in Review Room / Edit mode; verify clean navigation to source board.
- **`M-416` `[E2E]` Analytics Telemetry Reset (`Reset Telemetry`)**: Click `Reset Telemetry` in `Analytics 4`; verify `GET /api/deck-analytics/:id` resets views/dwell to zero cleanly.
- **`M-417` `[MANUAL]` Deck Starter Templates (`Q3 Executive Review`, `Growth & Revenue`, `Interactive All-Hands`, `Design Critique`)**: Load each starter template from `Deck ▾` menu; verify clean slides with zero broken layouts.

#### Pillar 4: Shortcuts & Navigation (`M-418` – `M-421`)
- **`M-418` `[MANUAL]` Edit & Grid Arrow-Key Slide Navigation**: Press `ArrowUp`/`ArrowDown` or `ArrowLeft`/`ArrowRight` when focus isn't in an input; verify active slide changes smoothly.
- **`M-419` `[MANUAL]` Mode Tab Switching (`1` Edit, `2` Slide Grid, `3` Notes, `4` Analytics)**: Test `1–4` shortcuts and tab clicks.
- **`M-420` `[MANUAL]` Presenter Exit (`Escape` / `Exit`) Restoration**: Exit Presenter View via `Escape` and `Exit` button; confirm editor returns to current slide without losing edits.
- **`M-421` `[MANUAL]` Command Palette (`Cmd+K`) in Deck**: Verify `Cmd+K` works in `/app/deck` for slide jump and commands.

#### Pillar 5: Sharing, Permissions & Multi-Tab (`M-422` – `M-426`)
- **`M-422` `[E2E]` Live Audience Invalid Session ID (`/deck-live/invalid_999`)**: Open non-existent live ID; verify clean `"Session ended or not found"` screen instead of infinite spinner.
- **`M-423` `[E2E]` Review Room Invalid ID (`/room/invalid_999`)**: Open non-existent room ID; verify `"Review Room Unavailable"` error state.
- **`M-424` `[E2E]` Multiple Simultaneous Audience Attendees (3 Tabs)**: Join `/deck-live/:id` from 3 contexts; verify `"3 joined"` counter, concurrent poll voting, and reactions (`👏`, `✋`, `🔥`, `💡`).
- **`M-425` `[E2E]` Review Room Bundle Board Access**: Publish Review Room with 3 bundled workspace boards; verify board cards display cleanly in `/room/:id`.
- **`M-426` `[MANUAL]` Live Session QR Code & Copy Join Link**: Verify QR code renders cleanly in Presenter Console and `"Copy Join Link"` copies exact `/deck-live/:id` URL.

#### Pillar 6: Persistence & Offline Resilience (`M-427` – `M-429`)
- **`M-427` `[E2E]` Offline Slide Edit, Reorder & Speaker Notes Reload**: Reorder slides, add metric slide, edit notes offline; reload and confirm persistence.
- **`M-428` `[E2E]` Live Poll Result Persistence Across Reload**: Confirm audience votes recorded during `Go Live` remain saved on `/app/deck` after `page.reload()`.
- **`M-429` `[E2E]` Review Room Metadata Persistence Across Server Restart**: Verify published `/room/:id` survives or reports clear status.

#### Pillar 7: Negative, Corrupt & Stress Inputs (`M-430` – `M-435`)
- **`M-430` `[MANUAL]` Presenter Mode Headline & Poll Option Overflow**: Open `Live Audience Poll` in Presenter View with Q&A & Notes sidebars open; verify headline does **NOT** clip under kicker bar and option labels remain readable!
- **`M-431` `[MANUAL]` Empty Deck / All Slides Hidden in Present**: Hide all slides except 1 (or all slides) and click `Present`; verify graceful guard instead of `undefined` slide crash.
- **`M-432` `[UNIT]` Zero-Vote Poll Percentage Division**: Create poll with `0` total votes; verify `0% (0)` displays cleanly without `NaN%`.
- **`M-433` `[E2E]` 40-Slide Deck Rendering & Presenter Navigation**: Build 40 slides; verify left rail scroll, Slide Grid, and rapid `ArrowRight` stepping stay smooth.
- **`M-434` `[UNIT]` XSS in Audience Q&A Submission**: Submit `<script>alert(1)</script>` via `/deck-live/:id` Q&A form; verify React escapes text safely on Presenter Console.
- **`M-435` `[MANUAL]` `Next` Locator / Button Ambiguity Check**: Verify Presenter Console `"Next"` button has a distinct accessible name/test-id separate from slide text `"Next Steps & Owners"`.

#### Pillar 8: Responsive Layout, Theme & Accessibility (`M-436` – `M-440`)
- **`M-436` `[AUTO-SWEEP]` Top Deck Title & Toolbar Fit (`1280×800`, `900×800`)**: Verify title doesn't abruptly cut to `"Prod..."` and toolbar buttons don't wrap awkwardly.
- **`M-437` `[AUTO-SWEEP]` Dark Mode Slide Surfaces (`Paper White` vs `Ink Dark`)**: Verify Presenter View, Edit Stage, and `/deck-live/:id` maintain crisp contrast in Dark & Light modes.
- **`M-438` `[AUTO-SWEEP]` `/deck-live/:id` Mobile Portrait (`390×844`) Layout**: Open audience URL on mobile viewport; verify slide, poll options, reactions, and `Ask` form fit with zero horizontal scroll.
- **`M-439` `[AUTO-SWEEP]` `Analytics 4` Table & Bundled Board Chips Overflow**: Verify per-slide analytics table and board chips render cleanly at `900×800`.
- **`M-440` `[E2E]` Landing Page (`/deck`) Verification**: Visit `/deck`, verify HTTP 200, zero console/network errors, CTA opens `/app/deck`.

---

### STUDIO 9: Workspace, Enterprise Platform & Cross-Cutting Infrastructure (`/workspace`, `/embed/:sceneId`, API, PWA) — 60 Methods (`M-441` – `M-500`)
*Benchmarks: Notion Enterprise & Miro Enterprise | Key Files: `WorkspaceDashboard.tsx`, `App.tsx`, `InteractiveEmbedViewer.tsx`, `LocalVaultPanel.tsx`, `WorkspaceShareModal.tsx`, `WorkspaceTeamPlanView.tsx`, `WorkspaceConnectorsPanel.tsx`, `NotificationInboxDrawer.tsx`, `CloudScannerModal.tsx`, `EraserbotGitSyncModal.tsx`, `CrossAppPromoteModal.tsx`, `projectSpacesEngine.ts`, `eraserbotEngine.ts`, `cloudScannerEngine.ts`, `workspaceHubEngine.ts`, `workspaceGovernanceEngine.ts`, `offlineVault.ts`, `server.ts`*

#### Pillar 1: Workspace Hub, Project Spaces & Organization (`M-441` – `M-450`)
- **`M-441` `[MANUAL]` Project Spaces Initial Selection & Health Math (`0–100%`)**: Open `/workspace -> Project Spaces`; verify initial active card selection matches `INITIAL_PROJECT_SPACES[0]` (`space_core_infra`), and health score computes real `0–100%` metrics (NOT 3 hardcoded buckets `60/75/95%`)!
- **`M-442` `[MANUAL]` Trashed Boards Excluded from Project Space Counts & Health**: Move a linked board (`Product Strategy Atlas`) to **Trash**; verify linked Space board count and health score decrement immediately.
- **`M-443` `[MANUAL]` Risk Badge Formatting & Title Truncation**: Inspect Project Space cards; verify risk pill renders `"At Risk"` in amber/red (NOT raw `"At_risk"` inside a green pill!) and `60% Health` doesn't wrap awkwardly across 2 lines.
- **`M-444` `[MANUAL]` Create Project Space (`"Global Payments"`, `sarah@calque.dev`)**: Open Create Space form; verify `"Target Quarter"` defaults cleanly to empty or `"Q4 2026"` (NOT `"99.99%"`!), submit, verify new card appears in grid and persists across reload.
- **`M-445` `[MANUAL]` Link & Unlink ALL Unlinked Boards (No `.slice(0, 5)` Cap)**: With 8+ unlinked boards in workspace, open `"Link another board"`; verify all 8+ boards are searchable/selectable (fixing `.slice(0, 5)` truncation), link/unlink updates health & counts, and badges read **`SCHEMA`** (not legacy `ARCHITECT`).
- **`M-446` `[MANUAL]` Workspace Studio Lens Filtering & Folders**: Filter Workspace boards by All / each of the 8 studios; create, rename, move boards into folders, star/favorite boards, verify counts update.
- **`M-447` `[MANUAL]` Trash & Restore Workflow**: Move board to Trash, open Trash view, restore board, permanently delete board; verify deterministic cleanup from IndexedDB and server.
- **`M-448` `[MANUAL]` Global Activity Inbox Drawer Persistence Across All Tabs**: Check top-bar Bell icon on **Boards, Project Spaces, Team & Plan, Backups, Templates, and Libraries** tabs; verify Bell icon remains accessible everywhere (fixing `bellCount=0` disappearance!).
- **`M-449` `[MANUAL]` Notification Filtering (`All`, `Unread`, `Mentions`, `Alerts`, `Git Sync`) & `Mark All Read`**: Test every filter pill, verify readable badges (`SLA Alert`, `Git Sync`, not raw `SLA_ALERT`), verify live scene events (`extractNotificationsFromScenes`) aggregate, and `"Mark all read"` resets badge to `0`.
- **`M-450` `[MANUAL]` Workspace Connectors (`WorkspaceConnectorsPanel` — Slack / Teams / GitHub / Linear)**: Configure/test webhook URLs (`isSafeWebhookTargetUrl` SSRF guard blocking `127.0.0.1` / `169.254.169.254`), verify Slack/Teams payload preview.

#### Pillar 2: Enterprise DevOps, Scanners & Search (`M-451` – `M-464`)
- **`M-451` `[MANUAL]` Eraserbot CI Git Sync Board Selector & Branch Switch**: Open `"Eraserbot CI"`; verify **board picker** allows choosing any Schema board (not hardcoded to `scene_cloud_arch`), switch branch to `feature/infra-sync`, verify `.eraserdiagram` syntax validation and unclipped file path input.
- **`M-452` `[E2E]` Eraserbot PR Trigger Notification & Honest Status**: Click `"Trigger Eraserbot PR"`; verify either real Git API integration or clear simulated preview badge, AND verify a real PR notification is appended to **Activity Inbox**.
- **`M-453` `[MANUAL]` Cloud Infrastructure Scanner (`AWS` & `GCP`) & Drift Badge Color**: Run Cloud Scanner on `AWS` (`us-east-1`) and `GCP`; verify `"DRIFT FOUND"` status renders in **amber/crimson** (NOT green!), and detect `missing_in_diagram`, `missing_in_cloud`, and `config_mismatch`.
- **`M-454` `[E2E]` Import Cloud Assets to Canvas (Unique ID, Toast, & Clear Placement)**: Click `"Import Assets to Canvas"`; verify: (1) **NO duplicate `scene_cloud_arch` ID / React duplicate-key ConsoleError**, (2) raw ISO timestamp is formatted human-readably, (3) success toast/navigation opens the updated board, and (4) imported nodes spawn in free space instead of overlapping existing `(100, 100)` ERD tables!
- **`M-455` `[MANUAL]` Deep Workspace Search (`Cmd+K`) Across ALL 8 Studios & `studioData`**: Press `Cmd+K` on `/workspace` AND inside all 8 studios; search text inside **Sketch, Huddle, Schema, Plan (`PLN-105`), Frame, Flow, Atlas (`studioData`!), and Deck**, verify trashed boards are excluded unless toggled, and `"Jump to node"` navigates directly to the match!
- **`M-456` `[MANUAL]` Interactive Embed Viewer (`/embed/:sceneId`) Pan, Zoom & `<iframe>` Generator**: Visit `/embed/scene_cloud_arch`; verify: (1) `+`/`-`/mouse-wheel zoom AND **click-and-drag panning** (`translate(x, y) scale(z)`) work smoothly, (2) `Embed Code` opens a clean `<iframe>` generator modal/preview (not silent copy-only), and (3) `allowEmbed === false` blocks embedding.
- **`M-457` `[E2E]` Interactive Embed Viewer 404 on Invalid Scene ID (`/embed/nonexistent_id`)**: Visit `/embed/nonexistent_id`; verify explicit `"Board not found"` 404 state (fixing silent fallback to `scenes[0]`) and reactive route updates.
- **`M-458` `[E2E]` Universal File Import via File Picker (`.excalidraw`, `.drawio`, `.rtb`, `.lucid`, `.mermaid`, `.sql`, `.prisma`)**: Import valid samples of each format via Import File button; verify clean parsing, correct studio routing, and unclipped thumbnail text.
- **`M-459` `[E2E]` Universal File Import via Window Drag-and-Drop (`ArrayBuffer` & `inflateRawSync`)**: Drag-and-drop binary `.rtb`, `.lucid`, and raw-deflated `.drawio` files onto the workspace window (`App.tsx:2198-2241`); verify binary ZIPs parse cleanly via `importUniversalWorkspaceFile` instead of turning into garbled UTF-8 sticky notes!
- **`M-460` `[MANUAL]` Multi-Board Bulk Selection & `CrossAppPromoteModal` (`Bulk Compile to Deck`)**: Select 3 boards across Trace, Schema, and Plan in Workspace grid, click `Compile Deck`; verify synthesized multi-slide Deck opens cleanly.
- **`M-461` `[MANUAL]` Community Stencil Library Packs (`installCommunityLibraryPack`)**: Install and remove community library packs in Workspace Libraries tab; verify packs appear inside Trace/Schema library drawers.
- **`M-462` `[MANUAL]` Workspace Template Gallery (`TemplateStudioView`)**: Preview and instantiate templates for all 8 studios from Workspace Templates tab.
- **`M-463` `[E2E]` Server Health & Observability (`/api/health`)**: Query `/api/health` while active; verify clean JSON metrics (`activePeers`, uptime, status `ok`).
- **`M-464` `[E2E]` Legacy Brand Hygiene Sweep (`Calque` vs. `velum` / `ARCHITECT`)**: Verify export filenames (`calque_offline_vault_*.calque.json`), UI copy, and badges consistently say `Calque` / `Schema` rather than `velum` / `ARCHITECT`.

#### Pillar 3: Security, RBAC, Backup & Guest Open Sessions (`M-465` – `M-478`)
- **`M-465` `[E2E]` Team RBAC Invite Error Handling (`403` vs. `200`)**: Invite `viewer.qa@calque.dev` as `Viewer`; verify if server returns `403`, UI displays an **error banner** and does NOT optimistically append the member with a green `"Invited..."` toast!
- **`M-466` `[E2E]` Team RBAC `Viewer` Edit Enforcement (Client & Server)**: Authenticate/switch session as an invited `Viewer`; verify **`canMemberPerformGovernanceAction`** blocks creating, editing, deleting, importing, and `PUT /api/workspace/scenes/:id` (`403 Forbidden`) across all 8 studios (`Notion`/`Miro` parity).
- **`M-467` `[E2E]` Team RBAC `Admin` vs. `Editor` Governance Policies**: Verify `Viewer` and `Editor` cannot modify SSO/SCIM/Retention/RBAC settings in `WorkspaceTeamPlanView` (`updateWorkspacePolicies`).
- **`M-468` `[E2E]` Vault Backup Full Deterministic Export & Restore**: Download full vault backup; verify export includes **scenes, folders, libraries, members, policies, projectSpaces, notifications, and checkpoints**; delete 2 boards, re-import backup, verify exact deterministic restoration.
- **`M-469` `[E2E]` Vault Restore Strict Validation (Reject Corrupt JSON)**: Upload `{ malformed json !!!` or wrong-schema JSON in `Backups`; verify **`LocalVaultPanel` displays an explicit error banner** (fixing Round-1 false-success `"Restored vault archive"` bug!).
- **`M-470` `[E2E]` 24-Hour Guest Open Session Publication & Incognito Access**: Enable `24h Open Session` on a newly created local board, copy share link, open in a **fresh incognito `browser.newContext()`** (zero IndexedDB, no login) -> verify `WorkspaceShareModal` published to `/api/share/...` so the exact board loads cleanly (`Miro` Open Session parity)!
- **`M-471` `[E2E]` 24-Hour Guest Open Session Token & Expiry Enforcement**: Open link with `token=INVALID_EXPIRED_TOKEN_000`, expired `openSessionExpiresAt`, and unknown `scene=scene_not_in_idb_999`; verify `/api/share/status/:id` returns real `expiresAt`, invalid/expired tokens are **rejected (`401`/`410` expired screen)**, and missing scenes do NOT silently load another local board!
- **`M-472` `[E2E]` Passcode-Protected Public Share Verification**: Enable passcode on a shared board, open in incognito, verify passcode prompt blocks board content on wrong passcode and unlocks on correct passcode.
- **`M-473` `[E2E]` Guest Auth Token Issuance (`/api/auth/guest`) & Session Signing**: Verify `/api/auth/guest` issues valid signed session and protects write endpoints cleanly.
- **`M-474` `[E2E]` Blob Upload & Retrieval (`/api/blobs` / `ServerBlobStore`)**: Upload image inside board, verify server blob persistence and retrieval in incognito share.
- **`M-475` `[E2E]` Yjs Room Persistence (`ServerYjsRoomStore`)**: Edit collaborative board, close all peers, reopen room, verify Yjs room state flushed cleanly.
- **`M-476` `[E2E]` SSRF Protection on Workspace Webhooks (`isSafeWebhookTargetUrl`)**: Attempt saving `http://localhost:3000/api/health`, `http://127.0.0.1`, `http://169.254.169.254` as Slack/Teams webhook; verify server rejects private/loopback URLs.
- **`M-477` `[E2E]` Content Security / Sanitizing Workspace Payload (`sanitizeWorkspacePayload`)**: Send malformed/oversized payload to `PUT /api/workspace/state`; verify `400 Bad Request` with clear error JSON (never `500`).
- **`M-478` `[MANUAL]` Quota / Storage Limit & Disk-Error Handling**: Verify `estimateVaultSizeBytes` meter updates accurately and failed `PUT /api/workspace/state` surfaces a clear non-blocking retry warning.

#### Pillar 4: Routing, PWA, Build & Cross-Cutting Resilience (`M-479` – `M-500`)
- **`M-479` `[E2E]` All 19 Suite Routes HTTP 200 & Zero Fallback Errors**: Verify `/`, `/sketch`, `/workshop`, `/architect`, `/plan`, `/frame`, `/flow`, `/atlas`, `/deck`, `/app/sketch`, `/app/workshop`, `/app/architect`, `/app/plan`, `/app/frame`, `/app/flow`, `/app/atlas`, `/app/deck`, `/workspace`, `/pricing`, `/security`, `/roadmap`.
- **`M-480` `[E2E]` Legacy Alias Routes (`/trace`, `/huddle`, `/schema`, `/app/trace`, `/app/huddle`, `/app/schema`, `/dashboard`, `/boards`)**: Verify `normalizeAppAlias` routes every alias cleanly to its studio.
- **`M-481` `[E2E]` Direct URL Query Params (`?view=editor&app=...&scene=...&autostart=1`)**: Verify backward-compatible query-param deep links load the target studio and scene.
- **`M-482` `[E2E]` Marketing Chrome Links (`MarketingNavbar` & `MarketingFooter`)**: Click every header/footer link across `/`, `/pricing`, `/security`, `/roadmap`; verify zero broken anchors (`#security`) or dead buttons.
- **`M-483` `[E2E]` PWA ServiceWorker & Manifest Verification (`PWAInstallControl`, `/dev-sw.js`)**: Verify zero `UnknownError: Failed to register a ServiceWorker` errors and valid `manifest.webmanifest` (`Calque Studio`).
- **`M-484` `[E2E]` `OfflineIndicator` Online/Offline State Flip**: Toggle `navigator.onLine` / Playwright `setOffline(true)` -> verify `OfflineIndicator` badge updates immediately and clears on reconnect.
- **`M-485` `[E2E]` `ErrorBoundary` Fault Isolation**: Trigger a controlled component error inside an editor panel; verify `ErrorBoundary` catches cleanly with recovery CTA instead of white-screening the app.
- **`M-486` `[E2E]` `npm install` Clean Dependency Resolution & `npm run build` / `lint`**: Verify `package.json` resolves cleanly without `--legacy-peer-deps` (`vite` vs. `esbuild`), `npx tsc --noEmit` exits `0`, and `vite build` succeeds.
- **`M-487` `[AUTO-SWEEP]` Workspace Header, Search Input & Sidebar Alignment (`1440px`, `1280px`, `900px`)**: Verify `"Search boards or c..."` placeholder doesn't clip next to `⌘K`, `"Plus"` badge has no character artifact, and `$15 / editor / mo` doesn't wrap awkwardly.
- **`M-488` `[AUTO-SWEEP]` Dark Mode Full Workspace Sweep**: Verify Boards grid, Project Spaces, Team & Plan, Backups, Inbox Drawer, Cloud Scanner, and Embed Viewer in Dark Mode (`0` contrast violations).
- **`M-489` `[AUTO-SWEEP]` Mobile Responsive Workspace (`390×844`)**: Open `/workspace` at `390×844`; verify collapsible sidebar, single-column board cards, and reachable `Cmd+K`/Import actions.
- **`M-490` `[UNIT]` Universal Importer Fuzzing (`.excalidraw`, `.drawio`, `.rtb`, `.lucid`, `.mermaid`)**: Feed truncated/corrupt/empty files of all 5 extensions into `importUniversalWorkspaceFile` and `parseImportedFileToElements`; confirm graceful errors without uncaught exceptions.
- **`M-491` `[UNIT]` `validateAndQuarantineScenes` Recovery**: Seed IndexedDB with 1 corrupt scene alongside 5 valid scenes; verify corrupt scene quarantines without breaking workspace boot.
- **`M-492` `[E2E]` Deep Link Scene Switch Under Rapid Navigation**: Rapidly switch `/app/sketch` -> `/app/plan` -> `/app/flow` -> `/app/deck` -> `/workspace`; verify zero stale state leakage or `net::ERR_ABORTED` uncaught errors.
- **`M-493` `[MANUAL]` UI Language Switcher (`UILanguageCode`)**: Switch UI language in Workspace/Settings; verify translated labels render without breaking button widths.
- **`M-494` `[E2E]` Large Workspace Stress Test (`100` Scenes + `20` Folders)**: Seed 100 scenes across 20 folders; verify `/workspace` grid load `< 1s`, `Cmd+K` search `< 100ms`, and Vault backup size calculation accuracy.
- **`M-495` `[MANUAL]` Keyboard-Only Workspace Navigation**: Navigate Workspace tabs, board cards, Inbox drawer, and `Cmd+K` using only `Tab`/`Enter`/`Escape`/Arrows.
- **`M-496` `[E2E]` Concurrent Tab IndexedDB + LocalStorage Sync**: Delete or rename a board in Tab 1 `/workspace`; verify Tab 2 reflects change cleanly without reviving deleted board.
- **`M-497` `[E2E]` Local Server Memory & WebSocket Leak Check**: Open and close 20 WebSocket collab rooms; check `/api/health` `activePeers` returns cleanly to `0`.
- **`M-498` `[AUTO-SWEEP]` Console & Unhandled Promise Rejection Gate Across All 500 Methods**: Aggregate browser console across full suite; assert **`0` `console.error`**, **`0` `pageerror`**, and **`0` unexpected `HTTP 5xx`**.
- **`M-499` `[MANUAL]` Final Cross-Studio Round-Trip Chain (`Trace -> Frame -> Atlas -> Deck -> Review Room`)**: Execute an end-to-end user journey spanning 5 studios, verifying data continuity at every hop.
- **`M-500` `[MANUAL]` Release Gate Competitor Parity Sign-Off**: Score all 9 studios (`1–5`) against all 18 competitors; release passes only when **0 P0s**, **0 P1s**, **>=95% pass rate across M-001..M-500**, and **>=4.0/5.0 average competitor parity**.

---

## 5. How to Execute This Playbook After Your Next GitHub Push

1. **Pull & Diff (`git pull && git diff --stat`)** to identify every modified studio/engine.
2. **Run Tier 1 (`[UNIT]` + `[AUTO-SWEEP]`)**: Automatically executes ~200+ button, bounding-box, clipping, Dark Mode, `aria-label`, and engine assertions across `1440×900`, `1280×800`, and `900×800` in under 2 minutes.
3. **Run Tier 2 (`[E2E]`)**: Verifies all imports/exports, real file downloads, incognito Open Sessions, RBAC Viewer blocking, offline IndexedDB reload, and 2-tab live Deck sync.
4. **Run Tier 3 (`[MANUAL]`)**: One dedicated interactive browser QA engineer per studio validates visual fidelity, dragging, ink/connector physics, screenshots, and signs off against the 18 competitor benchmarks.
