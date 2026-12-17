# Executive Round-2 QA & Competitive Benchmark Summary — Calque Studio Suite (102 Methods)

- **Audit Scope**: Brutal Round-2 QA across all **9 Calque Studios + Enterprise Platform** (`http://localhost:3000`) following pull of `origin/main` (`drawerapp.git`) and integration of **Studio 7 (`Atlas` SRE Topology)** changes.
- **Methodology**: Combined live automated Playwright multi-viewport sweeps (`1440×900`, `1280×800`, `900×800`, Light & Dark modes), brutal interactive clickflow testing against **18 real competitors (2 per studio)**, TypeScript strict check (`npx tsc --noEmit`), Vite production build (`npm run build`), and 42 unit test suites (`418/418` passing).
- **Latest Verification Results (Post-Fix)**:
  - `npx tsc --noEmit` → **PASS (`TSC_EXIT=0`)**
  - `npx tsx --test src/utils/*.test.ts` → **PASS (`418 / 418` tests, `42` suites, `0` failed, `0` skipped)**
  - `npm run build` → **PASS (`BUILD_EXIT=0`, 1,925 modules bundled)**
  - Multi-viewport sweep (`sweep_part1_layout.mjs`) → **`0` console errors, `0` page errors, `0` failed requests** across `/workspace`, `/app/sketch`, `/app/workshop`, `/app/architect`, `/app/plan`, `/app/frame`, `/app/flow`, `/app/atlas`, `/app/deck` *(only `/embed/scene_cloud_arch` showed expected 404 because share was revoked in `.velum-data`, while active `/embed/scene_cloud_1797487276027_89yp` + `/embed/nonexistent_qa_999` both verified in `sweep_part3`)*
  - Direct live bug-fix suite (`verify_round2_fixes.mjs` + `check_dark.mjs`) → Verified ISO timestamp formatting, Trash badge/content match, Viewer RBAC disablement across 5 controls, `BulkStickyModal` `Escape`, Dark Mode `--velum-on-accent` contrast (**12.8:1** `#0a0a0b` on `#f3c9b6`), Atlas `cardW=220` sidecar clearance (`924 <= 940`), Atlas `Clear Spotlight`, and Deck `Ctrl+P`.

---

## 1. Suite-Wide Round-1 → Round-2 Scorecard (102 Methods)

| # | Studio / Area | Competitors | Methods | R1 PASS | R2 **PASS** | R2 **PARTIAL** | R2 **FAIL** | Avg Rubric Score (1–10) | Detailed Report |
| :-: | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :--- |
| 1 | **Calque Trace** | Excalidraw & tldraw | 12 | 4 | **7** | 5 | **0** | **7.6** | [01_calque_trace_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/01_calque_trace_qa.md) |
| 2 | **Calque Huddle** | FigJam & Miro | 12 | 1 | **8** | 4 | **0** | **7.7** | [02_calque_huddle_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/02_calque_huddle_qa.md) |
| 3 | **Calque Schema** | Eraser.io & dbdiagram.io | 12 | 2 | **7** | 5 | **0** | **8.1** | [03_calque_schema_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/03_calque_schema_qa.md) |
| 4 | **Calque Plan** | Linear & Jira Product Discovery | 10 | 0 | **7** | 3 | **0** | **8.0** | [04_calque_plan_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/04_calque_plan_qa.md) |
| 5 | **Calque Frame** | Figma & Framer | 10 | 0 | **7** | 3 | **0** | **8.1** | [05_calque_frame_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/05_calque_frame_qa.md) |
| 6 | **Calque Flow** | Lucidchart & Camunda Modeler | 10 | 0 | **7** | 3 | **0** | **7.9** | [06_calque_flow_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/06_calque_flow_qa.md) |
| 7 | **Calque Atlas** | Spotify Backstage & IcePanel | 10 | 1 | **10** | 0 | **0** | **8.5** | [07_calque_atlas_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/07_calque_atlas_qa.md) |
| 8 | **Calque Deck** | Pitch & Gamma | 11 | 0 | **8** | 3 | **0** | **8.2** | [08_calque_deck_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/08_calque_deck_qa.md) |
| 9 | **Workspace & Enterprise** | Notion Ent. & Miro Ent. | 15 | 3 | **14** | 1 | **0** | **8.5** | [09_workspace_enterprise_qa.md](file:///c:/Users/dextop/Downloads/claque/qa_reports/09_workspace_enterprise_qa.md) |
| | **SUITE TOTAL** | **18 Competitors** | **102** | **11** | **75** | **27** | **0** | **8.1** | |

> **Net Progress**: Out of 102 human QA scenarios, full **PASS** jumped from **11 → 75 (+64)** and hard **FAIL** dropped from **33 → 0 (-33)**, eliminating every P0 crash, security bypass, and missing Studio 7 subsystem while raising average competitive readiness to **8.1 / 10**.

---

## 2. Studio 7 Integration & Bugs Fixed in This Session

1. **[Studio 7 Merge — Atlas SRE Topology (`atlasEngine.ts`, `AtlasTopologyCanvas.tsx`, `AtlasNodeSidecar.tsx`, `signatureCanvasRenderer.ts`)]**:
   - Integrated all 8 updated `Atlas*.tsx` components and `catalogAppSpecs.ts` SRE updates, plus implemented missing SRE types, `atlas-service-topology` template, `computeTopologyLayout`, `traceServiceDependencies`, `simulateBlastRadius`, `inferNodeCloudProvider`, `isSlaMetricBreached`, and topology canvas sync (`atlasEngine.test.ts` updated & passing).
2. **[P0 Server Stability — `serverAtomicWrite.ts`]**:
   - Replaced bare `fs.rename` calls in `serverYjsRoomStore.ts`, `serverGovernanceStore.ts`, and `serverBlobStore.ts` with `safeAtomicWriteFile` (retry + direct write fallback on Windows `EPERM`/`EBUSY`), preventing silent file write crashes under load.
3. **[P0 React Stability — `workspaceStoreLogic.ts`]**:
   - Deduplicated `scenes` by `id` in `sanitizeWorkspacePayload` and removed duplicate `scene_cloud_arch` entry from local workspace store (`0` React duplicate-key errors).
4. **[P1 Dark Mode Accessibility — 32 Component Files (`105` lines)]**:
   - Updated buttons/badges using `bg-[var(--velum-accent)]` from hardcoded `text-white` to `text-[var(--velum-on-accent)]` (`#0a0a0b` / `#000000` / `#ffffff` per theme), restoring WCAG AA contrast across Schema peach `#f3c9b6` (`12.8:1` verified live), Huddle lime `#dceeb1`, Trace violet `#c5b0f4`, and Workspace Dark mode. Also added `dark:border-white/35` to `SketchDesignShell.tsx`'s stroke swatch.
5. **[P1 Workspace RBAC, Trash & Timestamps — `WorkspaceDashboard.tsx`, `WorkspaceTeamPlanView.tsx`]**:
   - Fixed `Trash` view returning empty despite `Trash 1` badge (root cause: `searchScenesDeep` filtered out `isTrashed` scenes even in Trash view).
   - Fixed `formatCompactTime` to parse ISO date strings (`5m ago`, `2h ago`) cleanly instead of showing `2026-12-16T...`.
   - Enforced `Viewer` RBAC restrictions across `+ New Board`, `Blank Canvas`, `Import File`, `Empty Trash`, `Switch to Calque Plus`, `Create Team`, `Add Webhook`, `Save AI Policy`, and board Duplicate/Archive/Trash/Restore/Delete controls.
6. **[P1 Atlas Topology UX — `AtlasTopologyCanvas.tsx`, `atlasEngine.ts`, `AtlasStudioApp.tsx`]**:
   - Fixed `Clear Spotlight` failing to dismiss auto-triggered `Failure Blast Radius` banners when an `outage` node is present.
   - Tightened `computeTopologyLayout` (`cardW: 220`, `colGap: 24`, `baseWidth: 820`) so 3-column nodes stay inside `924px <= 940px` left of the sidecar at `1280×800`, and protected `atlas-title` width (`121px`).
7. **[P2 Modal & Presenter Shortcuts — `BulkStickyModal.tsx`, `DeckStudioApp.tsx`]**:
   - Added `Escape` close listener to Huddle `BulkStickyModal` and bound `Ctrl+P` / `Cmd+P` to launch Presenter View in Deck Studio.

---

## 3. Priority Backlog of Remaining Defects (To Close Gap to 9.5+/10 vs Competitors)

1. **[P1 — Trace] Wireframe Live Preview `<iframe>`, Double-Click Input Text, & Export Fidelity**: Fix blank `<iframe>` preview on wireframe React codegen, inline text editing on Wireframe `Input` (instead of detached text node), Library (`L`) auto-close stacking at `(402,355)`, and Circle Mask / Elbow routing in Export preview.
2. **[P1 — Huddle] `#tag` Magic Sort, Wide Sticky Matrix, & Blind Mode Vote Leak**: Add explicit `"Sort by Tag"` grouping for `#frontend`/`#database`, fix widened-sticky 2×2 containment checks, hide `+1 Vote · 1` on sticky selection during Blind Mode, and add draggable tokens + clear overlap on Alignment Scale.
3. **[P1 — Schema] Crow's Foot FK Placement, Clickable Edges, & Prisma/Terraform Edge Cases**: Point Crow's Foot `>` glyph onto FK column (`orders.userId`), make canvas edges directly clickable/selectable, make Prisma `@relation` optional when FK is nullable (`account_id String?`), emit `Private Subnet` as `aws_subnet` in `main.tf`, fix `#pci` badge overlap, and add C4 drill-down breadcrumbs.
4. **[P1 — Flow] Standard Circular BPMN Event Nodes & `Auto-Fix` Linter**: Replace wide event stadium pills with `36×36px` circular BPMN Start/Intermediate/End rings, catch isolated `AND ↔ OR` cycles without `End`, make `Auto-Fix Issues` wire `ORPHAN_NODE` elements cleanly, and prevent long gateway branch label overlap.
5. **[P1 — Plan & Workspace] Timeline Right-Edge Stretch, Filtered Kanban Totals & Valid-Token 404**: Make Roadmap bar right-edge drag adjust duration only instead of translating start+end; recalculate column/WIP totals under active filters; clip `Shipped` column cleanly at `1280px`; return explicit 404 screen when a valid Open Session token points to `?scene=nonexistent_999`.
6. **[P2 — Frame & Deck Polish] Starter Seed Hygiene, Laser Stage Clip & Dark Mode Portals**: Standardize Frame artboards `01–06`, hide comment pin `(1)` in Play Mode, clip Deck Presenter laser dot to 16:9 stage bounds, and fix dark-on-dark Trace portal text in Dark Mode slides.
