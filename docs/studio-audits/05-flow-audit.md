# Calque Flow (`flow`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/flow/FlowStudioApp.tsx`, `src/components/flow/FlowSwimlaneCanvas.tsx`, `src/components/flow/FlowRightPanel.tsx`, `src/components/flow/FlowDmnView.tsx`, `src/components/flow/FlowRaciComplianceView.tsx`, `src/components/flow/FlowSopView.tsx`, `src/components/flow/FlowGovernanceDrawer.tsx`, `src/utils/flowEngine.ts`, `src/utils/flowRouting.ts`, `server.ts`.

---

## A. Spatial Layout, Swimlane Canvas & Graph Geometry (`FlowSwimlaneCanvas.tsx`, `flowRouting.ts`)

1. **1D horizontal positioning (`FlowNode.x` only, fixed `LANE_H = 148` rows) prevents real 2D BPMN layouts:** Two parallel branches inside the same actor swimlane (`AND-split` with 3 concurrent tasks owned by Engineering) cannot stack cleanly vertically inside a resizable lane—they collide or require awkward staggered `x` shifts!
2. **Rigid fixed lane height (`const LANE_H = 148`):** Lanes never expand vertically to accommodate parallel branches, multi-row blocks, attached boundary events, or verbose annotations.
3. **No zoom-to-fit / smooth pan-zoom / minimap navigation on `FlowSwimlaneCanvas`:** Unlike `AtlasTopologyCanvas` or `WhiteboardEditor`, complex 40-node enterprise workflows force clunky native horizontal browser scrolling with zero overview minimap or `⌘+`/`⌘-` zoom levels.
4. **No vertical swimlanes or pool-orientation toggle:** Many UX/service-blueprint/user-journey workflows read vertically top-to-bottom cleanly, yet `Flow` enforces horizontal left-to-right pools/lanes only.
5. **No multi-select marquee box or Shift-click batch operations on canvas:** Users cannot box-select 5 process steps to move lanes, batch-tag `SOC2`, bulk-delete, or assign an `itSystem` simultaneously.
6. **Direct-on-canvas inline label editing missing:** Clicking a node forces switching attention to `FlowRightPanel` inputs rather than double-clicking the node card directly on canvas to rename it inline.
7. **Orthogonal edge routing (`computeFlowEdgeRoute`) lacks interactive manual bend-point dragging:** Users cannot grab an intermediate edge segment to route around busy intersections or separate overlapping `sequence` and `message` flows.
8. **Backward loop edges (`Loop back on retry / reject`) often cross straight through intermediate task cards visually cleanly only by large arcs or overlap labels without clear loop-back pill badges.**
9. **Attached Boundary Events (`boundary_sla_event` / `timer_event` with `attachedToNodeId`) support basic corner anchoring (`34×34`) without full BPMN interrupt/non-interrupting dashed border differentiation or drag-snap between any task perimeter edges.**
10. **Collapsed vs Expanded Sub-processes (`call_subprocess`, `expanded`, `childNodeIds`) are rudimentary:** Expanding a subprocess shifts box dimensions (`248×104`) rather than rendering nested child steps inside a bounded inner canvas or breadcrumb drill-down smoothly.

## B. BPMN 2.0 & Workflow Modeling Completeness (`flowEngine.ts`, `FlowRightPanel.tsx`)

11. **Missing standard BPMN 2.0 artifact primitives:** No Data Objects, Data Stores (S3/Postgres read/write dashed `DataAssociation` links), Text Annotations, Compensation Boundary Events, Signal Events, or Escalation Events.
12. **Gateway semantics are mostly cosmetic during editing (`xor`, `and`, `or`, `event`):** `OR` inclusive gateways, `Event-based` gateways (race between Message vs Timer timeout), and converging join rules (`wait for ALL incoming tokens` vs `first arrival`) are not strictly enforced visually or editorially.
13. **Edge probability validation doesn't block or auto-normalize `!= 100%` cleanly in canvas badges:** Outgoing `XOR` branch probabilities totaling `70%` or `130%` only raise a lint warning without inline slider auto-balancing (`balance remaining %`).
14. **Message Flows (`edgeKind: 'message'`) lack Black-Box External Pool modeling:** Modeling third-party APIs (`Stripe`, `Okta`, `FedEx`) forces creating full fake internal lanes instead of slim collapsed external black-box participant pools.
15. **Sequence Flow edge creation is click-source → click-target mode (`connectingSourceId`) instead of modern hover edge `+` magnet ports:** Lacks directional ghost-arrow drag-out directly from right/bottom ports of any node.
16. **Pools (`FlowPool`) lack visual collapsed state, pool reorder arrows, and cross-pool vertical spacing handles.**
17. **IT System catalog (`itSystem`, `FlowGlossarySystem`) is plain string tagging until manually added in Governance Drawer:** Selecting an IT System in `FlowRightPanel` should auto-suggest systems from workspace `Schema` services!
18. **Missing "User Journey / Service Blueprint" view mode toggles (`Frontstage` / `Backstage` / `Line of Visibility` / `Customer Emotion Curve`).**

## C. DMN Decision Tables & Rule Execution (`FlowDmnView.tsx`, `flowEngine.ts`)

19. **DMN evaluator (`evaluateDmnTable`) supports naive string expressions rather than standard OMG FEEL (`[100..500]`, `not("A","B")`, `date()`, boolean `AND/OR`):** Complex pricing, fraud-scoring, or underwriting rules fail silently or evaluate wrongly if users type standard range notation.
20. **Only 3 DMN Hit Policies supported (`FIRST`, `UNIQUE`, `COLLECT`) — missing `PRIORITY`, `ANY`, `RULE ORDER`, and `COLLECT SUM / MIN / MAX / COUNT`.**
21. **DMN Test Evaluator hardcodes default inputs (`in_risk`, `in_tier`, `in_arr`) in React state even after columns are renamed or added (`useState` initializer stale!):** Look at `FlowDmnView.tsx` lines 26–30—initial `testInputs` keys don't auto-derive from `activeTable.inputs`, forcing awkward empty inputs on new tables!
22. **DMN table lacks Rule Overlap / Contradiction / Gap Analysis checker ("Two `UNIQUE` rules match `amount=15000`; range `0..100` missing coverage")!**
23. **No visual Decision Requirements Graph (DRG) linking multiple chained DMN tables (`RiskScore DMN` → feeds → `ApprovalTier DMN`) across a single workflow.**
24. **DMN rules don't drive actual `XOR`/`OR` gateway branch selection inside `Flow`'s Token or Monte Carlo simulation!** Currently DMN evaluation lives isolated in the `DMN` tab instead of executing during process simulation runs!

## D. Token & Monte Carlo Discrete-Event Simulation (`FlowRightPanel.tsx`, `flowEngine.ts`)

25. **Monte Carlo simulation is stateless / zero-queueing ("Single-case independent sampling"):** `arrivalRatePerHour` and `lane.staffCount` exist in `FlowMonteCarloConfig`/`FlowLane`, yet discrete-event shared resource contention (e.g., 2 Finance reviewers servicing 40 arrivals/hr building an exponential M/M/c queue!) isn't authentically simulated over a continuous time horizon!
26. **Parallel `AND` Gateway simulation doesn't animate simultaneous multi-token execution:** `simulateFlowRun` flattens into sequential linear steps (`activeSimStepIdx`), rather than showing two glowing tokens traveling concurrent lanes simultaneously and synchronizing at the join gateway!
27. **Error / Boundary SLA timeout paths aren't randomly triggered by failure probabilities in simulation runs:** `end_error` and `boundary_sla_event` mostly sit inert unless forced statically.
28. **Cost model ignores fixed vs variable vs overtime/SLA penalty costs (`costAmount` static sum):** `lane.hourlyRate` and `durationMinutes` aren't automatically reconciled or cross-checked against `node.costAmount`, causing inconsistent unit economics.
29. **No Scenario Comparison Table ("Current State vs Proposed Automation vs AI Agent Triage"):** `FlowMonteCarloBaseline` compares 1 baseline delta only; ops leaders cannot benchmark 3–4 staffing/automation scenarios side-by-side.
30. **Heatmap mode (`HEATMAP_ORDER: off | latency | cost | sla`) cycles blindly with a toolbar click and lacks an explanatory color-scale legend (`0m → 120m`) directly on canvas.**

## E. Real Execution Runtime & Agent/Webhook Orchestration (`FlowWebhookContract`)

31. **`FlowWebhookContract` (`url`, `method`, `retryCount`, `payloadSample`) is documentation-only metadata:** There is **no real "Test Webhook / Execute Step" HTTP runner or Workflow Runtime Engine**—you cannot trigger a Flow from a real incoming webhook, execute `service_task` HTTP calls, inspect real JSON responses, or pass variables (`{{step1.customerId}}`) downstream!
32. **No Visual Payload Data-Mapping Inspector between connected nodes:** When Step A outputs `{ userId, stripeId }`, Step B (`script_task` / `service_task`) cannot map fields (`body.id = prev.stripeId`) or test transformations live.
33. **No AI Agent Node primitive (`Prompt / Tool Call / Human-in-the-Loop Approval Gate / Guardrail`) in `BPMN_NODE_PALETTE`:** Today's small teams model AI agent workflows (n8n/Zapier/LangGraph/Dify style) as much as classic BPMN, yet Flow lacks first-class LLM/tool steps with token cost, latency budget, and confidence threshold routing!
34. **Zero Cron / Schedule / Webhook Trigger listener endpoint on `server.ts` for executing saved Flows asynchronously.**

## F. Process Linter, RACI & Compliance (`FlowRaciComplianceView.tsx`, `flowEngine.ts`)

35. **Process Linter (`lintFlowProcess`) only runs syntactic graph checks (missing start/end, orphans, gateway split imbalance):** Doesn't check operational/security semantics (e.g., PII data crossing external black-box without GDPR tag, high-risk manual task without SOC2 control evidence, single point of human failure `staffCount === 1`).
36. **RACI Matrix (`FlowRaciComplianceView.tsx`) renders static cell assignments derived/overridden per task × lane without validating strict RACI invariants inline cleanly (e.g., flag "Task X has 0 Accountable `(A)` owners" or "3 conflicting `A` owners" with 1-click fix).**
37. **RACI roles tie strictly to existing swimlanes (`lanes`), not external stakeholder teams (`Legal`, `Security`, `Board`) who aren't active process lanes.**
38. **Compliance Evidence (`controlId`, `auditEvidence`) stores plain unverified strings:** No attachment links to `Atlas` policies, `Schema` DB tables, or file uploads (`/api/storage/blobs`), and no audit export ZIP bundling evidence links cleanly.
39. **No Segregation-of-Duties (SoD) conflict detector (`Same actor cannot be both Requestor and Final Financial Approver on SOX flows`).**

## G. SOP Handbook, Runner, Version Diff & Governance (`FlowSopView.tsx`, `FlowGovernanceDrawer.tsx`)

40. **SOP Runner (`createSopRunInstance`) displays `orderedNodes` sorted strictly by linear `node.x` (`FlowSopView.tsx` line 41), ignoring conditional branching!** An operator running a live checklist sees skipped branches from `XOR` paths they didn't take mixed linearly with active steps!
41. **SOP `stepGuideImageUrl` relies on pasted external URLs or raw uploads without annotating screenshots or capturing cropped steps straight from `Frame` UI artboards!**
42. **Active SOP Run instances store inside `FlowState` array cleanly yet have no scheduled recurrence, SLA deadline notifications, or assignee checklists synced to `Plan`.**
43. **Governance Approval Workflow (`draft → sme-review → compliance-approved → published`) in `FlowGovernanceDrawer` trusts hardcoded fallback `'Operations Lead'` and allows the author themselves to click `compliance-approved` without enforcing independent reviewer role separation.**
44. **Published snapshots (`FlowVersionSnapshot`) only diff on the most recent snapshot (`snapshots[0]`), not comparing any `v1.0` vs `v3.0` arbitrary pair visually on the swimlane canvas with green/amber/red node overlays!**
45. **Role Acknowledgements (`acknowledgments`) in `FlowGovernanceDrawer` is a free-text name box (`ackActorDraft`) rather than signed authenticated user read-receipts ("5/8 Support engineers signed off on v2.0").**

## H. Process Mining (`FlowGovernanceDrawer.tsx`, `flowEngine.ts`)

46. **CSV Event Log Process Mining (`analyzeProcessEventLogCsv`) demands exact column matching against existing `node.label` strings:** Real XES / Salesforce / Jira / Datadog event logs with slight naming variations fail to map without a column/activity mapping UI, nor can Flow *discover* an unmodeled shadow-path variant directly onto the canvas!
47. **Process Mining overlay lacks variant trace explorer ("Happy path: 62% · Rework loop: 24% · Exception escalation: 14%") and conformance checking highlight.**

## I. Import, Export & Cross-Studio Ecosystem (`FlowStudioApp.tsx`, `crossAppBridgeEngine.ts`)

48. **BPMN 2.0 XML Import (`importBpmnXmlToFlowState`) & Export (`exportFlowToBpmnXml`) skip or simplify `BPMNDI` visual diagram interchange waypoints, complex sub-processes, and vendor extensions (Camunda/Signavio/Bizagi attributes).**
49. **draw.io XML Importer (`importDrawioXmlToFlowState`) struggles on grouped swimlane styles, curved edges, and nested containers from real `.drawio` files.**
50. **DMN Export (`exportDmnTablesToXml`) exports XML, yet there is no DMN XML / Excel decision matrix *Import*!**
51. **Missing Terraform / GitHub Actions / Temporal / Step Functions / n8n JSON code export:** Teams modeling microservice orchestration (`service_task` + `retry` + `xor_gateway`) want executable AWS Step Functions ASL or Temporal workflow scaffolding alongside BPMN XML.
52. **No SVG/PDF vector print pagination tiling across wide 12-step multi-lane diagrams (`exportFlowToSvg` produces one tiny aspect-squeezed strip when zoomed out).**
53. **`flow-to-schema` & `flow-to-atlas-sre` bridges in `crossAppBridgeEngine.ts` create brand-new orphaned boards instead of keeping continuous linked sync if a Flow task SLA changes.**
54. **Missing `flow-to-frame` bridge:** User journeys modeled in `Flow` (`Sign Up → Verify Email → Pick Plan → Checkout`) cannot automatically scaffold corresponding `Frame` artboards and wired prototype edges!

## J. Collaboration, AI & Ergonomics (`FlowStudioApp.tsx`, `FlowRightPanel.tsx`)

55. **Zero Real-Time Yjs Multiplayer / Live Cursors / Threaded Pins:** Like `Plan`, `Frame`, `Atlas`, and `Deck`, `FlowStudioApp` operates on isolated per-board JSON state (`studioData.flow`) with zero concurrent multi-user collaboration or step-level comments!
56. **History stack (`undoStack`/`redoStack` up to 40 snapshots) clones deep JSON inside `FlowStudioApp` memory cleanly yet omits lane-resize/DMN-edit coalescing edge cases and loses undo history completely on scene switch or refresh.**
57. **Auto-Fix Lint (`onAutoFixLint`) executes blindly; while `preAutoFixSnapshot` supports 1-step Undo Fix, there is no preview diff showing which auto-connected edges or synthetic End nodes will be inserted.**
58. **AI Flow Generation (`buildFlowStateFromGeminiPayload`) uses fixed `nodeType` subset (`start`, `user_task`, `service_task`, `business_rule_task`, `xor_gateway`, `end`)—AI never uses `and_gateway`, `timer_event`, `boundary_sla_event`, `call_subprocess`, or `dmnTables`!**
59. **No Selection-Level Contextual AI Bar on Flow Canvas:** Selecting 3 sequential tasks offers no inline AI verbs (`"Parallelize with AND gateway"`, `"Add SLA boundary & retry path"`, `"Generate DMN rules for this gateway"`, `"Turn into webhook test script"`).
60. **AI Optimization Suggestions (`suggestFlowOptimizations`) operate on static heuristics/single-turn prompt without computing post-optimization Monte Carlo ROI projections automatically before accepting.**
61. **Mobile/Tablet experience (`leftRailOpen` vs right panel) hides canvas behind full-width drawers on `< 1024px` screens with no touch pan/drag affordances for BPMN nodes.**
62. **Top Header (`FlowStudioApp`) mixes `6 modes` + `LinkedSuiteSwitcher` + `Flow Menu` + `Gov` + `Heatmap` + `AI` + `IO` + `Play` — dense pill clutter at narrower desktop widths (`1024px–1200px`).**
63. **Gateway Condition Labeling on Canvas:** Edges coming out of `xor_gateway` stack overlapping condition pills (`Yes · 70%`) directly over neighboring shapes when nodes sit within `140px` horizontally.
64. **Missing "Copy Selected Sub-Workflow / Re-usable Process Fragment" between different Flow boards.**
65. **Node-level Subprocess link (`subProcessSceneId`) opens a flat switch without hierarchical "Back to Parent Process" breadcrumb bar in `FlowStudioApp`.**
66. **SOP Print HTML (`exportSopToPrintHtml`) renders minimal plain HTML without embedded SVG visual flow diagram highlighting each step number cleanly.**
67. **Missing Keyboard Navigation Canvas Shortcut Map (`Tab` next downstream node, `Enter` inspect, `E` append task, `G` append gateway, `Cmd+L` auto-arrange).**
68. **Flow Complexity Score (`computeFlowComplexityMetrics`) calculates cyclomatic complexity passively without threshold alerts or refactoring suggestions ("Split into 2 sub-processes cleanly").**
69. **No Live Incident / PagerDuty / Linear Webhook alert hook when a mapped Production Flow step breaks SLA.**
70. **RACI CSV & Audit CSV exports lack selectable delimiter/encoding options and Compliance Officer digital attestation header.**
71. **Cannot filter `FlowSwimlaneCanvas` cleanly by `Regulation Tag` (`Show SOC2 controls only`), `High Risk Only`, or `Automated vs Manual Tasks`.**
72. **Monte Carlo histogram (`FlowHistogramBucket`) renders fixed bucket ranges cleanly yet lacks cumulative percentile CDF curve (`p50/p90/p99` vertical markers) and interactive SLA threshold drag-line.**
73. **Gateway edge delete UX requires finding the edge hidden inside the right-hand inspector edge list rather than simply selecting the SVG edge arrow directly on the canvas and hitting `Delete`!**
74. **Cannot toggle edge kind (`Sequence` vs `Message`) or `Fallback` styling directly on the canvas edge hover badge.**
75. **No "Focus Mode / Present Clean Process" hiding lint badges, cost pills, and SLA tags for stakeholder alignment meetings.**
76. **Script Task (`script_task`) lacks an actual sandboxed JavaScript expression editor/tester (with syntax check) to transform step payloads.**
77. **Timer Event (`timer_event`) lacks cron/ISO-8601 duration picker (`PT4H`, `Every Monday 09:00 UTC`), modeling delays only as flat `durationMinutes` numbers.**
78. **Right panel (`FlowRightPanel.tsx`, 1,202 lines) combines Lint + Sim + Inspector + Monte Carlo in huge conditional JSX branches rather than clean composable sub-views.**
79. **Flow engine sync (`syncFlowToPreviewElements`) generates static rectangle previews cleanly yet loses rich edge routing fidelity when viewed inside `Deck` live portals.**
80. **MCP `/api/mcp` exposure for Flow boards summarizes high-level counts only cleanly without exposing DMN tables, lint violations, or SOP runbooks so external coding agents (`Claude Code`/`Cursor`) can scaffold microservices straight from Flow specs.**
