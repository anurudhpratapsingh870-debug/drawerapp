# Studio 7: Calque Atlas — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/app/atlas`, `/atlas`
- **Benchmarked Competitors**: **Spotify Backstage** & **IcePanel**
- **Runbook Coverage**: 10 Core Methods + Studio 7 SRE Topology Merge Verification
- **Verification**: Live Playwright (`1280×800`, `1440×900`, `900×800`, Light & Dark), `verify_round2_fixes.mjs`, `sweep_part3_brutal_clickflows.mjs`, `npx tsx --test src/utils/atlasEngine.test.ts`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard (Post-Studio-7 Merge)

In Round-1, Calque Atlas (`7 FAIL`) lacked SRE Topology & Service Catalog features entirely. After merging **Studio 7 (`AtlasTopologyCanvas.tsx`, `AtlasNodeSidecar.tsx`, `AtlasStudioApp.tsx`, `atlas-service-topology` engine, SLA pill renderer)** into `main`, Atlas transformed cleanly into a hybrid Strategy + SRE Architecture tool (`Topology 8` view):

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **7.1** | Service Catalog Definition (`Tier-1`, Lang, Team) | FAIL | **PASS** | `AtlasNodeSidecar` edits Service Name, Criticality Tier (`Tier-1/2/3`), Language (`Go/Node/Python/Rust/Postgres/Redis/TypeScript`), and Owning Team cleanly on the `atlas-service-topology` starter. |
| **7.2** | Attachable SLA Metric Pills (`p99 · 99.99%`) | FAIL | **PASS** | SLA Metric Pills dock cleanly onto Topology cards and canvas previews (`isSlaMetricBreached` + red alert color treatment in `signatureCanvasRenderer.ts` when p99 breaches SLA threshold). |
| **7.3** | Telemetry Health Aura (`Healthy` / `Degraded` / `Outage`) | FAIL | **PASS** | Toggling `atlas-service-health-select` to `outage` shifts node border to crimson and activates pulsing radar aura badges (`outageAuraCount: 7` verified live in `sweep_part3_brutal_clickflows`). |
| **7.4** | Microservice Dependency Tracing (`Trace Deps`) | FAIL | **PASS** | `traceServiceDependencies` spotlights upstream callers (blue) and downstream dependencies cleanly with banner summary counts. |
| **7.5** | VPC Network Boundaries (`VPC` Grouping + Drag) | FAIL | **PASS** | `vpcBoundary` containers enclose grouped services and drag-reposition all grouped children cleanly in sync (`vpcMovedNode: true` verified live). |
| **7.6** | Failure Blast-Radius Simulation | FAIL | **PASS (Verified Fix)** | Selecting a node (`Redis` / API) and clicking `Simulate Blast Radius` (or setting `outage`) displays impacted upstream callers and SLAs at risk. **Fixed in this pass**: `Clear Spotlight` now dismisses the auto-triggered `Failure Blast Radius` banner cleanly even when an `outage` node remains in outage (`blastVisibleBefore: true`, `blastVisibleAfter: false`). |
| **7.7** | Multi-Cloud Tag Switcher (`AWS` / `GCP` / `On-Prem`) | FAIL | **PASS** | Cloud filter pills filter hybrid cloud topology boundaries and infer cloud providers via `inferNodeCloudProvider`. |
| **7.8** | Catalog Search & Tech Filter (`"Postgres"`) | PARTIAL | **PASS** | Keyword search dims unrelated services and displays an explicit `0`-match empty state banner (`atlas-search-empty-state`) with one-click reset when no services match. |
| **7.9** | Service Runbook Drawer (`Runbook`, `On-Call`, `Repo`) | FAIL | **PASS** | `AtlasNodeSidecar` exposes Runbook URL, On-Call Rotation schedule, and Repository links directly in the service inspector. |
| **7.10** | Cross-Studio Promotion to Deck (`Promote to Deck`) | PARTIAL | **PASS** | Executive topology deck promotion compiles cleanly (`Bridge` tested; `Table 5` and `Matrix 7` headers also confirmed `underSidecar: false` across all columns). |

---

## 2. Brutal Competitive Benchmark (vs. Spotify Backstage & IcePanel)

| Dimension | Calque Atlas | Spotify Backstage | IcePanel | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **8.4** | 7.9 | 9.0 | Crisp visual SRE cards, clean VPC dashed zones, and zero sidecar overlap (`Table 5`, `Matrix 7`, and `Topology 8` verified unclipped at `1280px`). Visual polish now surpasses Backstage's dry table lists and rivals IcePanel. |
| **Functional Reliability (1–10)** | **8.6** | 8.7 | 8.8 | All 10 Atlas SRE methods verified end-to-end (`atlasEngine.test.ts` + live Playwright). VPC group drag, `Clear Spotlight` dismissal, and `Pitch` `[[WikiLinks]]` work reliably with zero console/page errors. |
| **Feature Maturity (1–10)** | **8.7** | 9.2 | 8.9 | Unique 8-lens suite combining C4-style VPC Topology + SLA health auras + Blast Radius + Decision Matrix + Strategy Tree, though Backstage's live CI/CD plugin ecosystem is naturally broader. |
| **Design Polish (1–10)** | **8.2** | 7.6 | 9.1 | **Fixed in this pass**: Tightened `computeTopologyLayout` width (`cardW=220`, `maxCardRight=924 <= sidecarLeft=940`) so right-column cards no longer clip `30px` behind the sidecar, and widened `atlas-title` (`titleW: 121`) so titles don't squash to `"Mi..."`. |

---

## 3. Small UI, UX & Clickflow Defects Found & Fixed

1. **[FIXED in this pass — `atlasEngine.ts`] Topology Cards Clipped Behind Right Sidecar at `1280×800`**: `computeTopologyLayout` (`cardW=248`, `colGap=38`, `baseWidth=960`) pushed 3rd-column cards behind the `340px` right inspector. Reduced to `cardW=220`, `colGap=24`, `stagePadX=28`, `baseWidth=820` -> verified live (`maxCardRight: 924`, `sidecarLeft: 940`).
2. **[FIXED in this pass — `AtlasTopologyCanvas.tsx`] `Clear Spotlight` Failed to Dismiss Auto-Triggered Outage Banner**: Added `blastDismissed` state tracking resets on new `blastSourceId`/`explicitOutageNode?.id` -> verified live (`blastVisibleBefore: true`, `blastVisibleAfter: false`).
3. **[FIXED in this pass — `AtlasStudioApp.tsx`] Topbar Title Squashed to `"Mi..."` at `1280px`**: Protected header input minimum width (`min-w-[110px] w-36 xl:w-48`) and hid tab key hints `<2xl` -> verified live (`titleW: 121`).
4. **[P2 — Minor Polish] SLA Pill Threshold Configuration UI**: Threshold breach detection is parsed automatically from SLA text (`p99` / `ms` / `%`) rather than exposing separate numeric target inputs per card.
