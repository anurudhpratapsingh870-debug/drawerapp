# V2 Master Engineering Prompt — Studio 3: Calque Schema (`/app/architect`)
**Target Competitor Benchmark**: **Eraser.io** & **dbdiagram.io**  
**Primary Files**:  
- `src/components/shells/ArchitectWorkbenchShell.tsx`, `src/components/architect/ArchitectDslPanel.tsx`  
- `src/components/architect/ArchitectDocSplitPane.tsx`, `src/components/architect/ArchitectMapOverlays.tsx`, `src/components/architect/ArchitectModelsView.tsx`, `src/components/architect/ArchitectProposalsView.tsx`, `src/components/architect/ArchitectReviewsView.tsx`, `src/components/architect/ArchitectAdrDrawer.tsx`  
- `src/components/editor/ErdTableEditorModal.tsx`, `src/utils/architectDslEngine.ts`, `src/utils/schemaEngine.ts`, `src/utils/architectMapEngine.ts`, `src/utils/architectFileImporters.ts`, `src/utils/architectDataLinkEngine.ts`, `src/utils/connectorRoutingEngine.ts`, `src/utils/mermaidSync.ts`, `src/utils/sceneDiff.ts`, `src/utils/signatureCanvasRenderer.ts`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Upgrade **Calque Schema (`/app/architect`)** into a **9.8/10 Eraser.io + dbdiagram.io** data modeling and system architecture workbench. Execute strictly across **Phase A → Phase D** without regressing existing unit suites (`schemaEngine.test.ts`, `architectDslEngine.test.ts`).
>
> ---
>
> ## PHASE A: Verified Bugfixes & Micro-UI Polish
>
> ### A1. Critical Bugs & Codegen Failures to Fix
> 1. **Fix Backward Crow's Foot Cardinality Direction (`schemaEngine.ts`, `architectDslEngine.ts`, `signatureCanvasRenderer.ts`)**:
>    - **Root Bug**: Writing `users.id > orders.userId` (or inspector `Source 1:1 -> Target 1:N`) draws the Crow's Foot (`many` trident) on **`users.id`** instead of **`orders.userId`**!
>    - **Exact Fix**: Enforce unambiguous dbdiagram.io + inspector cardinality mapping:
>      - `users.id < orders.userId` (`1:N`) puts single bar `|`/`||` on `users.id` (PK side) and Crow's Foot `|<`/`o<` on `orders.userId` (FK side).
>      - `orders.userId > users.id` (`N:1`) puts Crow's Foot on `orders.userId` and `|` on `users.id`.
>      - In the visual connector inspector (`Source Cardinality` / `Target Cardinality`), setting Target to `1:N` always renders the Crow's Foot strictly on the target column row (`orders.userId`) aligned vertically with the exact column Y offset, surviving node drags (`recomputeBoundArrows`).
> 2. **Make Canvas Relationship Arrows Directly Clickable & Editable (`WhiteboardEditor.tsx`, `ArchitectWorkbenchShell.tsx`, `connectorRoutingEngine.ts`)**:
>    - **Root Bug**: Users cannot click an ERD connector or cardinality pill directly on canvas to edit relationship type or routing.
>    - **Exact Fix**: Add `10px` hit-test stroke buffer + clickable cardinality label pill on every canvas arrow. Clicking a connector selects it visually (`--velum-selection-halo`) and pops an inline floating bar (`1:1`, `1:N`, `N:1`, `N:M`, `Nullable (o)`, `Protocol Label`, `Elbow/Straight/Curved`) that syncs back bidirectionally into the left DSL editor!
> 3. **Fix Prisma Optional Relations for Nullable Foreign Keys (`schemaEngine.ts:691` — `generatePrismaSchema`)**:
>    - Nullable scalar FKs (`account_id String?`) **must** emit an optional Prisma relation field (`account accounts? @relation(fields: [account_id], references: [id])`) instead of non-optional `@relation` (which fails `prisma validate`). Disambiguate multiple relations between the same two models cleanly with `@relation("OrderBillingAccount", ...)` and prevent model duplication or `userss` naming typos.
> 4. **Fix Terraform HCL Scaffold Subnet Classification (`schemaEngine.ts:1686` — `generateTerraformHcl`)**:
>    - Nested `Private Subnet` / `Public Subnet` containers must emit `resource "aws_subnet"` linked via `vpc_id = aws_vpc.<parent>.id` (with `map_public_ip_on_launch` for Public Subnets), **never** duplicate `aws_vpc` blocks. Emit complete valid HCL references across `aws_vpc`, `aws_subnet`, `aws_security_group`, `aws_db_instance`, `aws_elasticache_cluster`, `aws_lb`, and `aws_instance`.
> 5. **Fix `#pci` Tag Badge Collision in ERD Rows (`signatureCanvasRenderer.ts`)**:
>    - Render compliance tags (`#pci`, `#pii`, `#hipaa`, `#as-is`) inside a dedicated table header tag strip or reserve measured column pill gutter so `#pci` never collides horizontally with `VARCHAR(32)` or `PK`/`FK`/`UQ` badges.
> 6. **Add Interactive C4 Drill-Down Breadcrumbs (`ArchitectWorkbenchShell.tsx`, `architectMapEngine.ts`)**:
>    - Double-clicking an `API Gateway` / container node drills down (`L1 Context → L2 Container → L3 Component`). Render an interactive top-canvas **C4 Breadcrumb Trail** (`System Architecture › API Gateway › Auth Worker`) + `Up 1 Level` button + `Escape` step-up handling.
>
> ### A2. Small-UI Details & Micro-Interactions
> - **Clean 8-Tab Split Pane UX (`ArchitectDslPanel.tsx`)**: Group or add smooth scroll chevrons + tooltips across `DSL`, `SQL DDL`, `Prisma`, `Drizzle`, `Terraform`, `Drift`, `BOM`, `Dict` tabs so labels never clip or crowd at `1280×800`.
> - **Clickable Compiler Diagnostics**: Typing malformed DSL shows exact line number (`Line 14: Unclosed brace`) with clickable **"Jump to Line 14"** focusing the textarea cursor on that exact line.
> - **Initial Viewport Framing**: Booting `/app/architect` triggers smart `fitToContent` cleanly so `PostgreSQL 16` and outer containers never spawn clipped off-screen at `1280×800`.
> - **Dark Mode Polish**: Preserve verified `12.8:1` `--velum-on-accent` contrast across `--velum-accent` (`#f3c9b6`) tabs, `PK`/`FK`/`UQ` badges, Crow's Foot lines, and Drift red dashed outlines.
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (Eraser.io + dbdiagram.io)
> 1. **Hover Column PK↔FK Lineage Highlighting**: Hovering any column row highlights that column, all bound arrows, and connected remote PK/FK columns while dimming unrelated tables cleanly.
> 2. **SQL `INDEX`, `UNIQUE INDEX` & Referential Integrity (`ON DELETE CASCADE / SET NULL`)**: Support parsing, inspecting inside `Data Dictionary` & `ErdTableEditorModal.tsx`, and round-tripping across SQL DDL, Prisma, Drizzle, and DBML.
> 3. **Consistent Multi-Dialect Switching (`PostgreSQL`, `MySQL`, `SQLite`)**: Dialect selector drives real DDL/Drizzle/Prisma type mapping (`pgTable` / `mysqlTable` / `sqliteTable`, `AUTO_INCREMENT` vs `SERIAL`, `jsonb` vs `json`).
> 4. **DBML Namespaces, `Enum` Blocks & Composite PKs**: Render `Enum` cards cleanly alongside `schema.table` headers and multi-column `[pk]` groupings.
> 5. **1-Click Hierarchical Graph Auto-Arrange (`architectDslEngine.ts`)**: Re-organize cluttered manual/imported diagrams into clean non-overlapping orthogonal grids while respecting manual layout pin locks when desired.
> 6. **Database Schema Diff & SQL Migration Generator (`sceneDiff.ts`, `ArchitectDslPanel.tsx`)**: Compare two board checkpoints or pasted DDL vs current canvas to emit non-destructive `ALTER TABLE ... ADD COLUMN / ADD CONSTRAINT` migration SQL cleanly.
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Schema Architecture → Live Atlas Service Catalog Sync (`crossAppBridgeEngine.ts`)**:
>   - 1-click **"Sync Topology & Costs to Calque Atlas →"** converts Schema containers + Cloud Cost BOM + ADR links directly into Atlas SRE services (`Topology 8`) preserving VPC boundaries, database dependencies, estimated monthly infra cost, and compliance tags (`#pci`).
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests (`schemaEngine.test.ts`, `architectDslEngine.test.ts`)**: Test `1:N` Crow's Foot placement on FK column, nullable Prisma `@relation?`, `Private Subnet` → `aws_subnet` HCL output, `ALTER TABLE` SQL diff generator, and composite PK / Enum parsing.
> - **Playwright E2E Checklist (`http://localhost:3000/app/architect`)**:
>   1. Paste PostgreSQL DDL (`users`, `orders` with nullable `account_id`) → verify Crow's Foot points onto `orders.userId`, click arrow directly on canvas to edit cardinality, verify valid Prisma optional `@relation?` + Drizzle `.references()`.
>   2. Export Terraform `main.tf` with `VPC` + `Private Subnet` + `RDS` → verify `aws_subnet` with `vpc_id` linkage.
>   3. Apply `#pci` tag → confirm zero overlap over `VARCHAR(32)`.
>   4. Double-click `API Gateway` → confirm interactive C4 breadcrumb (`L1 › API Gateway`) navigates back cleanly.
>   5. Toggle Dark Mode (`1280×800`) → confirm `>= 4.5:1` contrast and `0` console errors.
