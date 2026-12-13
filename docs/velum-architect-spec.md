# Velum Architect — Complete Working Specification (Stage 1)

> Grounded in live inspection of `docs.eraser.io` (December 2026) and adapted 100% natively to **Velum Architect** with zero mockups, full Firestore/IndexedDB persistence, and pure-TypeScript unit-tested engines.

## Reference Captures Stored
- `.aistudio/artifacts/computer_use/eraser_spec_dsl_syntax.png` — Eraser Cloud Architecture DSL syntax & properties
- `.aistudio/artifacts/computer_use/eraser_spec_map_views.png` — Interactive Maps: Views, Records, Filters, and Playable Flows
- `.aistudio/artifacts/computer_use/eraser_spec_verification.png` — Diagram Verification & Rules Reporting
- `.aistudio/artifacts/computer_use/eraser_spec_drag_drop.png` — Hybrid Diagram-as-Code Drag-Drop Editing & Reset Layout

---

## 1. Hybrid Diagram-as-Code Engine + Drag-Drop Override

### 1.1 Supported Velum Architecture DSL Grammar
Compatible with Eraser's cloud architecture DSL ergonomics:
- **Comments**: `// single line comment`
- **Directives**:
  - `title <Diagram Title>`
  - `direction right | down | left | up` (default: `right`)
  - `colorMode pastel | bold | outline` (default: `pastel`)
  - `connectorStyle elbow | straight | arc` (default: `elbow`)
- **Nodes**:
  - `NodeName [icon: aws-ec2, color: blue, label: "Custom Label", subtitle: "Go · gRPC", owner: "Core Team", sla: "99.99%"]`
  - Quoted identifiers supported for reserved words or special characters: `"API Gateway" [icon: gateway]`
- **Nested Groups (VPCs / Subnets / Tiers)**:
  ```text
  VPC Production [color: blue] {
    Compute Tier [color: indigo] {
      API [icon: gateway, subtitle: "Envoy · TLS 1.3"]
      Worker [icon: service, subtitle: "Go · gRPC"]
    }
    Data [icon: database, subtitle: "PostgreSQL 16"]
  }
  ```
- **Connections**:
  - Operators: `>` (directed), `<` (reverse), `<>` (bidirectional), `-` (line), `--` (dashed line), `-->` (dashed directed), `<--` (dashed reverse), `<-->` (dashed bidirectional)
  - Optional label & connection properties after `:`:
    - `API > Worker: gRPC [color: blue, connectorStyle: elbow]`
    - `Worker --> Queue: Async Event [color: orange]`
  - One-to-many fan-out:
    - `API > AuthService, BillingService, LedgerService: HTTPS`
- **Legends**:
  ```text
  legend [position: top-right] {
    [connection: -->, color: orange, label: Async Event]
    [color: blue, label: Production VPC]
  }
  ```

### 1.2 Deterministic Layout + Drag-Drop Manual Override Mechanics
- Every element synthesized by the DSL carries a stable `dslKey` (`node:<id>`, `group:<id>`, `edge:<from>|<op>|<to>|<idx>`, `legend:main`).
- Auto-layout computes layered topological ranks (`right`, `down`, `left`, `up`), sizes nested groups cleanly around their children with consistent padding, and binds connectors to source/target element IDs.
- **Drag-Drop Override**:
  - Whenever a user drags or resizes any DSL-tagged element directly on the canvas, its overridden `{ x, y, width, height }` is stored in `scene.architectDslOverrides[dslKey]`.
  - When manual overrides exist (`Object.keys(overrides).length > 0`), a floating bottom banner appears on the canvas:
    - **`Manual layout active (N moved) · [Reset Layout]`**
  - Re-compiling minor DSL edits (label, color, icon, subtitle, connector text) preserves stored manual coordinates for unchanged `dslKey`s.
  - Clicking **`Reset Layout`** clears `scene.architectDslOverrides` and re-applies the pure auto-layout coordinates cleanly.

---

## 2. Real File-to-Diagram & Image-to-Diagram Importers

Deterministic parsers in `src/utils/architectFileImporters.ts` transform uploaded or pasted real-world infrastructure files directly into Velum Architecture DSL + editable native elements:
1. **`docker-compose.yml` / `.yaml`**: Extracts `services`, `image`, `depends_on`, `ports`, and `networks` into grouped containers and dependency arrows.
2. **Terraform `.tf` / `.hcl`**: Parses `resource "<type>" "<name>"` blocks (AWS/GCP/Azure VPCs, subnets, EC2/ECS/Lambda, RDS/DynamoDB, S3, SQS/SNS, ALB/API Gateway) and cross-resource attribute references into grouped cloud topology.
3. **Kubernetes YAML (`.yaml` / `.yml`)**: Extracts `Ingress`, `Service`, `Deployment`, `StatefulSet`, `CronJob`, and `ConfigMap`/`Secret` resources grouped by `namespace` with selector-derived routing arrows.
4. **SQL DDL (`.sql`)**: Parses `CREATE TABLE` + `FOREIGN KEY / REFERENCES` directly into native ERD tables and relationship connectors (reusing `structuredParsers.ts`).
5. **Mermaid (`.mmd` / `.mermaid`)**: Routes straight into native flowchart/sequence vector nodes (reusing `mermaidSync.ts`).
6. **Image-to-Diagram (`.png`, `.jpg`, `.webp`)**: Sends the uploaded diagram image to the Gemini server proxy (`/api/ai/generate`) to extract structured Velum Architecture DSL and compile editable native canvas nodes.

---

## 3. Side-by-Side Split Doc + Canvas (Eraser Canvas & Documents Mechanic)

- Inside **Velum Architect**, users switch seamlessly between **3 workspace layout modes**:
  - **`Doc`**: Full-width Markdown RFC / Architecture Design Doc editor & formatted preview.
  - **`Split`**: Side-by-side resizable Markdown Doc (left) + Live Infinite Canvas (right).
  - **`Canvas`**: Full-width infinite architecture canvas (with right DSL/Spec split pane optional).
- Persisted directly on `SceneDocument.proposalMarkdown`.
- **Live Synced Figure Embeds**:
  - Syntax: `[[diagram:<pageId>|<Caption>]]`
  - Toolbar button **`+ Embed Current View`** inserts an embed token for the active canvas view.
  - Preview renders a live synced `SceneThumbnailSVG` of that exact view—clicking the embed switches/focuses the canvas to that view.
- **Generate Doc from Canvas**:
  - One-click synthesis produces a complete Engineering Design Doc (Overview, System Components Table, Data Flow Matrix, Isolation Boundaries, Verification Summary) derived from live elements on canvas.

---

## 4. Interactive Architecture Maps (Views, Records, Filters & Playable Flows)

### 4.1 Edit Mode vs. Present Mode
- Header segmented switch: **`Edit` | `Present`**.
- **Edit Mode**: Full stencils, DSL editor, drawing tools, spec inspector, drag-drop layout.
- **Present Mode**: Hides editing chrome; enables interactive architecture exploration:
  - Clicking a box linked to a sub-view drills down into that view (with breadcrumb trail `Overview › Payments Core`).
  - Clicking any architecture box opens the **Record Slide-Over Drawer** (Technology, Owner, Criticality Tier, Health Status, SLA, Incoming/Outgoing connections, Linked View jump).

### 4.2 Live Field Filters (Bottom Filter Strip)
- Filter live map elements by:
  - **Kind** (`Gateway`, `Service`, `Datastore`, `Cache`, `Event Bus`, `Client`, `Storage`, `Boundary`)
  - **Tier** (`Tier 1`, `Tier 2`, `Infra`)
  - **Status** (`production`, `healthy`, `staging`, `degraded`)
  - **Owner** (dynamically derived from canvas models)
- Matching nodes render at 100% opacity; non-matching nodes smoothly dim (`0.16` opacity) without mutating stored scene data. Filters persist across view switches.

### 4.3 Step-by-Step Playable Flows
- Persisted on `SceneDocument.architectFlows: ArchitectFlowDefinition[]`.
- Each flow contains `{ id, name, pageId, description, steps: [{ id, title, detail, nodeIds, edgeIds }] }`.
- Users can **auto-generate a request flow** by traversing the live directed graph from any ingress/client node, OR manually add/edit flows and steps.
- Playing a flow opens a floating bottom **Flow Player Bar**:
  - Step progress (`Step 2 of 5`), narrative title + detail, **`Prev`**, **`Play / Pause`** (auto-advances every 2.4s), **`Next`**, and **`Exit Flow`**.
  - Active step nodes highlight with a vivid focus ring; active step arrows animate; unrelated canvas elements dim cleanly.

---

## 5. Diagram Verification & Custom Team Rules

- Toolbar button **`Verify`** displays real-time count of active warnings/failures.
- Evaluates:
  1. Built-in Well-Architected & Governance checks (metadata completeness, private datastore boundary isolation, connector protocol labels, orphan nodes, legend coverage, SPOF checks).
  2. **Custom Team Rules** persisted on `SceneDocument.architectCustomRules` (e.g., required owner, required SLA, required isolation boundary, forbidden/required technology tags).
- Interactive report drawer:
  - Issues grouped by severity (`FAIL`, `WARN`, `PASS`).
  - Hovering or clicking an issue highlights & pans to affected canvas elements.
  - **`Not an issue`** dismisses a finding (persisted in `scene.dismissedRuleIds`) with a toggle to restore dismissed findings.
  - **`Re-run`** refreshes verification against the current live canvas.

---

## 6. Stage 3 — Full Eraser.io Multi-Diagram DSL & Technical RFC Parity

### 6.1 Multi-Diagram Diagram-as-Code Family (`src/utils/architectDslEngine.ts`)
Auto-detected or declared via `type cloud | erd | sequence | flowchart`, with `styleMode shadow | plain | watercolor` and `colorMode pastel | bold | outline`:
1. **Cloud Architecture (`type cloud`)**:
   - Chained connections (`A > B > C: Protocol`), nested groups, per-node `colorMode` overrides, extended technical icon library (`k8s`, `kafka`, `docker`, `monitor`, `lock`, `analytics`, `cloud`, `browser`), and structured color-swatch `legend-card` compilation.
2. **Entity Relationship Diagrams (`type erd`)**:
   - Table blocks with typed columns and `pk`, `fk`, `unique` (`uq`), and `not null` (`nn`) badges (`organizations [icon: cloud, color: indigo] { id uuid pk ... }`).
   - Dot-notation cardinality relations: `<` (1:N `bar -> crowsfoot`), `>` (N:1 `crowsfoot -> bar`), `-` (1:1 `bar -> bar`), `<>` (N:M `crowsfoot -> crowsfoot`).
   - Compiles to native editable `erd-table` elements with semantic colored table header strips and reverse-serializes back to ERD DSL.
3. **Sequence Diagrams (`type sequence`)**:
   - Participants with top + bottom cards, dashed vertical lifelines, `activate`/`deactivate` execution bars, chronological numbered message arrows (`>`, `<`, `-->`, `<--`), `note [over: A, B] "..."`, and UML/Eraser notched control frames (`alt`, `else`, `opt`, `loop`, `par`, `break`).
4. **Flowcharts (`type flowchart`)**:
   - Native typed shapes (`[shape: oval | diamond | rectangle | parallelogram | cylinder | document]`), chained edges, and conditional branch labels.

### 6.2 Eraser-Grade Technical RFC Design Doc (`ArchitectDocSplitPane.tsx` & `architectDocMarkdown.ts`)
- Collapsible **Document Outline (TOC)** extracted from Markdown `H1`/`H2`/`H3` headings with click-to-jump and live checklist progress counter.
- Rich Preview supporting **Callouts** (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`), **Fenced Code Blocks** with Copy button and **`Compile to Canvas`** action on ` ```eraser ` / ` ```dsl ` blocks, **Interactive Checklists** (`- [ ]` / `- [x]`) that toggle directly in Preview mode, ordered/bullet lists, tables, blockquotes, live synced `[[diagram:...]]` embeds, Write mode quick-block insert toolbar, Copy Markdown, and `.md` file download.

