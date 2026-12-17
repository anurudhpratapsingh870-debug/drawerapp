# V2 Master Engineering Prompt — Studio 6: Calque Flow (`/app/flow`)
**Target Competitor Benchmark**: **Lucidchart** & **Camunda Modeler**  
**Primary Files**:  
- `src/components/flow/FlowStudioApp.tsx`, `src/components/flow/FlowSwimlaneCanvas.tsx`  
- `src/components/flow/FlowRightPanel.tsx`, `src/components/flow/FlowDmnView.tsx`, `src/components/flow/FlowGovernanceDrawer.tsx`, `src/components/flow/FlowRaciComplianceView.tsx`, `src/components/flow/FlowSopView.tsx`  
- `src/utils/flowEngine.ts`, `src/utils/flowRouting.ts`, `src/utils/connectorRoutingEngine.ts`, `src/utils/signatureCanvasRenderer.ts`, `src/utils/crossAppBridgeEngine.ts`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Upgrade **Calque Flow (`/app/flow`)** into a **9.8/10 Lucidchart + Camunda Modeler** BPMN 2.0 process modeling, validation, and simulation tool. Execute strictly across **Phase A → Phase D** without regressing existing unit tests (`flowEngine.test.ts`).
>
> ---
>
> ## PHASE A: Verified Bugfixes & Micro-UI Polish
>
> ### A1. Critical Bugs & Standards Failures to Fix
> 1. **Replace Wide Event Stadium Pills With Standard Circular BPMN 2.0 Event Nodes (`FlowSwimlaneCanvas.tsx`, `signatureCanvasRenderer.ts`)**:
>    - **Root Bug**: Start, Intermediate Timer, Boundary SLA, and End Error events currently render as wide rectangular/stadium pills instead of standardized compact `36×36px` / `40×40px` BPMN circles.
>    - **Exact Fix**: Render true BPMN 2.0 circular event symbols:
>      - **Start Event**: thin `1.5px` ring (`40×40px`) + crisp inner icon + detached caption badge underneath (`"Submit Order"`).
>      - **Intermediate / Timer Event**: double concentric rings (`2px` outer/inner) + Timer/Message SVG glyph (`dashed` outer double-ring for Non-Interrupting variants).
>      - **End / Error Event**: thick `3px` stroke circle + solid filled Stop/Bolt/Error icon.
>      - Anchor all 4 magnetic ports cleanly onto the circular circumference (`flowRouting.ts`).
> 2. **Fix `Auto-Fix Issues` Doing Nothing on `ORPHAN_NODE` Errors (`FlowRightPanel.tsx`, `flowEngine.ts:923`)**:
>    - **Root Bug**: In `Lint (2)` view with `15 ORPHAN_NODE` errors (`0/100`), clicking **`Auto-Fix Issues`** returns the identical **`0/100 · 15 Errors`** (`lintBefore === lintAfter`).
>    - **Exact Fix**: Implement real topological auto-repair inside `Auto-Fix Issues`:
>      - Wire unreachable Start/orphan nodes cleanly into the active swimlane flow (`upstream -> orphan -> downstream/End`) via obstacle-avoiding orthogonal elbows.
>      - Auto-normalize Gateway outgoing probability percentages (`sum = 100%`) and ensure every terminal node terminates cleanly in an `End Event` (spawning a shared `End Event` in the final lane if missing).
>      - Re-run validation synchronously and update Lint score visibly (`0/100 → 90+/100`) with a 1-click **`Undo Auto-Fix`** toast!
> 3. **Detect Unterminated Cycles (`AND ↔ OR` With Zero Exit) in Process Validator (`flowEngine.ts`)**:
>    - Add full reachability analysis (`BFS/DFS` forward from every `Start` event AND backward from every `End` event) to detect **`INFINITE_CYCLE_NO_END`** / deadlock loops (`AND ↔ OR` cycles lacking any path to an `End` event) cleanly.
> 4. **Prevent Gateway Branch Label Collisions & Truncation (`FlowSwimlaneCanvas.tsx`, `flowRouting.ts`)**:
>    - Render edge branch pills (`"Approved"`, `"Rejected"`, `"Risk >= 30 && Tier == Enterprise"`) with opaque pill halos centered on the first unobstructed segment `>= 26px` away from diamond corners, expanding full text cleanly on hover without clipping.
>
> ### A2. Small-UI Details & Micro-Interactions ("Camunda + Lucid Ergonomics")
> - **Camunda Floating Context Wrench on Select**: Clicking any Activity, Gateway, or Event pops a compact adjacent **Quick Replace Wrench (`🔧`)** + `+ Append Next Task / Gateway / End` handles (zero menu hunting!).
> - **Swimlane Drag Alignment Guides**: Moving tasks across Pools/Lanes snaps smoothly to horizontal lane centerlines with subtle `--velum-snap-guide` crosshairs and crisp green lane-drop borders.
> - **Full Undo/Redo Wiring (`Cmd+Z` / `Cmd+Shift+Z`)**: Connect Pool/Lane creation, inline renames, lane `↑/↓` reorder, lane deletion, subtype switches, and connector routes cleanly into the Undo stack.
> - **Clean Default Fixtures**: Ensure default Order-to-Cash starter boards never ship with stray orphaned test elements (`Step A`, `Obstacle`, `Step B`).
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (Lucidchart + Camunda)
> 1. **Snapping Boundary Events Docked Directly onto Task Borders (`flowEngine.ts`, `FlowSwimlaneCanvas.tsx`)**:
>    - Dragging an `Intermediate Timer` or `Error Boundary` onto any corner edge of a Task docks (`attachedToNodeId`), draws cleanly overlapping the Task's corner edge, moves in lockstep with the host Task/Lane, and exports valid `attachedToRef` in `.bpmn` XML!
> 2. **1-Click Topological Auto-Arrange Layout (`flowRouting.ts`)**:
>    - Button **`Auto-Arrange Flow`** performs layered left-to-right Sugiyama sorting per swimlane with non-crossing orthogonal elbow corridors.
> 3. **Cross-Pool `Message Flow` vs Intra-Pool `Sequence Flow`**:
>    - Connectors crossing between two distinct Pools automatically style as dashed BPMN **Message Flow** lines (hollow circle start + open arrowhead) and serialize as `<bpmn:messageFlow>` in `.bpmn` export.
> 4. **Interactive DMN 1.3 Decision Table Simulator (`FlowDmnView.tsx`)**:
>    - Edit FEEL input rules (`amount > 50000`, `country == "US"`), choose Hit Policy (`UNIQUE / FIRST / COLLECT`), type test inputs in a `"Simulate Decision"` row, and highlight the matching fired rule row live!
> 5. **Sub-Process Expand/Collapse Containers & Visual Execution Replay**:
>    - Support Collapsed vs Expanded Sub-Process (`+` drill-in) frames + Pause/Step-Forward/Step-Backward/Reset controls inside `Token Flow` simulation (`Slow / 1x / 2x` speed).
> 6. **Export PNG / Vector SVG Alongside `.bpmn` XML, SOP & RACI**: Provide crisp transparent PNG/SVG diagram downloads directly inside `Import / Export`.
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Process Flow → Cloud Architecture + Service Runbook Seed (`crossAppBridgeEngine.ts`)**:
>   - Upgrade **`Graduate to Schema`** and add **`Seed Atlas SRE Services →`** so every BPMN `Service Task` & Swimlane Pool generates linked microservices in **Schema** (`L2 Containers`) and **Atlas** (`Topology 8`, carrying lane owner as `Owning Team` and Boundary SLA timer as initial `Target p99` SLA pill!).
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests (`flowEngine.test.ts`, `flowRouting.test.ts`)**: `INFINITE_CYCLE_NO_END` detection on `AND ↔ OR` loop, `Auto-Fix Issues` resolving `ORPHAN_NODE` count cleanly, Boundary Event `attachedToRef` movement & XML serialization, and cross-pool `messageFlow`.
> - **Playwright E2E Checklist (`http://localhost:3000/app/flow`)**:
>   1. Inspect `Start`, `Timer`, `End Error` elements → verify circular geometry (`|w - h| <= 4` on icon circle).
>   2. Add orphan node + `AND ↔ OR` cycle with no End → open `Lint (2)` → confirm `ORPHAN_NODE` and `INFINITE_CYCLE_NO_END` flag → click **`Auto-Fix Issues`** → confirm score improves & orphans connect cleanly.
>   3. Drag Boundary Timer onto Service Task edge → drag Task to another lane → confirm Boundary Timer moves attached.
>   4. Test `Simulate (AND Parallel)` dual-token animation + `.bpmn` XML download (`<bpmndi:BPMNDiagram>`, `<timerEventDefinition>`, `<attachedToRef>`, `<collaboration>`).
