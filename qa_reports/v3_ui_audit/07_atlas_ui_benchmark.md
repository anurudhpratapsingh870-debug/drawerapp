# V3 Competitor Pixel, Typography & Usability Audit — Studio 7: Calque Atlas (`/app/atlas`)

**3 Live Benchmarks Audited**:
1. **Spotify Backstage** (`https://demo.backstage.io` — Service Catalog, Entity Overview, Relations Graph, Docs, APIs, Dark/Light)
2. **IcePanel** (`https://icepanel.io` + live interactive `https://s.icepanel.io/...` — C4 Model, `318px` Inspector, Flows, Model Objects, Dependencies)
3. **D2 Playground** (`https://play.d2lang.com` — Declarative C4 containers + `sql_table` + Layout Engines + 19 Themes)

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **Backstage (`demo.backstage.io`)** | **IcePanel (`s.icepanel.io`)** | **D2 Playground** | **Calque Atlas Baseline & `V3` Target** |
| :--- | :--- | :--- | :--- | :--- |
| **UI Font Stack** | `Helvetica Neue, Roboto, Arial` (`14px` btn, `13px` chip, `h1 54px`) | **`IBM Plex Sans`** + `ui-monospace` | Sans + Monospace Monaco | Standardize crisp `Inter` (`12px` labels, `11px` mono metrics/SLO) |
| **Left Navigation Rail** | **`224px`** dark sidebar + `195px` filter rail | **`219px`** wide (`Landscape / Objects / Deps`) | `720px` Monaco DSL left split + `12px` splitter | Keep compact contextual left nav (`196–216px` collapsible) or top mode strip |
| **Right Inspector Drawer** | `2:1` Entity Grid (`829px` Relations \| `415px` About) | **`318×712px`** floating right drawer (`Details \| Connections` **`24px`** tabs) | None (DSL-driven inspector) | Match Calque's **`340px`** sidecar clean height/tabs (`Details \| Deps \| SLOs`, `24–28px` segmented tabs) |
| **Toolbar Button Heights** | Search **`32px`**, `+ Create` **`32px` (`#1F5493`, `radius: 4px`)**, Sub-nav **`36px`** | Top pills uniform **`32px`** (`Diagrams`, `Flows`, `Filter`, `Ctrl+K`, `All domains`), bottom zoom **`20×20px`** | Uniform **`40px`** toolbar (`Layout`, `Compile`, `Theme`, `Export`) | Lock Calque `AtlasStudioApp` header/sub-bar buttons to crisp **`28–32px`** (`radius: 6–8px`) |
| **Catalog Table Row Height** | `66.5px` comfortable MUI rows | **`36px` dense power-user rows** (`[System]`, `Domain`, `Connections`, `In diagrams` warn) | N/A | Offer **`Compact 36px` / `Comfortable 52px`** toggle in `Table 5` with coverage/SLA warning pills! |
| **Tag & Tech Chip Sizing** | Small **`20px`**, Standard `32px`, `radius: 16px`, `#e0e0e0` | Ultra-compact **`16px` chips** + `+1` overflow counter | `rx: 4` wash pills behind edge labels | Tighten inspector chips (`Tech`, `Tags`, `Owner`) to **`18–20px`** compact pills with `+N` overflow badge |
| **Container & Node Visuals** | Flat Graph nodes (`#4B76A8` / `#ff4081`, Dark `#AFD3FF` / `#FF9FC1`, D3 `1.3px` `curveMonotoneX`) | C4 nested containers with inline drill-down icon + `In X diagrams` / `In Y flows` badge | `rx: 10` Containers (`#E3E9FD` / `#585B70` dark), `rx: 6` Nodes (`#EDF0FD`), `sql_table` headers | Adopt **IcePanel's inline C4 container drill-down + D2's crisp `rx: 10` VPC vs `rx: 6` Service cards + `#0a0a0b` / `#ffffff` Light & `#141416` Dark polish** |
| **Elevation / Shadows** | MUI `MuiPaper-elevation1` | Soft multi-stop SaaS shadows (`--box-shadow-sm: 0 2px 4px -2px rgba(0,0,0,.06)...`) | Clean border contrast (`1px`–`1.5px`) | Use IcePanel-style light shadow hierarchy (`--box-shadow-sm` on floating controls & sidecar) |

---

## 2. Exact Usability & Feature Upgrades to Make Calque Atlas Best-in-World

1. **IcePanel Context Continuity (`Details | Connections` + Top-Left Breadcrumb)**:
   - Top-left floating bar inside `Topology 8` (`Home › Back/Forward › Context › Payment Cluster`) enables instant spatial C4 drill-down without leaving Topology view.
   - `AtlasNodeSidecar` adds a **`Connections`** tab (`Incoming Dependencies (N) | Focus Service | Outgoing Dependencies (M)`) + `"Trace Deps"` & `"Simulate Blast Radius"` buttons cleanly separated from `Details` / `SLO` metadata.
2. **Backstage `2:1` Service Readiness & `catalog-info.yaml` Parity**:
   - Compute Service Maturity Scorecard (`Tier`, `Owner`, `Runbook URL`, `On-Call`, `Numeric SLO`) directly on cards and `Table 5`, flagging orphaned services (`In 0 diagrams / Missing Runbook`) with crisp IcePanel amber warning icons.
   - Support full Backstage **`catalog-info.yaml`** paste/import/export.
3. **Structured Numeric SLO Thresholds & Context-Aware SRE Topbar**:
   - Default SRE boards directly into **`Topology 8`** with context-aware **`+ Add Service`** (not `+ Branch`) and **Cloud / Tier / Health counters** in the sub-bar.
   - Replace freeform regex SLA text parsing with explicit `Observed p99 (ms)` / `Target p99 (ms)` / `Uptime %` fields + native Zoom/Pan/Fit bar directly inside `Topology 8`.
4. **Interactive Packet Flow Walkthroughs (`IcePanel Flows` Pattern)**:
   - Play animated multi-step service calls (`1 -> 2 -> 3`) right over `Topology 8` with glowing sequence tags & clean `rx: 4` edge label wash pills (D2 style, zero label/edge collision).

---

## 3. Saved Competitor Screenshots
- **Backstage (`demo.backstage.io`)**: `C:\Users\dextop\.gemini\antigravity\brain\a27ecc75-375f-4aeb-8cb2-9c79f21cd138\browser_sandbox\screenshots\step_6.png`, `step_8.png`, `step_12.png`, `step_14.png`, `step_18.png`, `step_22.png`, `step_24.png`
- **IcePanel (`icepanel.io` & `s.icepanel.io`)**: `...\step_28.png`, `step_39_shot_1.png`, `step_43.png`, `step_48.png`, `step_50_shot_2.png`, `step_52.png`, `step_52_shot_1.png`, `step_52_shot_2.png`, `step_60_shot_1.png`, `step_60_shot_2.png`, `step_63.png`, `step_65_shot_1.png`
- **D2 Playground (`play.d2lang.com`)**: `...\step_68.png`, `step_80_shot_1.png`, `step_87.png`
