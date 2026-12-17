# Studio 6: Calque Flow — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/flow`, `/flow`
- **Benchmarked Competitors**: **Lucidchart** & **Camunda Modeler**
- **Runbook Coverage**: 10 Core Methods + BPMN 2.0 XML Validation, Simulation & Connector Audit
- **Verification**: Live Playwright (`1280×800`, `1440×900`, Light & Dark), `sweep_part3_brutal_clickflows.mjs`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **6.1** | BPMN 2.0 Pools & Swimlanes (`Customer`, `Billing`) | PARTIAL | **PASS** | Pool inline rename, `+ Lane`, lane inline rename, `↑/↓` vertical reorder, `×` lane delete, and visual lane-boundary drop highlights all work cleanly. |
| **6.2** | Semantic BPMN Event Nodes (`Start`, `Timer`, `End Error`) | PARTIAL | **PARTIAL** | Start, Intermediate Timer, Boundary SLA, and End Error events render accurate SVG BPMN icons. **Open Visual Bug**: Event nodes still render as wide stadium pill cards instead of standardized Camunda circular rings (`thin`, `double-ring`, `thick` borders). |
| **6.3** | Obstacle-Avoiding Elbow Routing | PARTIAL | **PASS** | Mouse-clicking the `+` connect handle directly (`portClick`) binds arrows cleanly across shapes and routes Orthogonal Elbows cleanly around intervening obstacles (resolved Round-1 drag-swallow bug). |
| **6.4** | Gateway Decision Branches (`Approved`, `Rejected`) | PARTIAL | **PARTIAL** | Exclusive (`X`), Parallel (`AND`), and Inclusive (`OR`) gateways render horizontally symmetrical diamonds with clean SVG icons and edge branch labels (`Approved`, `Rejected`). **Open Label UX Bug**: Very long branch condition labels can overlap/truncate near tight gateway ports. |
| **6.5** | Process Syntax Validator (`Validate Syntax` / `Lint`) | PARTIAL | **PARTIAL** | Linter drawer flags unreachable orphan nodes (`ERROR · ORPHAN_NODE` verified live in `sweep_part3_brutal_clickflows`). **Open Logic Gaps**: Linter misses isolated self-contained cycles (`AND ↔ OR`) lacking any `End` event, and clicking **`Auto-Fix Issues`** left all `15 ORPHAN_NODE` errors untouched (`score 0/100 → 0/100` when seeded orphans/test elements existed on board). |
| **6.6** | Activity Task Subtypes (`User`, `Service`, `Script`) | PARTIAL | **PASS** | Activity tasks toggle cleanly across `User Task`, `Service Task`, and `Script Task` with standardized corner badges updating live. |
| **6.7** | Step Execution Simulator (`Token Flow` + `AND Parallel`) | PARTIAL | **PASS** | Simulation launches cleanly in `Token Flow` mode by default, animates traveling pulse along paths, and forks tokens concurrently across **AND Parallel** dual branches. |
| **6.8** | BPMN 2.0 XML Export (`.bpmn`) | BLOCKED (incomplete XML in audit) | **PASS** | `.bpmn` export now emits standards-compliant XML containing `<bpmndi:BPMNDiagram>`, `<timerEventDefinition>`, and `<collaboration>` pool/participant blocks for Camunda/Flowable import. |
| **6.9** | Flow Complexity Metrics (`Cyclomatic`, `Hand-offs`) | PARTIAL | **PASS** | Bottom status bar displays live **Cyclomatic Complexity** and **Hand-off** counts cleanly (`hasCyclomatic: true`, `hasHandoff: true`, `38` SVGs, `consoleErr=0`). |
| **6.10** | Cross-Studio Promotion to Schema (`Graduate to Schema`) | PASS | **PASS** | `"Graduate to Schema"` converts service tasks cleanly into Architecture/Container nodes inside Calque Schema. |

---

## 2. Brutal Competitive Benchmark (vs. Lucidchart & Camunda Modeler)

| Dimension | Calque Flow | Lucidchart | Camunda Modeler | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **7.9** | 9.0 | 8.4 | Crisp pools/lanes, orthogonal clearance routing, and clean bottom metrics (`0` layout overlaps at `1280px`). Stadium pills for Start/End events look non-standard vs Camunda's clean circular rings. |
| **Functional Reliability (1–10)** | **7.8** | 9.3 | 9.5 | Massive Round-2 gains: mouse `+` port clicks, Pool/Lane CRUD, `AND` dual-token simulation, and full BPMN DI XML export work reliably. Open `ORPHAN_NODE` `Auto-Fix` no-op and isolated cycle detection keep Camunda ahead on strict governance. |
| **Feature Maturity (1–10)** | **8.5** | 9.1 | 9.4 | Rich combination of BPMN DI export, animated token simulation, Cyclomatic complexity telemetry, and direct Schema graduation. |
| **Design Polish (1–10)** | **7.5** | 9.2 | 8.7 | Long branch label collision near gateways and leftover Round-1 orphan test nodes (`Step A` / `Obstacle` / `Step B`) on local dev fixture highlight need for crisp circular event geometry and lint cleanup. |

---

## 3. All Small UI, UX & Clickflow Defects Logged

1. **[P1 — BPMN Standards] Event Nodes Render as Stadium Pills Instead of Circles**: Start, Timer, and End Error events use elongated rounded-pill cards rather than standardized 36×36px BPMN circular rings (`1px` Start, `double` Intermediate, `3px` End).
2. **[P1 — Linter Completeness] Cycle Without End Missed & `Auto-Fix` Leaves `ORPHAN_NODE` Unfixed**: Isolated `AND ↔ OR` loops lacking an `End` event pass unnoticed, and `Auto-Fix Issues` did not resolve any of `15` `ORPHAN_NODE` errors in live sweep (`lintBefore === lintAfter`).
3. **[P2 — Label Overflow] Long Gateway Branch Labels Overlap/Truncate**: Multi-word condition labels placed near tight `45°` diamond exits collide with adjacent nodes or clip.
