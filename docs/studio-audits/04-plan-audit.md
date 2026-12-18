# Calque Plan (`plan`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/plan/PlanStudioApp.tsx`, `src/components/plan/PlanViews.tsx` (`PlanRoadmapView`, `PlanKanbanView`, `PlanDependencyGridView`, `PlanTableView`), `src/components/plan/PlanItemInspector.tsx`, `src/components/plan/PlanPrioritizeView.tsx`, `src/components/plan/PlanInsightsView.tsx`, `src/components/plan/PlanOpsDrawers.tsx` (`PlanTriageDrawer`, `PlanOpsHubModal`), `src/utils/planEngine.ts`, `server.ts` (`/api/v1/plan/:sceneId/triage`, `/api/integrations/issues/*`).

---

## A. Data Model, Multi-Board Architecture & Persistence (`planEngine.ts`, `PlanStudioApp.tsx`)

1. **Per-board JSON island — zero normalized workspace-wide Issue/Project database:** All `items`, `squads`, `sprints`, `releases`, and `customFieldDefs` live serialized inside a single `SceneDocument.studioData.plan`. You cannot view "My Tasks Across All Initiatives", move an epic between Q3 & Q4 boards without losing history, or link cross-board blockers cleanly.
2. **Client-only `PlanState` without real-time Yjs / WebSocket multi-user CRDT sync:** Unlike `WhiteboardEditor` (`Trace`/`Huddle`/`Schema`), two teammates editing the same Plan board concurrently overwrite each other's entire `planState` JSON (`LWW`), dropping concurrent drag moves, subtask checks, or status updates!
3. **No global workspace undo/redo history stack on Plan edits:** Only selected toast actions expose temporary single-step undo (`undoActionRef`), so editing priorities, resizing bars, or batch-updating statuses has no `⌘Z`/`⌘⇧Z` multi-step history stack.
4. **Hardcoded sprint schedule window (`totalWeeks`, fixed 2-week integer offsets `startWeek`/`durationWeeks`):** Cannot model arbitrary sprint cadences (1-week, 3-week, Shape Up 6-week cycles + 2-week cooldown), holidays, or day-level due dates (`targetDateIso` isn't rendered on Gantt bars).
5. **No multi-select keyboard action bar across Roadmap/Kanban/Table:** `multiSelectedIds` exists in `PlanStudioApp.tsx` state, yet lacks shift-range selection across Table rows, batch drag on Roadmap, or bulk assign/re-sprint/archive toolbar polish across all views.
6. **Squad capacity & Team Members decoupled from Workspace Member Directory:** `DEFAULT_TEAM_OWNERS` (`Maya R.`, `Leo K.`, etc.) in `PlanItemInspector.tsx` and `squads` capacities are hardcoded placeholders rather than reading actual invited workspace members + real PTO/availability.
7. **No item Activity Log / Audit Trail / Field Change History:** Cannot see who changed `status`, slipped `startWeek` by 2 weeks, or closed a subtask and when.
8. **No threaded comments or `@mentions` inside `PlanItemInspector`:** Work items have description text, subtasks, and customer requests, yet teammates cannot discuss implementation edge cases inline on a ticket!
9. **Parent Epic → Child Task hierarchy is shallow:** `parentEpicId` links items weakly, without expandable/collapsible Epic Tree rows in Roadmap & Table views or automatic epic date/points rollup from children (`startWeek = min(child)`, `points = sum(child)`).
10. **No recurring task scheduler engine:** `PlanRecurrence` (`weekly`, `biweekly`, `monthly`) is a passive metadata dropdown in `PlanItemInspector.tsx`; shipping a recurring item never automatically spawns the next cycle's ticket.

## B. Roadmap / Gantt View (`PlanRoadmapView` in `PlanViews.tsx`)

11. **Timeline zoom fixed at `WEEK_COL_PX = 88`:** Founders planning a 6-month / 12-month horizon or daily launch sprint cannot zoom between `Day / Week / Sprint / Month / Quarter` scales cleanly.
12. **SVG dependency Bezier arcs (`PlanRoadmapView`) sit blindly over bars without smart obstacle avoidance or hover-inspect:** Dense roadmaps turn into unreadable spaghetti where clicking a dependency edge to see blocker reason or sever it directly on the SVG canvas is impossible.
13. **Cannot reorder items vertically inside a Squad lane or nest tasks under Epics on Roadmap:** Items sort strictly by `startWeek`, jumping visually mid-drag when nudged earlier/later and breaking spatial muscle memory.
14. **Cascade Shift (`cascadeShiftDownstream`) lacks interactive dry-run preview before committing:** Users dragging an upstream blocker should see ghost outlines of all 6 downstream bars that will slip automatically when holding `Shift` during drag.
15. **Bar labels truncate badly on 1-week items (`80px` width):** Short-duration P0 tasks show clipped keys/titles with zero floating hover popover showing owner, points, subtasks %, ARR, and blockers.
16. **Cannot group Roadmap swimlanes by `Epic`, `Release`, `Priority`, or `Owner`:** `kanbanSwimlane` grouping exists in Kanban only; Roadmap is locked exclusively to `Squad` lanes.
17. **Quick Add (`onQuickAdd`) spawns generic template items without inline title input directly on the clicked week cell:** Forces jumping over to the right-hand inspector to rename `"New Planned Task"`.
18. **Today vertical line (`todayOffsetWeeks`) falls back to fake constant `2.25` when `quarterStartIso` invalid, and lacks "Scroll to Today" hotkey/button.**
19. **Milestones (`kind === 'milestone'`) render as fixed wide pills (`Math.max(220, ...)`) instead of crisp diamond markers (`◆`) with vertical release lines spanning down across all squads!**
20. **No "Baseline vs Current Plan" shadow bars on Gantt ("Planned Q3 v1 vs Current Slippage"):** Founders cannot visually inspect schedule slip over time.

## C. Kanban Board View (`PlanKanbanView` in `PlanViews.tsx`)

21. **Drag-and-drop uses basic HTML5 drag events without smooth card insertion gap animation or multi-card drag:** Moving cards between columns feels jerky and lacks keyboard card movement (`Alt+Arrow` / `⇧J/K`).
22. **Manual sort order inside columns is not persisted (`rank` / `sortOrder` field absent):** Users cannot manually stack-rank top-to-bottom priority inside `Backlog` or `In Progress` columns—reloads re-sort deterministically.
23. **Kanban Swimlane (`kanbanSwimlane`) lacks horizontal collapse/expand and per-swimlane WIP caps:** Expanding 6 epics makes the board tall with no "Collapse Shipped / Empty Lanes" option.
24. **Column WIP Limit (`wipLimits`) only turns header amber/red passively:** No optional strict WIP guard confirmation, cycle-time-in-column aging badge (`Stuck in Review 9d`), or block-policy warnings.
25. **Card density & field visibility customization missing on Kanban:** Cannot customize which pills render on cards (show/hide `ARR`, `Subtasks`, `PR badge`, `Tags`, `Due Week`, `Points`) via a compact Display popover (like Linear).

## D. Dependency Matrix & Critical Path (`PlanDependencyGridView` in `PlanViews.tsx`)

26. **Dependency Grid is an N×N matrix table rather than an interactive 2D Directed Acyclic Graph (DAG) node canvas:** Teams with 30+ items struggle to read N×N grids compared to a zoomable visual dependency network diagram highlighting the Critical Path spine cleanly!
27. **Auto-Resolve Conflicts (`autoResolveConflicts`) shifts dates blindly ignoring Squad WIP / sprint capacity ceilings:** Resolving dependency conflicts frequently pushes downstream tasks into already overloaded sprints (`overloaded === true`), trading one crisis for another without capacity-aware leveling.
28. **Dependency types support Finish-to-Start only:** Missing `Start-to-Start`, `Finish-to-Finish`, and `Lead/Lag (+/- weeks)` modeling common in complex launch dependencies.
29. **Cross-squad handoff bottlenecks show counts cleanly, yet lack an interactive "Critical Path What-If Simulator" ("What if Payments API slips 2 weeks?").**

## E. Table View (`PlanTableView` in `PlanViews.tsx`)

30. **No full inline cell editing inside Table cells:** Users can change a few dropdowns, yet cannot double-click/Enter to edit `Title`, `Points`, `Start Week`, `Tags`, or `Custom Fields` directly in-place like Notion/Linear/Airtable!
31. **No multi-column sorting, column show/hide picker, column reorder, or horizontal freeze on `Key + Title`.**
32. **Custom Fields (`customFieldDefs`) cannot be created as new columns directly from Table header `+ Add Column`, nor edited nicely inside Table rows.**
33. **Missing Row Grouping (`Group by Status / Squad / Release / Priority / Parent Epic`) with summary footer aggregations (`SUM(points)`, `SUM(ARR)`, `AVG(RICE)`).**
34. **No keyboard-first `J/K` row cursor + single-key Linear triage actions (`S` status, `P` priority, `A` assign, `E` estimate) across Table and Kanban.**

## F. Prioritize (RICE / WSJF) View (`PlanPrioritizeView.tsx`)

35. **2×2 Effort/Value Bubble Chart lacks interactive drag-to-reposition:** Dragging an initiative from `Big Bets` into `Quick Wins` on the scatter chart doesn't auto-recalculate `effort` / `impact` sliders to keep chart and table synced!
36. **Customer ARR weighting isn't factored into scoring formulas natively (`RICE+ARR` custom formula toggle missing):** High-ARR requests sit buried unless users manually inflate Reach numbers.
37. **Missing interactive "Compare 2 Candidates Side-by-Side" or Pairwise Ranking mode when RICE confidence is low (`50%`).**
38. **No "Auto-Promote Top N Scored Backlog Items into Next Available Sprint Capacity" button directly inside Prioritize View.**
39. **Fixed RICE/WSJF scale constants (`0.25..3`, `1..10`) cannot be customized to a team's own Impact/Cost-of-Delay scoring rubric.**

## G. Insights, Sprints, Velocity & Health (`PlanInsightsView.tsx`, `PlanOpsDrawers.tsx`)

40. **Burndown chart (`computePlanMetrics` / `computeSprintInsights`) fabricates/interpolates daily burndown points rather than tracking real daily historical item transitions:** Without server/timestamped state transition logs, burndowns are synthetic math curves rather than real execution telemetry!
41. **No Cumulative Flow Diagram (CFD) or Cycle Time / Lead Time percentile histograms (`p50 / p85 / p95` days from `in_progress` to `shipped`).**
42. **Active Sprint Rollover (`rolloverActiveSprint`) lacks pre-flight modal picking which incomplete items carry over vs split vs return to backlog.**
43. **No Capacity Allocation breakdown ("55% Feature Delivery vs 30% Tech Debt/Bugs vs 15% Customer Escalations") across sprints.**
44. **Health Updates (`PlanHealthUpdate` in `PlanOpsHubModal`) live in a drawer rather than a rich chronological Project Feed with trend sparklines & 1-click Slack/Email/Deck executive digest publish.**
45. **Releases (`PlanRelease`) lack visual Release Progress ring, PR merge readiness checklist (`4/5 PRs merged`), and semantic version changelog diff auto-populated from linked commits/items.**

## H. Triage Intake, Automation Rules & Item Inspector (`PlanOpsDrawers.tsx`, `PlanItemInspector.tsx`)

46. **Triage Intake webhook snippet shows curl examples, yet `/api/v1/plan/:sceneId/triage` lacks live Inbound Email alias, Slack `/bug` slash integration, or Intercom/Zendesk feedback sync.**
47. **Automation Rules (`PlanAutomationRule`) are tiny static enum pairs (`priority_p0 → set_sla_4h`, `all_subtasks_done → move_to_review`):** Cannot author custom `If [Trigger + Condition] → Then [Notify Slack / Assign Owner / Move Status / Tag]` rule chains or trigger rules on GitHub PR merged!
48. **Automation rules do not log an Execution History ("Rule X fired on ENG-19 at 14:02") for debugging unexpected status jumps.**
49. **SLA countdown (`evaluateItemSla`) uses wall-clock static hours without Business Hours / Weekday-only SLA calendars or Pause-SLA when waiting on customer.**
50. **Customer Requests (`PlanCustomerRequest` ARR list) inside `PlanItemInspector` are manual per-item strings, not a shared Workspace Account/CRM directory (so renaming `Acme Corp` or updating their `$120k ARR` doesn't update across 6 requested features!).**
51. **Git Branch helper (`buildGitBranchName`) generates a copy string only—cannot 1-click "Create GitHub Branch / Draft PR via OAuth" (`github` connector) directly from the Inspector.**
52. **Tags (`item.tags`) lack workspace tag taxonomy colors/autocomplete, causing typos (`auth` vs `authentication`) to fragment filtering.**
53. **Subtasks (`PlanSubtask`) cannot be converted into full standalone linked issues ("Promote Subtask to Ticket") or reorder via drag-and-drop.**
54. **Linked Workspace Board (`linkedBoardId`) permits only ONE linked board per work item:** Real epics frequently link a `Schema` diagram + a `Frame` prototype + an `Atlas` PRD + a `Flow` SOP simultaneously!

## I. Real Integrations, Sync, Command Palette & Export (`server.ts`, `PlanStudioApp.tsx`)

55. **GitHub / Linear / Jira Connector Sync (`/api/integrations/issues/push` & `pull`) is mostly decoupled from `PlanStudioApp` workflows:** Plan items have `linkedTrackerUrl` and `prUrl`, yet Plan lacks automated two-way PR status sync (Draft PR → `in_progress`, PR Review Requested → `review`, PR Merged → `shipped`), PR CI pass badges, or bulk Linear/Jira import into Plan!
56. **CSV Import (`parsePlanCsvToItems`) lacks an interactive Column Mapping Wizard:** Importing Jira/Linear/Asana CSV exports fails silently or scrambles columns if headers don't match Calque's exact expected names.
57. **Stakeholder-safe export checkbox (`stakeholderSafeExport`) redacts limited fields without a live preview table or Role-Based Public Read-Only Roadmap Link ("Share Live Public Changelog / Customer Portal")!**
58. **No iCal / `.ics` / Google Calendar two-way feed for Sprint boundaries and Launch Milestones.**
59. **`UnifiedCommandPalette` (`⌘K`) inside Plan lacks Linear-style action commands (`Assign to me`, `Set status In Progress`, `Move to Sprint 3`, `Filter P0 conflicts`).**
60. **Saved Views (`PlanSavedView`) do not persist view type (`kanban` vs `roadmap`), sort order, or display density settings—only basic status/squad/priority filters.**

## J. AI Planning, Cross-Studio Continuity & Responsive UI

61. **AI Initiative Planner (`generateInitiativePlanItems` / Studio Assist) ignores capacity & existing committed sprint load:** AI schedules generated epics right on top of overloaded squads in Week 2 without checking `computeSquadSprintLoad`.
62. **AI Triage Suggestions (`PlanTriageDrawer`) analyze title/description in isolation without reading workspace `Atlas` docs or `Schema` architecture owners to suggest the true owning squad.**
63. **No AI "Sprint Risk & Slippage Predictor" scanning PR activity, unstarted dependencies, and blocker chains to flag silently slipping milestones.**
64. **Missing "Scope Creep / What Changed Since Sprint Start" AI summary inside `PlanInsightsView`.**
65. **Linked Suite Switcher (`LinkedSuiteSwitcher`) connects generated 4-studio packs (`Schema/Flow/Plan/Deck`), yet manually created Plan boards have no effortless 1-click "Link Existing Schema / Frame / Atlas Boards" binder.**
66. **`Plan -> Deck` monthly founder update export:** `board-to-deck` builds static summaries instead of live bidirectional Roadmap/Insights KPI widgets bound to the Deck slide.
67. **No "My Inbox / Focus Today" mode filtering out roadmap noise for an individual founder/engineer wanting just their next 5 unblocked tickets.**
68. **Header & Filter bar crowding (`1024px–1280px`):** `PlanStudioApp` packs Title + Switcher + 6 Views + Triage + Ops + AI + Add + More + Filters across top bars, forcing secondary ops behind nested dropdown menus (`moreOpsOpen`).
69. **`PlanViews` horizontal Gantt scroll lacks sticky synchronized Sprint Headers + sticky horizontal scrollbar at bottom of viewport (scrollbars disappear when lanes are tall).**
70. **Empty States across `Deps`, `Prioritize`, and `Insights` views show basic text without interactive guided onboarding or 1-click "Seed from Triage / Schema / Atlas" CTAs.**
71. **No keyboard-accessible drag alternative on Roadmap bars (`←/→` nudge week, `⇧←/⇧→` stretch duration when a bar is focused).**
72. **Dependencies UI in Inspector uses two separate raw `<select>` dropdowns (`Add Blocker`, `Blocks Downstream`) that become tedious when a board has 80+ items — needs searchable typeahead picker by `KEY` or title.**
73. **Milestones cannot gate Checklist Approval Sign-offs ("Eng Lead + Design + Legal Go/No-Go") directly on the launch bar.**
74. **Subtask progress bar (`computeSubtaskProgress`) never prompts or links cleanly to item `actualPoints` vs `points` estimation accuracy tracking.**
75. **No "Workload by Owner" rebalance drag in `PlanInsightsView`:** Overloaded owners (`Sam T. · 24 pts`) show warning metrics without allowing drag-reassignment onto an underloaded teammate right inside Insights.
76. **No Copy Markdown / Rich Clipboard Link when copying an item (`[ENG-14] Idempotent Ledger (<calque-link>)`).**
77. **Custom Fields (`PlanCustomFieldDef`) aren't filterable in the top Filter Bar or `Saved Views`.**
78. **Archived / Cancelled (`wont_do`, `duplicate`) terminal status distinct from `shipped` is missing in `PLAN_STATUS_ORDER`, forcing declined backlog items to be deleted or stuck in `triage`.**
79. **MCP summary (`mcpSuiteEngine.ts` `plan` branch) truncates to first 20 items without dependency/conflict/capacity summaries, blinding AI agents inspecting large roadmaps.**
80. **Demo Stress Test (`injectPlanDemoStressTest`) & default starter state use generic seed names that clutter brand-new workspaces unless explicitly dismissed or replaced with a clean Blank + Guided AI Kickoff flow.**
