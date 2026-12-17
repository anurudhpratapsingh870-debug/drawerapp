# Studio 3: Calque Schema (Architect Studio) — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/architect`, `/architect`
- **Benchmarked Competitors**: **Eraser.io** & **dbdiagram.io**
- **Runbook Coverage**: 12 Core Methods + Dark Mode Accent Contrast & ORM Codegen Audit
- **Verification**: Live Playwright (`1280×800`, `1440×900`, Light & Dark), `check_dark.mjs`, `sweep_part3_brutal_clickflows.mjs`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **3.1** | Dual-Pane DSL & Visual ERD | PASS | **PASS** | Typing entity DSL in left split-pane renders ERD table cards with live `PK` and `UNIQUE` column badges cleanly on canvas. |
| **3.2** | SQL DDL Schema Ingestion | PARTIAL | **PASS** | Pasting PostgreSQL `CREATE TABLE` DDL with `REFERENCES` spawns relational tables and FK edges cleanly. |
| **3.3** | Crow's Foot Cardinality Snapping | FAIL | **PARTIAL** | Cardinality UI and row-height Y offsets exist, **but two defects remain**: `users.id > orders.userId` renders the Crow's Foot marker on the `1` side (`users.id`) instead of the `N` FK column (`orders.userId`), and connectors on the Schema canvas are not directly clickable/selectable to edit cardinality inline (must use DSL/inspector). |
| **3.4** | Prisma & Drizzle ORM Export | FAIL | **PARTIAL** | Drizzle `schema.ts` and Prisma `schema.prisma` codegen improved vs Round-1, **but an open bug remains**: nullable FK columns (`account_id String?`) emit a non-optional `@relation(...)` block that fails `prisma validate`. |
| **3.5** | Multi-Level C4 Hierarchy Navigation (L1→L2→L3) | PARTIAL | **PARTIAL** | Double-clicking containers drills into internal views (`L1 Context`, `L2 Container`, `L3 Component`), **but** canvas header lacks an interactive drill-down breadcrumb trail (`System > API Gateway`) to jump straight back up levels like IcePanel/Eraser.io. |
| **3.6** | Architecture Drift Detection (`.tf` HCL) | PARTIAL | **PASS** | `"Detect Drift"` drawer now includes `"Load Sample .tf"`, parses Terraform HCL discrepancies, and highlights drifted nodes with red dashed outlines directly on the canvas. |
| **3.7** | Live Cloud Cost Estimator & BOM | PARTIAL | **PASS** | Cloud Cost BOM calculates monthly EC2/RDS/Redis totals cleanly and now excludes structural `VPC` / `Subnet` containers at `$0.00/mo`; CSV BOM export downloads cleanly. |
| **3.8** | Architecture Decision Records (ADR) | FAIL | **PASS** | ADR drawer and badge workflow are fully wired (`ADR-001` badge on linked nodes opens the formatted decision drawer cleanly). |
| **3.9** | Blast Radius & Dependency Impact | FAIL | **PASS** | Selecting a database node and running `"Blast Radius"` spotlights upstream callers and reports downstream consumer counts cleanly. |
| **3.10** | Data Dictionary Inspector (`Dict`) | FAIL | **PASS** | `Data Dictionary` tab searches columns globally and displays SQL types, nullability, and FK links. |
| **3.11** | Dynamic Tag Overlays (`#pci`, `#as-is`) | FAIL | **PARTIAL** | Tag filter pills (`#pci`) dim out-of-scope nodes properly. **Open Visual Bug**: `#pci` badge overlaps `VARCHAR(32)` column type text inside compact ERD rows. |
| **3.12** | Diagram-to-Terraform Scaffold (`main.tf`) | FAIL | **PARTIAL** | Downloads runnable `main.tf` with `aws_vpc` and `aws_db_instance` blocks. **Open Logic Bug**: `Private Subnet` nodes are incorrectly emitted as `aws_vpc` resources instead of `aws_subnet`. |

---

## 2. Brutal Competitive Benchmark (vs. Eraser.io & dbdiagram.io)

| Dimension | Calque Schema | Eraser.io | dbdiagram.io | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **8.2** | 9.0 | 8.1 | Clean dark/light monochrome split pane. **Fixed in this pass**: Dark Mode `#f3c9b6` peach accent buttons (`Present`, `Code & Schema`, ADR/DSL CTAs) switched from illegible white text (`1.5:1`) to `#0a0a0b` (`--velum-on-accent`, **12.8:1** contrast!). `#pci` pill overlap in ERD rows remains minor blemish. |
| **Functional Reliability (1–10)** | **7.7** | 8.8 | 9.2 | Huge jump in Round-2: HCL drift canvas highlight, ADR badges, Blast Radius, Data Dictionary, and `$0.00/mo` VPC BOM all work. Open Crow's Foot direction, non-clickable edges, Prisma optional `@relation`, and Terraform `aws_subnet` emission keep Schema behind dbdiagram.io's DB precision. |
| **Feature Maturity (1–10)** | **8.8** | 8.9 | 7.8 | Feature set is remarkably rich — combining C4 layers, Terraform drift, ADRs, BOM costing, ORM export, and Blast Radius in one workspace surpasses dbdiagram.io and rivals Eraser.io. |
| **Design Polish (1–10)** | **7.6** | 9.1 | 8.3 | C4 drill-down breadcrumbs and direct connector click selection are the biggest ergonomics gaps vs Eraser.io. |

---

## 3. All Small UI, UX & Clickflow Defects Logged

1. **[P1 — Semantics] Crow's Foot Glyph Placed on PK (`users.id`) Instead of FK (`orders.userId`)**: `>` cardinality arrow renders backward on left source column rather than the many-side foreign key.
2. **[P1 — Clickflow] ERD Connectors Not Directly Selectable**: Clicking a rendered relationship line on the canvas does not select the edge or open cardinality controls.
3. **[P1 — Codegen] Prisma Nullable FK Emits Invalid Non-Optional Relation**: Nullable `account_id String?` emits required `@relation`, causing Prisma schema validation failure.
4. **[P1 — Codegen] `main.tf` Emits Private Subnet as `aws_vpc`**: Subnet containers map to `aws_vpc` instead of `aws_subnet`.
5. **[P2 — Layout] `#pci` Tag Badge Overlaps Column Type**: On dense ERD nodes, `#pci` chip collides horizontally with `VARCHAR(32)`.
6. **[P2 — Navigation] C4 Drill-Down Lacks Breadcrumbs**: Entering `API Gateway` container updates canvas without an explicit hierarchical breadcrumb bar to step up `L3 → L2 → L1`.

**Verified Fixes Applied This Pass**:
- Replaced `text-white` with `text-[var(--velum-on-accent)]` across `ArchitectAdrDrawer.tsx`, `ArchitectDocSplitPane.tsx`, `ArchitectDslPanel.tsx`, `ArchitectMapOverlays.tsx`, `ArchitectModelsView.tsx`, `ArchitectProposalsView.tsx`, `ArchitectReviewsView.tsx`, `ArchitectWorkbenchShell.tsx`, `ErdTableEditorModal.tsx`, and `WhiteboardEditor.tsx`. Verified live in Dark Mode (`check_dark.mjs`): `"Present"` and `"Code & Schema"` buttons render `#0a0a0b` (`rgb(10, 10, 11)`) on `#f3c9b6` (`rgb(243, 201, 182)`).
