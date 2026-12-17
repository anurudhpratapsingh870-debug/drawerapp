# V3 Competitor Pixel, Typography & Usability Audit — Studio 3: Calque Schema (`/app/architect`)

**3 Live Benchmarks Audited**:
1. **dbdiagram.io** (`https://dbdiagram.io/d` — DBML ERD specialist, `1326×946`)
2. **Mermaid Live** (`https://mermaid.live` — Open dual-pane code+SVG, Light & Dark, `1326×946`)
3. **Eraser.io** (`https://app.eraser.io` — Infinite canvas + slide-out dark CodeMirror, `1532×946`)

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **dbdiagram.io** | **Mermaid Live** | **Eraser.io** | **Calque Schema Baseline & `V3` Target** |
| :--- | :--- | :--- | :--- | :--- |
| **Top Header Height** | **`52px`** | **`80px`** (below banner) | **`47px`** | Currently ~`43–56px`. Lock crisp **`48px` header**, `28px` secondary pills (`h-7`, `radius: 6px`) |
| **Document / Split Switcher** | Fixed left DBML + right Canvas (`4px` gap) | Accordion left + SVG right (`5px` gap) | **`245×30px` segmented pill** (`Document 81×28 \| Both 80×28 \| Canvas 80×28`) | Keep Eraser-style `28px` segmented mode toggle (`Doc \| Split \| Canvas`, `radius: 6px`) cleanly centered |
| **Code Editor Width & Font** | Monaco `vs-dark`, **`426px`** wide, `Droid Sans Mono`, **`19px` line-height** | Monaco `vs` / `vs-dark`, **`382px`** wide, **`19px` line-height** | CodeMirror 6 dark, **`429px`** dockable right pane (`389px` inner), `JetBrains Mono`, **`24px` line-height** | Calque `ArchitectDslPanel` should preserve `400–428px` resizable split + **`19–22px` crisp line-height** with JetBrains Mono |
| **Diagram Canvas Font** | `Open Sans`, `Roboto` | `Arimo / Arial`, **`14px`** SVG text | `Inter var`, `Nimbus Sans`, **`Virgil v2`** (sketchy toggle!) | Expose crisp sans (`Inter`) + `Virgil` toggle (`Sketchy vs Clean`) cleanly |
| **Table Header & Row Sizing** | Canvas blue header bar, inline `PK` key icon + muted `NN` badge next to type | SVG nodes (`CUSTOMER` `119×170`, row height **`42.4px`** scaled, 3-col: `type \| name \| PK/FK`) | Colored `1–2px` border + header w/ icon + 2-col row (`name` left, `type pk` right) + **`2px` cyan highlight** | Fix `#pci` chip colliding with `VARCHAR(32)` by allocating dedicated header tag strip + clean **`32–36px` row height** (`PK`/`FK`/`UQ` badge gutter) |
| **Connector Stroke & Glow** | Blue hover/click path illumination (`1` ↔ `0..*` + handles) | **`2px` SVG path** + **`rx=6`, `24px` high label pills** + Crow's Foot `<marker>` (`r=6` circle) + pink selection glow | Rounded orthogonal step-connectors (`1 / *` or Crow's Foot) | Make connectors **clickable** (`10px` hit tolerance), highlight full path + columns in accent blue on hover/click, and fix **Crow's Foot direction on FK side**! |
| **Error Handling UX** | Inline Monaco red squiggle + bottom-right floating **`'1 error'`** pill → Problems drawer (`13:3`) | **Preserves last valid SVG diagram** on canvas while editing broken line + bottom trace bar | `!` amber gutter icons + wavy underlines | Adopt **Mermaid's preserved last valid diagram** (never blank canvas mid-type!) + **dbdiagram's clickable `'1 error'` pill jumping to line `N`** |
| **Canvas Grid & Dark Mode** | `#fafafa/#ffffff` Light canvas + dot grid toggle + `198×138px` minimap; `300px` View Filter | Light + Full **Dark Mode** (`#13141f` bg, `#23254a` node fill, `#2dd4bf` border, dot grid) | `#ffffff` canvas + right dark CodeMirror panel; `40×40`/`16` icons | Keep Calque's Dark Mode (`#0e0e10` canvas, `#141416` surface, `#f3c9b6` peach accent with `#0a0a0b` ink) + add dbdiagram `198×138` minimap toggle |

---

## 2. Exact Usability & Feature Upgrades to Make Schema Best-in-World

1. **Zero-Friction Clickflow on FK→PK Tracing (`dbdiagram` + `Mermaid` Combined)**:
   - Hovering or clicking any `PK` / `FK` row OR relationship arrow turns that column, connected edge, and remote endpoint row vibrant `#3182ed` / `#f3c9b6`, and scrolls/highlights the matching DSL line (`Mermaid Link to Source` pattern!).
2. **Direct Canvas Connector Selection (`Eraser` Context Pill)**:
   - Clicking an arrow pops a compact `200×30px` bottom floating pill (`1:1`, `1:N`, `N:1`, `N:M`, `Nullable`, `Elbow/Straight`, `Label`) synced bidirectionally back to DSL.
3. **Resilient Compiler Error Handling**:
   - While typing unfinished braces (`users {`), keep the last valid ERD tables rendered cleanly on canvas and show a clickable floating **`1 Syntax Error (Line 13)`** badge instead of breaking the canvas.
4. **C4 Drill-Down Breadcrumb + Clean 8-Tab Architecture (`Eraser` simplicity)**:
   - Collapse 8 cramped left tabs into 2 crisp tab groups (`Schema: DSL / SQL / Prisma / Drizzle / DBML` and `Infra: Terraform / Drift / BOM / Dict`), plus render top-canvas **C4 Breadcrumbs (`System › API Gateway › Auth Worker`)**.
5. **Fix Codegen Bugs**: Fix backward `users.id > orders.userId` Crow's Foot direction, nullable Prisma `@relation?`, `Private Subnet` → `aws_subnet` in `main.tf`, and add `ALTER TABLE` SQL Migration Diff generator + `INDEX` / `CASCADE` support.

---

## 3. Saved Competitor Screenshots
- **dbdiagram.io**: `C:\Users\dextop\.gemini\antigravity\brain\043ceb37-f2f2-4a98-88b7-07428e56eead\browser_sandbox\screenshots\step_6.png`, `step_12_shot_1.png`, `step_12_shot_2.png`, `step_12_shot_3.png`, `step_16_shot_1.png`, `step_16_shot_2.png`, `step_16_shot_4.png`, `step_20_shot_1.png`, `step_20_shot_2.png`
- **Mermaid Live**: `...\step_25_shot_2.png`, `step_25_shot_3.png`, `step_27_shot_1.png`, `step_27_shot_2.png`, `step_30_shot_1.png`, `step_35.png`, `step_37_shot_1.png`, `step_39_shot_1.png`
- **Eraser.io**: `...\step_47.png`, `step_51.png`, `step_53.png`, `step_55.png`, `step_57_shot_3.png`, `step_63_shot_2.png`, `step_65_shot_1.png`, `step_85_shot_1.png`
