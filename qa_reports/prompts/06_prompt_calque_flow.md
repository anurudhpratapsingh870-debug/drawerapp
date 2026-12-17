# Master Engineering Prompt — Studio 6: Calque Flow (`/app/flow`)
**Target Competitor Benchmark**: **Lucidchart** & **Camunda Modeler**  
**Primary Files**:  
- `src/components/flow/FlowStudioApp.tsx`, `src/components/flow/FlowSwimlaneCanvas.tsx`  
- `src/components/flow/FlowRightPanel.tsx`, `src/components/flow/FlowDmnView.tsx`, `src/components/flow/FlowGovernanceDrawer.tsx`, `src/components/flow/FlowRaciComplianceView.tsx`, `src/components/flow/FlowSopView.tsx`  
- `src/utils/flowEngine.ts`, `src/utils/flowRouting.ts`, `src/utils/connectorRoutingEngine.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Upgrade **Calque Flow (`/app/flow`)** to match **Lucidchart + Camunda Modeler** BPMN 2.0 standards, validation strictness, auto-fixing reliability, and visual diagram clarity. Fix all BPMN event shapes, Lint / `Auto-Fix` gaps, gateway label collisions, and implement DMN evaluation, attached Boundary Events, and auto-layout.
>
> ### 1. Exact Bugs & Standards Gaps to Fix (Zero Tolerance)
> 1. **Replace Stadium Pills With Standard Circular BPMN 2.0 Event Nodes (`FlowSwimlaneCanvas.tsx`, `signatureCanvasRenderer.ts`)**:
>    - **Bug**: Start, Intermediate Timer, Boundary SLA, and End Error events currently render as wide rectangular/stadium pills instead of standardized compact `36×36px` / `40×40px` BPMN circles.
>    - **Required Fix**: Render authentic BPMN 2.0 circular geometry:
>      - **Start Event**: thin `1.5px` emerald/slate circle (`38×38px`) + inner icon + crisp label badge positioned cleanly underneath (`pointer-events-none` or clickable text).
>      - **Intermediate / Timer Event**: double concentric circle ring (`double-line` border) + crisp Clock / Message / Signal SVG icon; dashed outer double-ring for Non-Interrupting variants.
>      - **End / Error Event**: thick `3px` crimson/ink circle border + crisp solid Bolt / Stop / Message glyph.
>      - Maintain exact magnetic 4-port snapping around the circular circumference (`flowRouting.ts`).
> 2. **Make `Auto-Fix Issues` Actually Resolve `ORPHAN_NODE` & Syntax Errors (`FlowRightPanel.tsx`, `flowEngine.ts:923`)**:
>    - **Bug**: In `Lint (2)` view, when `15 ORPHAN_NODE` errors exist (`0/100` score), clicking **`Auto-Fix Issues`** returns the **exact same `0/100 · 15 Errors`** (`lintBefore === lintAfter`).
>    - **Required Fix**: Implement real graph reconciliation inside `Auto-Fix Issues`:
>      - Connect reachable Start -> first orphan or nearest flow node sequentially (`Start -> Orphan -> End` or attach to closest upstream/downstream task in the same swimlane using obstacle-avoiding orthogonal elbows).
>      - Normalize Gateway outgoing probabilities automatically (`100%` sum).
>      - Assign missing swimlane owners or prompt cleanly for any ambiguous manual node instead of silent no-op; re-run validation immediately so score visibly rises (`0/100 -> 100/100` or verified reduction).
> 3. **Catch Unterminated Cycles (`AND ↔ OR`) Without Exit Path in Process Linter (`flowEngine.ts`)**:
>    - **Bug**: An isolated self-contained cycle (`AND Gateway -> Task -> OR Gateway -> back to AND Gateway`) with **no path reaching any `End` Event** currently passes syntax validation.
>    - **Required Fix**: Add graph-reachability DFS/BFS verification in `validateFlowSyntax`:
>      - Every node reachable from a `Start` event must have at least one path to an `End` event (detect `INFINITE_CYCLE_NO_END` / `DEADLOCK_GATEWAY`).
>      - Every Gateway with >1 outgoing path must label branch conditions (`OR`/`XOR`) unless `AND` parallel fork.
> 4. **Fix Gateway Branch Label Overlap & Truncation (`FlowSwimlaneCanvas.tsx`, `flowRouting.ts`)**:
>    - Position edge decision labels (`"Approved"`, `"Rejected"`, `"Amount > $50k & Compliance"`) with pill background halos centered on the first clear horizontal/vertical leg away from the diamond border (`>= 24px` clearance) + wrap/expand pill cleanly on hover so labels never collide with ports or adjacent shapes.
>
> ### 2. Missing Features & Subfeatures vs. Lucidchart & Camunda Modeler (Implement All)
> 1. **Snapping Boundary Events Attached Directly to Task Edges**:
>    - Dropping an `Intermediate Timer` or `Error Boundary` within `24px` of an Activity Task's bottom/right corner docks it onto the task border (`attachedToNodeId`), so dragging the task or reordering its swimlane carries the Boundary Event cleanly along with an outgoing exception path (Camunda core).
> 2. **Interactive DMN 1.3 Rule Table Simulator (`FlowDmnView.tsx`)**:
>    - Allow editing input condition expressions (`amount > 10000`, `risk < 30`), hit policy (`FIRST`, `UNIQUE`, `COLLECT`), and running live **Test Input** rows that highlight which DMN rules fire!
> 3. **1-Click BPMN Auto-Layout / Clean Arrange (`flowRouting.ts`)**:
>    - Add an **"Auto-Arrange Flow"** button inside `FlowStudioApp.tsx` that performs Sugiyama/layered left-to-right topological sorting per swimlane with zero overlapping edges.
> 4. **Cross-Pool `Message Flow` (Dashed Circle Start -> Hollow Arrow) vs Intra-Pool `Sequence Flow` (Solid)**:
>    - Automatically render connectors crossing separate Pool containers as dashed BPMN `Message Flow` with hollow start circle + open arrowhead, and validate `.bpmn` XML export accordingly (`<bpmn:messageFlow>` + `<bpmn:collaboration>`).
> 5. **Sub-Process Expand/Collapse Containers**: Support BPMN Expanded vs Collapsed Sub-Process boxes (`+` badge) so multi-level enterprise workflows stay clean.
>
> ### 3. UI/UX & Dark Mode Standards
> - Clean `.velum-data` starter fixtures (ensure no orphaned debug test shapes like `Step A` / `Obstacle` / `Step B` remain in starter templates), preserve `Cyclomatic Complexity` and `Hand-offs` status bar legibility in Dark Mode, and keep `.bpmn` XML valid for Camunda 7/8 & Flowable.
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`flowEngine.test.ts`): cycle-without-End detection (`INFINITE_CYCLE_NO_END`), `Auto-Fix` connecting disconnected `ORPHAN_NODE` graph, attached Boundary Event parent movement, and cross-pool `messageFlow` XML generation.
> - Live Playwright Verification:
>   1. Render `Start`, `Timer`, `End Error` -> verify circular geometry (`Math.abs(width - height) <= 4` on icon circle).
>   2. Add disconnected node + `AND ↔ OR` cycle with no End -> click `Lint` -> confirm BOTH `ORPHAN_NODE` and `INFINITE_CYCLE_NO_END` flag -> click `Auto-Fix Issues` -> confirm orphan error count decreases and score increases.
>   3. Drag Task with attached Boundary Timer across swimlanes -> confirm Boundary Event stays docked.
>   4. Run `Simulate` (`AND Parallel`) -> confirm dual-branch token animation -> export `.bpmn` -> verify `<bpmndi:BPMNDiagram>`, `<timerEventDefinition>`, and `<collaboration>`.
