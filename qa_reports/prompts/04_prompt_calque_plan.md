# Master Engineering Prompt — Studio 4: Calque Plan (`/app/plan`)
**Target Competitor Benchmark**: **Linear** & **Jira Product Discovery (JPD)**  
**Primary Files**:  
- `src/components/plan/PlanStudioApp.tsx`, `src/components/plan/PlanViews.tsx`  
- `src/components/plan/PlanInsightsView.tsx`, `src/components/plan/PlanItemInspector.tsx`, `src/components/plan/PlanOpsDrawers.tsx`, `src/components/plan/PlanPrioritizeView.tsx`  
- `src/components/modals/IssueSyncModal.tsx`, `src/utils/planEngine.ts`, `src/utils/crossAppBridgeEngine.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Upgrade **Calque Plan (`/app/plan`)** to true **Linear + Jira Product Discovery** ergonomics by fixing Roadmap Timeline edge resizing, filter-reactive column/WIP metrics, `1280×800` Kanban overflow, compact card title readability, and adding fast keyboard triage & dependency cascade scheduling.
>
> ### 1. Exact Bugs & Broken Clickflows to Fix (Zero Tolerance)
> 1. **Fix Timeline Right-Edge Resize Translating Whole Bar (`PlanViews.tsx:589-592`)**:
>    - **Root Cause**: Clicking/dragging the right resize handle (`onPointerDown={(e) => handleBarPointerDown(e, item, 'resize')}`) does **not** call `e.stopPropagation()`, so the parent bar's `onPointerDown(..., 'move')` fires too and overrides the drag mode!
>    - **Required Fix**: Add `e.stopPropagation()` cleanly on the resize handle (`and left resize handle` if adding start-date trim!), lock minimum duration `>= 1` week, display a floating live duration tooltip (`W2 → W6 · 4w`) while dragging, and update `item.durationWeeks` deterministically on pointerup.
> 2. **Recalculate Column Counts, WIP Warnings & Metrics Strip Under Active Filters (`PlanStudioApp.tsx`, `PlanViews.tsx`, `planEngine.ts`)**:
>    - **Bug**: Filtering by `Priority = P0` + `Assignee` dims non-matching cards properly, **but** Kanban column counts, amber `WIP CAP EXCEEDED` badges, and `plan-metrics-strip` continue displaying unfiltered board totals.
>    - **Required Fix**: Compute displayed `filteredCount` alongside `totalCount` cleanly (`e.g. "2 / 4"` when filtered, or filter-scoped totals with subtle `"filtered"` indicator) and update `plan-metrics-strip` story point sums dynamically when filters are active!
> 3. **Fix `1280×800` Kanban `"Shipped"` Clipping & Compact Card Title `"G..."` Truncation (`PlanViews.tsx`)**:
>    - On `1280×800` desktop screens, the 5 Kanban columns overflow right, clipping `"Shipped"`. Make Kanban columns use fluid responsive grid/flex sizing (`min-w-[218px] flex-1`) or clean slim gutters so all 5 columns fit inside `1280px` cleanly with zero clipped rightmost column!
>    - Give Card titles priority (`line-clamp-2` above metadata row instead of inline single-line beside `PLN-108` + `P0` + `5p` badges) so titles like `"Global Billing Gateway"` never collapse to **`G...`**.
> 4. **Fix Static Copy Drift on `Plan → Deck` Cross-Studio Promotion (`crossAppBridgeEngine.ts`, `deckEngine.ts`)**:
>    - Slide 03's live portal accurately shows live item totals (`118 pts`), while adjacent static narrative bullets retain hardcoded seeded numbers (`"9 items / 77 pts"`). Compute all summary text bullets dynamically from the source Plan board items + points at promotion time.
>
> ### 2. Missing Features & Subfeatures vs. Linear & Jira Product Discovery (Implement All)
> 1. **Dependency Cascade Auto-Reschedule (`PlanViews.tsx`, `planEngine.ts`)**:
>    - When `Task A` `Blocks` `Task B`, dragging `Task A` past `Task B`'s start week should both show the red scheduling conflict indicator AND offer a 1-click **"Cascade Shift Downstream (+Xw)"** button in the conflict banner (`plan-conflict-banner`) to push blocked dependents automatically.
> 2. **Linear-Speed Keyboard Navigation & Quick Actions (`PlanStudioApp.tsx`)**:
>    - Add `J` / `K` focus navigation across cards/rows, `Enter` opens Detail Drawer, `P` opens Priority quick-picker (`P0..P3`), `S` switches status column, `Space` multi-selects cards for bulk status/sprint move, and `C` opens `+ New Item` modal cleanly.
> 3. **Sub-Tasks / Nested Milestones Inside Cards & Table (`planEngine.ts`, `PlanItemInspector.tsx`, `PlanViews.tsx`)**:
>    - Support parent-child linked sub-tasks (`progress: 3/5 done` badge on Kanban card, indented collapsible rows in `Table` view).
> 4. **Custom JPD Impact / Effort Formula & Stakeholder Votes (`PlanPrioritizeView.tsx`)**:
>    - Allow adjusting formula weights (`Customer Impact`, `Confidence`, `Strategic Fit`, `Engineering Effort`) with live 2×2 Impact/Effort bubble scatter + upvote counter per idea item.
> 5. **Sprint / Cycle Burndown & Multi-Assignee Velocity Chart (`PlanInsightsView.tsx`)**:
>    - Render SVG Sprint Burndown curve (`Ideal vs. Actual remaining pts`) alongside existing `Cap (57p)` team capacity gauge.
>
> ### 3. UI/UX & Dark Mode Standards
> - Ensure active view tabs (`Roadmap 1`, `Kanban 2`, etc.), filter pills, and conflict banners maintain `>= 4.5:1` contrast in both Light and Dark themes with `0` horizontal header wrapping at `1280×800`.
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`planEngine.test.ts`): duration resize invariant (`origDuration -> origDuration + delta`), filter-scoped story point rollup, dependency cascade shifting, and Linear CSV header-mapped import (`LIN-401`, ISO dates).
> - Live Playwright Verification:
>   1. Switch to `Roadmap 1` → grab right resize handle on a bar (`data-testid="plan-bar-resize-..."`) → drag `+120px` right → verify `startWeek` stays locked and `durationWeeks` increases!
>   2. In `Kanban 2` at `1280×800` → confirm all 5 columns including `"Shipped"` are visible on-screen without clipping and card titles show full words (zero `"G..."` collapse).
>   3. Filter by `P0` + `Owner` → confirm metrics strip totals update dynamically.
>   4. Promote to Deck → confirm prose counts match Slide 03 portal live counts (`0` `"9 items / 77 pts"` mismatch).
