# V2 Master Engineering Prompt — Studio 4: Calque Plan (`/app/plan`)
**Target Competitor Benchmark**: **Linear** & **Jira Product Discovery (JPD)**  
**Primary Files**:  
- `src/components/plan/PlanStudioApp.tsx`, `src/components/plan/PlanViews.tsx`  
- `src/components/plan/PlanInsightsView.tsx`, `src/components/plan/PlanItemInspector.tsx`, `src/components/plan/PlanOpsDrawers.tsx`, `src/components/plan/PlanPrioritizeView.tsx`  
- `src/components/modals/IssueSyncModal.tsx`, `src/utils/planEngine.ts`, `src/utils/crossAppBridgeEngine.ts`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Upgrade **Calque Plan (`/app/plan`)** into a **9.8/10 Linear + Jira Product Discovery** product planning and sprint execution suite. Execute strictly across **Phase A → Phase D** without regressing existing unit tests (`planEngine.test.ts`).
>
> ---
>
> ## PHASE A: Verified Bugfixes & Micro-UI Polish
>
> ### A1. Critical Bugs & Layout Defects to Fix
> 1. **Fix Timeline Right-Edge Resize Handle Moving Entire Bar (`PlanViews.tsx:589-592`)**:
>    - **Root Bug**: `onPointerDown={(e) => handleBarPointerDown(e, item, 'resize')}` does **not** call `e.stopPropagation()`, causing the parent bar's `move` handler to fire and translate `startWeek + duration` together!
>    - **Exact Fix**: Add `e.stopPropagation()` on both left (`trim start`) and right (`resize duration`) handles, lock `durationWeeks >= 1`, show a live floating duration pill (`W2 → W6 · 4w`) while dragging, and persist updated bounds cleanly.
> 2. **Make Column Counts, WIP Warnings & Metrics Strip Filter-Reactive (`PlanStudioApp.tsx`, `PlanViews.tsx`, `planEngine.ts`)**:
>    - **Root Bug**: Filtering by `Priority = P0` + `Assignee` dims non-matching Kanban cards visually, yet column totals, amber `WIP CAP EXCEEDED` badges, and `plan-metrics-strip` continue showing unfiltered numbers.
>    - **Exact Fix**: Recompute column counts (`"2 / 4"` when filtered, vs `"4"` unfiltered), filter-aware story point totals, and metrics strips dynamically whenever search/squad/priority/owner filters are active.
> 3. **Fix `1280×800` Kanban `"Shipped"` Clipping & `"G..."` Title Truncation (`PlanViews.tsx`)**:
>    - Replace fixed wide column min-widths so all 5 Kanban columns (`Backlog`, `Spec`, `In Progress`, `Review`, `Shipped`) render cleanly side-by-side inside `1280px` desktop viewports with zero clipped `"Shipped"` column.
>    - Stack card layout cleanly (**ID + Priority badge row → full 2-line wrapping Title (`line-clamp-2`) → Owner + Points footer**) so `"PLN-108"` never collapses into **`G...`**.
> 4. **Eliminate Stale Prose on `Plan → Deck` Cross-Studio Promotion (`crossAppBridgeEngine.ts`, `deckEngine.ts`)**:
>    - Compute all narrative summary bullets dynamically from live Plan items + point totals (removing hardcoded `"9 items / 77 pts"` prose mismatch against Slide 03's live portal).
>
> ### A2. Small-UI Details & Micro-Interactions ("Linear Speed Craft")
> - **Drag Reorder Within Kanban Columns**: Allow dragging cards vertically inside a column to set priority rank order with a sharp `2px` accent drop-line indicator.
> - **Actionable Undo Toast**: Changing status, archiving, deleting, or auto-resolving dependency conflicts displays a crisp bottom toast with 1-click **`Undo`**.
> - **Rich Filter Empty State**: When `P0` + `Owner` yields `0` cards, display an explicit `"No tasks match active filters"` card with 1-click **`Reset Filters ×`**.
> - **Tooltips & Shortcut Hints**: Every toolbar button (`Critical Path`, `Triage`, `Ops Hub`, `By Epic`) displays shortcut hints and consistent Dark Mode contrast.
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (Linear + JPD)
> 1. **Spreadsheet-Fast Inline Editing in `Table` View (`PlanViews.tsx`)**: Double-click or press `Enter` on any Table cell to edit Title, Status, Priority, Points, Owner, or Target Week inline, using `Tab` / `Shift+Tab` to glide across cells cleanly without opening modals.
> 2. **Linear-Speed Keyboard Triage & Batch Multi-Select (`PlanStudioApp.tsx`)**:
>    - Add `J` / `K` focus cursor across tasks, `X` toggle multi-select checkbox, `P` Priority quick-picker (`P0..P3`), `S` Status switcher, `C` Create New Task, and floating Bulk Bar (`Set Priority`, `Move Status`, `Assign Owner`, `Delete`) when >=2 items selected.
> 3. **Dependency Cascade Auto-Shift (`PlanViews.tsx`, `planEngine.ts`)**:
>    - Pushing a blocking upstream task (`Task A Blocks Task B`) into conflict triggers both the crimson conflict indicator AND a 1-click **`Cascade Shift Downstream (+Xw)`** button inside `plan-conflict-banner`.
> 4. **Saved Filter Views (`"My P0s"`, `"Blocked"`, `"This Cycle"`)**: Allow saving active search + squad/priority/owner/epic filter combos as named 1-click pill tabs above the board.
> 5. **Sub-Tasks / Nested Milestones + Due-Date Calendar Picker (`PlanItemInspector.tsx`)**: Support checklist/child sub-tasks with live `3/5` progress pills on cards and nested expandable rows in Table view.
> 6. **JPD Custom Scoring Matrix & Sprint Burndown Chart (`PlanPrioritizeView.tsx`, `PlanInsightsView.tsx`)**: Weighted slider formula (`Reach × Impact × Confidence ÷ Effort`), stakeholder upvote counter, and SVG Sprint Burndown curve (`Ideal vs. Actual remaining pts`) alongside existing `Cap (57p)` team capacity gauge.
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Live Delivery Blocker → Atlas Incident Risk Propagation (`crossAppBridgeEngine.ts`)**:
>   - Promoting/linking a Plan board to **Calque Atlas (`Topology 8`)** and **Calque Deck** flags any delayed/blocked P0 milestone directly on its linked Service Card (`⚠️ Schedule Risk: PLN-104 blocked`) and updates Deck Slide portals live with zero stale text copies!
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests (`planEngine.test.ts`)**: right-edge resize preserving `startWeek`, filter-scoped column/WIP calculation, dependency cascade shifting, sub-task completion %, and Linear CSV ISO import (`LIN-401`).
> - **Playwright E2E Checklist (`http://localhost:3000/app/plan`)**:
>   1. In `Roadmap 1`, drag a bar's right resize handle `+120px` → confirm `durationWeeks` increases while `startWeek` remains unchanged.
>   2. In `Kanban 2` at `1280×800`, verify all 5 columns including `"Shipped"` are visible on-screen with full multi-word card titles (`0` `"G..."`).
>   3. Apply `Priority = P0` + `Owner` → verify Kanban column counts + `plan-metrics-strip` update dynamically.
>   4. Test `J`/`K`/`X` keyboard selection + inline `Table` editing + `Cascade Shift Downstream` on conflict.
>   5. Promote to Deck → verify slide prose matches live portal counts identically (`0` console errors across Light/Dark `1280×800`).
