# Master Engineering Prompt — Studio 3: Calque Schema (`/app/architect`)
**Target Competitor Benchmark**: **Eraser.io** & **dbdiagram.io**  
**Primary Files**:  
- `src/components/shells/ArchitectWorkbenchShell.tsx`, `src/components/architect/ArchitectDslPanel.tsx`  
- `src/components/architect/ArchitectDocSplitPane.tsx`, `src/components/architect/ArchitectMapOverlays.tsx`, `src/components/architect/ArchitectModelsView.tsx`, `src/components/architect/ArchitectProposalsView.tsx`, `src/components/architect/ArchitectReviewsView.tsx`, `src/components/architect/ArchitectAdrDrawer.tsx`  
- `src/components/editor/ErdTableEditorModal.tsx`  
- `src/utils/architectDslEngine.ts`, `src/utils/schemaEngine.ts`, `src/utils/architectMapEngine.ts`, `src/utils/architectFileImporters.ts`, `src/utils/architectDataLinkEngine.ts`, `src/utils/connectorRoutingEngine.ts`, `src/utils/mermaidSync.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Upgrade **Calque Schema (`/app/architect`)** to compete head-to-head with **Eraser.io** and **dbdiagram.io** by fixing Crow's Foot foreign-key directionality, Prisma optional relation codegen, Terraform `aws_subnet` classification, canvas connector selection, C4 drill-down breadcrumbs, and ERD badge overlap, while adding pro database diffing and column lineage features.
>
> ### 1. Exact Bugs & Codegen Failures to Fix (Zero Tolerance)
> 1. **Fix Backward Crow's Foot Cardinality (`schemaEngine.ts`, `architectDslEngine.ts`, `signatureCanvasRenderer.ts`)**:
>    - **Bug**: Typing `users.id > orders.userId` currently draws the Crow's Foot (`N` many marker) attached to **`users.id`** (PK side) instead of **`orders.userId`** (FK side)!
>    - **Required Fix**: Follow standard dbdiagram.io DBML semantics cleanly:
>      - `A.col > B.fk` (`many-to-one` or `1:N` syntax — verify exact operator table carefully!): in `users.id < orders.userId` (`one-to-many`), Crow's Foot sits on `orders.userId` (`many` side) and `|` sits on `users.id` (`1` side). In `orders.userId > users.id` (`many-to-one`), Crow's Foot sits on `orders.userId`. AND if someone uses the UI inspector (`Source = 1:1`, `Target = 1:N`), always attach the Crow's Foot glyph cleanly onto the **`1:N` target end (`orders.userId`)** at the exact Y row-height of that column, updating live when tables are dragged!
> 2. **Make ERD / Architecture Connectors Directly Clickable & Selectable on Canvas (`WhiteboardEditor.tsx`, `ArchitectWorkbenchShell.tsx`, `connectorRoutingEngine.ts`)**:
>    - **Bug**: Users cannot click a connector line or cardinality pill directly on the visual Schema canvas to inspect or change routing/cardinality (`1:1`, `1:N`, `N:M`, Straight/Elbow, protocol label) — they are forced back into raw DSL text.
>    - **Required Fix**: Ensure relationship arrows have generous hit-test bounding margins (`8–10px` stroke pick tolerance + clickable cardinality label pill) so clicking an arrow selects it cleanly and opens an inline floating cardinality/protocol switcher (`1:1`, `1:N`, `N:1`, `N:M`, `Strict/Nullable`, syncs back to DSL!).
> 3. **Fix Prisma Schema Generator for Nullable FKs (`schemaEngine.ts:691` — `generatePrismaSchema`)**:
>    - **Bug**: When a foreign key column is nullable (e.g., `account_id uuid NULL REFERENCES accounts(id)`), `generatePrismaSchema` emits `account_id String?` alongside a **required** relation `account accounts @relation(...)`, which fails `npx prisma validate`.
>    - **Required Fix**: Automatically emit `account accounts? @relation(fields: [account_id], references: [id])` when the FK scalar is optional/nullable; generate unique relation names for multiple FKs between the same two models; deduplicate models; avoid `userss` pluralization typos.
> 4. **Fix Terraform HCL Scaffold Classification (`schemaEngine.ts:1686` — `generateTerraformHcl`)**:
>    - **Bug**: Nested `Private Subnet` containers currently emit as duplicate `resource "aws_vpc"` blocks instead of `resource "aws_subnet"`.
>    - **Required Fix**: Distinguish `VPC` (`aws_vpc`), `Subnet` / `Private Subnet` / `Public Subnet` (`aws_subnet` referencing `vpc_id = aws_vpc.<parent>.id` + `map_public_ip_on_launch`), `Security Group` (`aws_security_group`), `RDS / Postgres` (`aws_db_instance`), `Redis` (`aws_elasticache_cluster`), `EC2 / Service` (`aws_instance` / `aws_ecs_service`), and `S3` (`aws_s3_bucket`).
> 5. **Fix `#pci` Tag Badge Overlap Inside ERD Table Rows (`signatureCanvasRenderer.ts`)**:
>    - **Bug**: Tagging an ERD node/column with `#pci` causes the `#pci` badge to overlap horizontally over column types (`VARCHAR(32)`).
>    - **Required Fix**: Render table-level compliance tags (`#pci`, `#pii`, `#as-is`) cleanly in the table header tag strip *or* allocate measured column badge width (`badgeGap`) so `#pci` never collides with column names, `VARCHAR(32)`, or `PK`/`FK`/`UQ` pills.
> 6. **Add Interactive C4 Drill-Down Breadcrumb Bar (`ArchitectWorkbenchShell.tsx`, `architectMapEngine.ts`)**:
>    - Double-clicking an `API Gateway` / container node drills down (`L1 Context -> L2 Container -> L3 Component`). Add a persistent clickable top-canvas **C4 Breadcrumb Trail** (`System Architecture › API Gateway › Auth Handler`) + `Esc` step-up shortcut and `"Up 1 Level"` button so navigation feels as crisp as IcePanel.
>
> ### 2. Missing Features & Subfeatures vs. Eraser.io & dbdiagram.io (Implement All)
> 1. **Hover Column Lineage Highlighting**: Hovering any `PK` or `FK` column row highlights that column, its connected FK/PK arrows, and the referenced remote column across the entire diagram while dimming unrelated columns.
> 2. **Schema Version Diff & SQL `ALTER TABLE` Migration Generator (`sceneDiff.ts` + `ArchitectDslPanel.tsx`)**:
>    - Add a **`Diff / Migrate`** workflow comparing two saved Schema snapshots (or current canvas vs. pasted SQL DDL) and generating non-destructive PostgreSQL `ALTER TABLE ... ADD COLUMN / ADD CONSTRAINT` SQL statements.
> 3. **DBML Namespaces, Enums & Composite Keys**: Support `Table auth.users`, `Enum order_status { ... }`, and `[pk]` on composite keys (`(order_id, product_id)`) in both DSL parser and visual ERD tables.
> 4. **Clean 8-Tab Split Pane Navigation (`ArchitectDslPanel.tsx`)**: Group code/inspection tabs cleanly (`Spec & SQL`: DSL, SQL, Prisma, Drizzle, DBML | `Infra & Ops`: Terraform, Drift, BOM, Dict) or add compact scrollable overflow chevrons so all tabs stay discoverable without squinting at `1280×800`.
>
> ### 3. UI/UX & Dark Mode Polish
> - Keep `var(--velum-on-accent)` across all active peach `--velum-accent` (`#f3c9b6`) tabs, export buttons, and modal CTAs (`12.8:1` contrast already verified; maintain zero regressions across new Diff/Breadcrumb bars).
> - Ensure `Fit to Screen (Shift+1)` centers the full diagram nicely on initial `/app/architect` boot without clipping `PostgreSQL 16` or right-side nodes at `1280×800`.
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`schemaEngine.test.ts`): verify nullable FK generates `@relation` with optional `?` model reference (`Prisma`), `Private Subnet` inside `VPC` emits `aws_subnet` with `vpc_id`, and `1:N` places Crow's Foot on `orders.userId`.
> - Live Playwright Verification:
>   1. Paste SQL DDL with nullable FK + `CREATE TABLE orders ... REFERENCES users(id)` → inspect visual Crow's Foot on `orders.userId` (NOT `users.id`), click arrow directly on canvas to toggle cardinality, export Prisma (`npx prisma` valid syntax) and `main.tf` (`aws_subnet` verified).
>   2. Double-click `API Gateway` container → confirm breadcrumb renders `L1 › API Gateway` and clicking `L1` steps cleanly back up.
>   3. Apply `#pci` tag -> verify zero overlap against `VARCHAR(32)` in Light & Dark modes.
