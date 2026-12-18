# Calque Schema (`architect`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/shells/ArchitectWorkbenchShell.tsx`, `src/components/architect/ArchitectDslPanel.tsx`, `src/components/architect/ArchitectDocSplitPane.tsx`, `src/components/architect/ArchitectModelsView.tsx`, `src/components/architect/ArchitectProposalsView.tsx`, `src/components/architect/ArchitectReviewsView.tsx`, `src/components/architect/ArchitectAdrDrawer.tsx`, `src/components/architect/ArchitectMapOverlays.tsx`, `src/utils/schemaEngine.ts`, `src/utils/architectDslEngine.ts`, `src/utils/architectMapEngine.ts`, `src/utils/architectGovernanceEngine.ts`, `src/utils/architectDataLinkEngine.ts`, `src/utils/architectFileImporters.ts`, `src/utils/architectDocMarkdown.ts`, `src/utils/architectureCardCanvas.ts`, `src/utils/cloudScannerEngine.ts`, `src/utils/mermaidSync.ts`.

---

## A. Canvas Renderer, Nodes, Ports & Routing (`architectureCardCanvas.ts`, `ArchitectWorkbenchShell.tsx`, `connectorRoutingEngine.ts`)

1. **Field-level ERD port snapping is approximate / breaks under table scroll or collapse:** Dragging a relationship arrow onto a specific column row (`user_id fk`) snaps near table border y-offsets, yet doesn't maintain semantic column-row ID anchors if columns are reordered or filtered.
2. **Crow's Foot & UML multiplicity glyphs lack full optionality combinations and directional edge labels cleanly placed:** Mandatory/optional (`1..*`, `0..1`, `0..*`) combinations render inconsistently on diagonal/curved connectors and collide with dense parallel FKs.
3. **Zero edge-bundling or parallel-edge separation for multi-link microservices:** When Service A talks to Service B over both `gRPC` (sync) and `Kafka` (async), orthogonal connectors stack directly on top of each other, hiding labels and arrowheads.
4. **Sequence diagram (`diagramType === 'sequence'`) editing on canvas is fragile:** Activation bars, lifeline vertical extents, and `alt/loop` fragments are static/DSL-driven rather than supporting interactive drag-reordering of message steps up/down lifelines on the canvas!
5. **C4 Zoom Level switcher (`L1 / L2 / L3`) hides/filters flat elements rather than real hierarchical semantic zoom/drill:** Clicking into an `L2 Container` doesn't smoothly zoom *into* its `L3 Component` internals with live cross-boundary port proxies.
6. **VPC / Subnet / Zone group containers don't support auto-expanding padding when dragging nodes inside them:** Dropping an extra microservice near a VPC edge clips outside the container instead of expanding container bounds fluidly.
7. **`architectureCardCanvas.ts` cards truncate long service subtitles, SLA tags, and column types without hover-expand or custom card density presets (`Compact ERD` vs `Full Spec Card`).**
8. **Missing "Snap-to-Grid / Orthogonal Auto-Untangle" continuous live magnet guides between service cards:** `onAutoArrange ('TB' | 'LR')` runs batch relayout, while incremental manual dragging lacks Eraser/Figma-style spacing equalization lines.
9. **No multi-page Architecture Workspace Cross-Page Links:** Clicking a `Container` card on `L1 Context` (`onDrillDownPage`) requires manual page setup rather than auto-scaffolding a linked sub-diagram synced via shared node IDs.
10. **Dark/Light palette tokens inside imported custom infra icons (`ARCHITECT_CLOUD_INFRA_CATALOG`) lack dynamic contrast adjustments on dark VPC zones.**

## B. Diagram-as-Code DSL Compiler & Bidirectional Sync (`architectDslEngine.ts`, `ArchitectDslPanel.tsx`)

11. **Code editor is a plain HTML `<textarea>` — zero syntax highlighting, autocomplete, error squiggles, or line numbers:** Writing Eraser DSL, SQL, Prisma, Drizzle, or Terraform in `ArchitectDslPanel.tsx` gives zero IntelliSense for icon keys (`[icon: postgres]`), properties, or inline parse error line markers.
12. **Asymmetric / lossy round-tripping between DSL and Visual Canvas:** Moving nodes manually uses `dslOverrides` (`ArchitectLayoutOverride`), yet complex manual styling, annotations, or ad-hoc arrows added on canvas can be overwritten or lost when re-compiling DSL (`replaceScene: true`).
13. **Click-on-canvas node does not jump-highlight corresponding line in DSL editor (and vice versa):** No bidirectional cursor/selection sync (`highlight line 14 ↔ select AuthService card`).
14. **Quick snippets (`QUICK_SNIPPETS`) append raw text blindly at end of script:** Inserting `+ Service` or `+ Table` appends to EOF instead of inserting cleanly inside the active Group `{ ... }` block or at cursor line.
15. **Missing DSL directives for rich metadata:** DSL lacks native first-class syntax blocks for `sla`, `throughput_rps`, `p99_ms`, `data_classification: PII`, `owner_team`, or `adr_ref: ADR-04` that cleanly hydrate Inspector/Models/Verification views.
16. **Cannot include/import shared component libraries across DSL files (`import "./core-types.dsl"`):** Duplicated core tables (`users`, `orgs`) must be copy-pasted across multi-diagram architectures.
17. **Mermaid (`mermaidSync.ts`) conversion handles limited subsets of Mermaid `erDiagram` / `flowchart` / `sequenceDiagram`:** Complex subgraphs, `classDiagram`, `C4Context`, and `stateDiagram-v2` syntax silently drops directives or breaks relationships.

## C. SQL, Prisma, Drizzle, DBML, Terraform & OpenAPI Parsing (`schemaEngine.ts`, `architectFileImporters.ts`)

18. **Regex-based SQL DDL parser (`parseSqlDdl`) fails on real-world Postgres/MySQL/Snowflake features:** Fails on multi-line nested `CHECK` constraints, `GENERATED ALWAYS AS`, partitioned tables, `RLS policies`, views/materialized views, triggers, functions, custom schemas with quoted identifiers, and multi-column composite FKs (`FOREIGN KEY (a, b) REFERENCES t(a, b)`).
19. **SQL parser misses `CREATE INDEX` declarations cleanly and drops index types (`GIN`, `GIST`, `BTREE`, partial `WHERE deleted_at IS NULL`):** Users importing production migrations lose critical database performance context.
20. **Prisma parser omits `@@map`, `@relation(fields, references, onDelete, onUpdate)`, `@@unique([a, b])`, and composite `@@id` fidelity across round-trip re-export.**
21. **Drizzle generator emits basic `pgTable` boilerplate without proper Drizzle relations (`relations()`), TypeScript inference types (`$inferSelect`), or SQLite/MySQL dialect switching.**
22. **Terraform HCL parser (`parseInfraDefinitionForDrift`) uses heuristic regexes rather than a real HCL2 AST parser:** Fails on Terraform `module` blocks, `for_each`, `count`, `locals`, `var.*` interpolation, multi-file `.tf` workspaces, and Kubernetes YAML / Helm charts / Pulumi / AWS CDK outputs.
23. **Generated Terraform HCL (`generateTerraformHcl`) outputs placeholder skeleton stubs rather than deployable multi-resource IaC with variables, outputs, IAM least-privilege policies, and VPC subnet/security-group wiring.**
24. **OpenAPI importer (`parseOpenApiToDsl`) supports flat sample YAML/JSON endpoints without `$ref` schema dereferencing, auth securitySchemes mapping, or generating endpoint-to-table lineage.**
25. **Missing AsyncAPI / GraphQL SDL / Protobuf / gRPC `.proto` / Avro importers:** Modern microservice architects cannot paste `.proto` or `schema.graphql` files to visualize message contracts and service boundaries.
26. **DBML export exists (`generateDbml`), yet DBML *import* (`Table users { ... } Ref: posts.user_id > users.id`) is missing or incomplete compared to dbdiagram.io.**
27. **Schema Diff Migration generator (`computeSchemaDiffMigration`) lacks visual "V1 vs V2 Schema Diff Overlay" on canvas:** Cannot compare two board revisions or live DB vs diagram to color-code added/dropped/altered columns in green/amber/red right on the ERD!

## D. Cloud Scanners, Drift Detection & Telemetry (`cloudScannerEngine.ts`, `architectDataLinkEngine.ts`)

28. **`scanCloudResources()` in `cloudScannerEngine.ts` is 100% static/hardcoded mock data:** Selecting AWS, GCP, Azure, ServiceNow, or Cisco returns fixed fake inventories (`alb-main-pub`, `ecs-api-cluster`, `rds-pg-primary`) with zero real cloud SDK / AWS IAM read-only role / GCP Asset Inventory / Kubernetes kubeconfig discovery!
29. **Terraform Drift (`drift` tab) defaults to a hardcoded sample string (`SAMPLE_TERRAFORM_DRIFT_HCL`) with no automated GitHub repo polling or CI webhook updates.**
30. **No Live Database Introspection Connector (read-only Postgres `information_schema` / MySQL / SQLite inspect):** Teams cannot run a CLI/connector command against staging/local DB to auto-draw an up-to-date ERD.
31. **No GitHub Repository Auto-Discovery Scanner:** Cannot point Schema at a connected GitHub repo to auto-parse `prisma/schema.prisma`, `drizzle/schema.ts`, `terraform/`, `docker-compose.yml`, and `openapi.yaml` into a live architecture blueprint.
32. **Data Link Telemetry (`applyDataLinkAndFormatting` in `ArchitectModelsView.tsx`) requires manual CSV/JSON paste:** Zero live Prometheus / Datadog / OpenTelemetry / Grafana poll adapters to color services live by p99 latency or error budget burn.
33. **Conditional formatting rules (`DEFAULT_CONDITIONAL_RULES`) are hardcoded/basic:** Users cannot build rich visual multi-rule styles (`if p99 > 250ms && tier == Tier-1 → red pulse + SLA badge`).
34. **Cloud Cost BOM Estimator (`estimateCloudCost`) uses naive static per-node pricing guesses:** Lacks region selection, instance-size dropdowns, traffic egress modeling, read-replica multipliers, or AWS/GCP Pricing API lookups.

## E. Models Registry & Data Dictionary (`ArchitectModelsView.tsx`, `architectGovernanceEngine.ts`)

35. **Models Registry (`registry` view) cannot batch-edit owners/status/SLA across multi-selected services:** Must mutate elements row-by-row.
36. **Data Dictionary (`dictionary` view) lacks PII/GDPR/PCI classification column, retention policy, encryption-at-rest toggle, and example masked values per column.**
37. **No Inline ERD Table Editor inside Data Dictionary view:** Clicking a column row in `dictionary` cannot rename type, toggle `PK`/`FK`/`Unique`/`Nullable`, or add indexes inline without jumping back to the map!
38. **Models table doesn't show dependency fan-in / fan-out degree or Blast Radius criticality rank per service.**
39. **Missing Data Lineage tracing ("Which upstream API / service reads or writes column `users.email`?") across Architecture + ERD mixed diagrams.**

## F. Architecture Governance, Verification, ADRs, Proposals & Reviews (`ArchitectVerifyDrawer`, `ArchitectAdrDrawer`, `ArchitectProposalsView`, `ArchitectReviewsView`, `ArchitectDocSplitPane`)

40. **Verification rules (`ArchitectVerifyDrawer`) are heuristic string/topology checks with partial Auto-Fix:** Complex architectural findings (missing DLQ, single-AZ DB, unencrypted public ingress, unauthenticated service call) lack interactive step-by-step guided remediation beyond simple rule patches.
41. **Custom Verification Rules builder (`customRules`) supports simple property predicates rather than expressive graph/path rules (`"No node tagged Public may connect directly to node tagged PCI-DB without WAF/Auth between them"`).**
42. **Blast Radius simulator (`simulateBlastRadius`) models binary reachability (up/down) without traffic weight, circuit-breaker attenuation, or fallback degradation states (e.g., cache hit vs hard crash).**
43. **Playable Architecture Flows (`ArchitectFlowPlayerBar`) step sequentially 1-node-at-a-time without parallel fork visualization, payload JSON inspector per hop, or latency sum accumulator along the path.**
44. **ADR Drawer (`ArchitectAdrDrawer`) stores ADRs only inside local `SceneDocument` state (`adrs`):** Not workspace-wide indexable across `Atlas` or exported to repo `/docs/adr/0001-*.md` via GitHub PR.
45. **ADR lifecycle lacks Superseded-by chaining, stakeholder sign-off voting, or diagram snapshot diff attached to when the ADR was accepted.**
46. **Design Doc (`ArchitectDocSplitPane`) uses a custom mini-Markdown renderer (`SimpleMarkdownPreview`) missing tables, Mermaid diagrams, syntax-highlighted code blocks, slash commands (`/`), and live inline node metric pills.**
47. **Embedded ```` ```eraser ```` code blocks inside DocSplitPane compile to the main canvas on click, rather than rendering live inline SVG diagram thumbnails directly inside the document preview!**
48. **Doc Split Pane (`write` mode) is a raw textarea with zero toolbar sync, drag-drop diagram snapshot embed (`@diagram-card`), or bidirectional scroll sync.**
49. **Proposals View (`ArchitectProposalsView`) uses a duplicate `SimpleMarkdownPreview` helper instead of unifying with `ArchitectDocSplitPane`, creating inconsistent markdown rendering (no callouts, checklists, or code blocks in Proposals!).**
50. **Proposals BOM (`buildProposalBillOfMaterials`) mixes cloud cost estimates cleanly, yet lacks engineering effort sizing links to `Plan` epics or TCO sensitivity sliders (`10k DAU → 1M DAU`).**
51. **Reviews View (`ArchitectReviewsView`) lets anyone type any `reviewerName` in a free-text input to self-approve ("Approve RFC") without authenticating workspace members, enforcing required security/SRE approver gates, or locking diagram edits after approval.**
52. **No inline canvas pin comments anchored specifically to Architecture Review findings or Threat Model STRIDE checklists.**

## G. Security / Threat Modeling & Compliance

53. **No automated STRIDE Threat Modeling lens:** Architects cannot toggle a "Trust Boundaries & Threat Check" overlay highlighting unencrypted transit edges, missing mTLS/OAuth scopes, or external untrusted inputs.
54. **Missing SOC2 / HIPAA / GDPR / PCI-DSS Compliance Pack audit presets inside `ArchitectVerifyDrawer`:** Teams preparing compliance reviews can't run one-click compliance architecture checklists linking evidence directly to diagram nodes.
55. **No Secret / Credential hygiene rule check (e.g., flag raw connection strings pasted accidentally into card notes/subtitles).**

## H. Shell & UX Controls (`ArchitectWorkbenchShell.tsx`, `ArchitectMapOverlays.tsx`)

56. **Right panel (`dsl` | `studio` | `inspector`) squeezes code/DSL editing at `<= 1280px` width when `rightWidth` defaults small, and lacks pop-out / split-bottom IDE drawer option.**
57. **Spec Inspector panel for multi-selection edits only shared bulk props; cannot batch-assign `VPC Boundary`, `Tier`, or `Environment` across 6 selected services in one panel.**
58. **Map Filter Bar (`ArchitectFilterBar`) filters only visible map elements, leaving empty VPC zone boxes visually prominent unless manually hidden.**
59. **Present Mode (`ArchitectRecordDrawer`) opens slide-over details cleanly, yet lacks a clean stakeholder Executive Summary overlay / Hide-Internal-Annotations mode.**
60. **No Canvas Compare ("Live Prod vs Proposed Q4 Target") translucent side-by-side / overlay diff slider inside Schema.**
61. **Quick Add (+) Floating Port on Card Edges:** Hovering a microservice card should expose directional `+` handles to spawn and auto-connect the next downstream DB/Queue/Service in one click without switching tools (partially improved by AI Expand, still missing fast deterministic manual spawn).
62. **ERD Table inline double-click column add/edit UX is modal/inspector bound:** Users expect clicking `+ Add column` directly on the ERD card footer on canvas (like dbdiagram/Eraser) instead of hunting in the right inspector modal.

## I. AI Architecture Generation, Copilot & Cross-Studio Links (`/api/ai/*`, `SelectionQuickBar`, `CrossAppBridge`)

63. **AI Architecture Generation doesn't enforce valid Terraform/SQL/OpenAPI backing consistency:** Generating a diagram updates visual shapes, yet doesn't keep generated `DSL` + `SQL` + `Cost BOM` synchronized atomically unless DSL mode was explicitly used.
64. **`SelectionQuickBar` AI actions (`improve`, `simplify`, `expand`, `explain`) lack architecture-specific verbs (`"Add Caching Layer + DLQ"`, `"Split into Microservices"`, `"Generate SQL Tables for Service"`, `"Run Threat Check"`).**
65. **Schema → Frame bridge is missing entirely (`CROSS_APP_BRIDGE_OPTIONS` has `flow-to-schema`, `schema-to-plan`, but ZERO `schema-to-frame`!):** Users designing an ERD (`users`, `orders`, `subscriptions`) cannot 1-click generate matching CRUD/Admin/Billing UI screens in `Calque Frame`!
66. **`schema-to-plan` bridge creates a disconnected Plan board instead of linking schema version/table IDs directly to `Plan` epics so schema changes flag affected engineering tickets.**
67. **No MCP live query tool for "Ask AI about our System Architecture" across *multiple* Schema boards (`Auth Architecture` + `Billing ERD` + `K8s Infra`) together.**
68. **AI Architecture Advisor doesn't benchmark against scale targets ("Design for 50k RPS multi-region <50ms p99") with quantitative bottleneck warnings.**
69. **AI Auto-Fix Issues (`handleAutoFixArchitectIssues`) patches missing legends/icons/badges deterministically without optional Gemini semantic review ("Verify proposed resilience patterns before applying").**

## J. Collaboration, Versioning, Performance & Export

70. **Two architects editing the DSL code tab simultaneously in Yjs stomp each other's DSL script string (Last-Write-Wins on `scene.studioData`), lacking Yjs `Y.Text` CRDT text binding.**
71. **Export modal exports PNG/SVG/SQL/Prisma/Drizzle/Terraform individually, missing a 1-click "Architecture Bundle `.zip` (SVG + RFC Markdown + SQL + Terraform + ADRs + Cost CSV)"!**
72. **Large ERDs (>60 tables, >150 foreign keys) cause `connectorRoutingEngine` edge crossings and slow re-routing on every drag frame.**
73. **No interactive ERD Sample Seed Data preview ("Preview 3 sample SQL rows per table") to help PMs & founders validate schema relationships intuitively.**
74. **Sub-diagram (`Call Subprocess` / Drill-down) breadcrumbs lack visual mini-preview cards of parent vs child system levels.**
75. **No Architecture Changelog feed ("Service `Payments` changed from `Healthy` → `Degraded`; 2 columns added to `ledger_entries` since v1.2").**
76. **Table keyboard shortcuts inside ERD modal lack Tab-through-cell SQL type autocomplete (`uuid`, `timestamptz`, `jsonb`, `numeric(12,2)`).**
77. **No Kubernetes / Docker Compose / Helm visualization templates with pod replica, ingress host, and PVC badges cleanly styled.**
78. **Read-only Embed View (`/api/embed/scene/:sceneId`) renders flat canvas shapes without enabling interactive Record Drawer clicks (`ArchitectRecordDrawer`) or Playable Flow stepping inside Notion/Confluence embeds!**
79. **Missing Readability / Print Poster Mode (A1/A0 wall poster layout with crisp QR code back to live Calque Schema board).**
80. **Schema state splits across `elements[]` (visual canvas), `scene.architectDsl`, `scene.adrs`, `scene.proposalMarkdown`, and `scene.reviewState`—creating state-drift risks whenever partial updates happen via REST API/MCP.**
