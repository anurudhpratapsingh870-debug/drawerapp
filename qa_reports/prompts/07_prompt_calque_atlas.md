# Master Engineering Prompt — Studio 7: Calque Atlas (`/app/atlas`)
**Target Competitor Benchmark**: **Spotify Backstage** & **IcePanel**  
**Primary Files**:  
- `src/components/atlas/AtlasStudioApp.tsx`, `src/components/atlas/AtlasTopologyCanvas.tsx`, `src/components/atlas/AtlasNodeSidecar.tsx`  
- `src/components/atlas/AtlasSpatialCanvas.tsx`, `src/components/atlas/AtlasDecisionMatrixView.tsx`, `src/components/atlas/AtlasOutlineView.tsx`, `src/components/atlas/AtlasTreeMatrixView.tsx`, `src/components/atlas/AtlasExperienceOverlays.tsx`  
- `src/utils/atlasEngine.ts`, `src/utils/signatureCanvasRenderer.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Elevate **Calque Atlas (`/app/atlas`)** — which now has working `Topology 8` SRE cards, VPC zone dragging, SLA pills, Outage Radar Aura, Dependency Trace, `Clear Spotlight`, and clean `1280×800` clearance — from a dual Strategy + SRE tool into a cohesive, flagship **Spotify Backstage + IcePanel** Service Catalog & Topology platform.
>
> ### 1. Exact UX & Functional Refinements to Fix
> 1. **Unify Entry Mental Model (`Topology 8` SRE Mode vs. Mind Map Chrome in `AtlasStudioApp.tsx`)**:
>    - **Problem**: When opening an SRE Topology map (`/app/atlas`), the top bar still emphasizes mind-mapping verbs (`+ Branch`, `Depth L1 / L2 / All`, `Mind 1`, `Logic 2`, `Org 3`), which makes first-time SRE users feel they opened a Mind Mapper until discovering tab `8 Topology`.
>    - **Required Fix**: Make the primary CTA and labels context-aware when `atlasState.viewMode === 'topology'` (or SRE template active):
>      - Primary CTA reads **`+ Add Service`** (instead of `+ Add Branch`); sub-bar shows Cloud Filter (`All / AWS / GCP / On-Prem`), Tier Filter (`Tier-1 / Tier-2 / Tier-3`), and Health Summary counters (`6 Healthy · 1 Degraded · 1 Outage`) cleanly right in the sub-bar!
>      - When loading `atlas-service-topology` starter or migrating from Architecture Schema/Flow, default `viewMode` straight into **`topology`** (`Topology 8`).
> 2. **Upgrade Explicit Numeric SLA Threshold Configuration (`AtlasNodeSidecar.tsx`, `atlasEngine.ts`)**:
>    - **Problem**: `isSlaMetricBreached` currently infers breaches by parsing freeform text strings (`"p99: 42ms · 99.99%"`). Unconventional strings like `"latency ~300"` fail breach detection silently.
>    - **Required Fix**: Add structured inspector inputs in `AtlasNodeSidecar.tsx` (`Observed p99 (ms)`, `Target SLO p99 (ms)`, `Availability (%)`, `Target SLO (%)`) that auto-format the docked SLA Metric Pill AND drive deterministic visual breach highlighting (`crimson` border + breach badge when `observed > target`).
> 3. **Preserve Clean Spacing & Zero Overlap Across All 8 Views at `1280×800` & `900×800`**:
>    - Keep verified `cardW = 220` topology clearance (`maxCardRight <= sidecarLeft`) even when adding 4–5 columns via horizontal pan/scroll wrapper inside `AtlasTopologyCanvas` + interactive Zoom (`- / 100% / + / Fit`) inside `Topology 8` (currently missing pan/zoom controls directly on the topology stage compared to `SpatialCanvas`).
>
> ### 2. Missing Features & Subfeatures vs. Spotify Backstage & IcePanel (Implement All)
> 1. **Spotify Backstage `catalog-info.yaml` Import / Export (`atlasEngine.ts`, Export/Import Modal)**:
>    - Support pasting or uploading standard Backstage `catalog-info.yaml` (`kind: Component`, `spec.type: service`, `spec.lifecycle: production`, `spec.owner`, `spec.dependsOn`, `metadata.annotations`) to spawn services + dependencies in `Topology 8`, plus 1-click **"Export catalog-info.yaml"**!
> 2. **Production Readiness / Service Maturity Scorecards (`AtlasStudioApp.tsx`, `AtlasNodeSidecar.tsx`)**:
>    - Compute a real **SRE Readiness Score (`0–100%`)** per service and workspace (`+25% Tier assigned`, `+25% On-Call & Runbook URL present`, `+25% SLA Target defined`, `+25% Repo URL & VPC assigned`), surfacing Bronze / Silver / Gold readiness badges right on cards & `Table 5`.
> 3. **IcePanel-Style Packet Flow Walkthroughs Inside `Topology 8` (`AtlasTopologyCanvas.tsx`)**:
>    - Add interactive animated **Traffic Flow Stories** right inside `Topology 8` (e.g., `"Checkout Request Path: API GW -> Auth -> Billing -> Postgres Primary"` with Next/Prev/Play stepping and glowing sequence labels `1`, `2`, `3` along dependency edges).
> 4. **C4 Internal Component Drill-Down Within Topology Containers**:
>    - Allow grouping internal queues/workers inside a Tier-1 Service card with expand/drill capability (`L2 -> L3`) directly inside Topology view without switching out to Mind Map tabs.
> 5. **Live Webhook / Mock Prometheus / Datadog Endpoint Pull (`AtlasNodeSidecar.tsx`)**:
>    - Add optional `"Sync Telemetry JSON"` endpoint / paste tester updating live `p99`, error rate %, and `Healthy/Degraded/Outage` states dynamically across multiple services at once.
>
> ### 3. UI/UX & Dark Mode Standards
> - Ensure all `Topology 8` VPC boundary boxes, dependency trace blue halos, outage crimson radar auras, and SLA breach pills render cleanly in Dark Mode (`#0e0e10` canvas, high-contrast card text, zero clipping behind the `340px` right sidecar).
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`atlasEngine.test.ts`): `catalog-info.yaml` round-trip parser/exporter, structured SLO threshold breach evaluation (`observedP99 > targetP99`), and SRE Readiness Scorecard math.
> - Live Playwright Verification:
>   1. Open `/app/atlas` -> switch to `Topology 8` -> verify header CTA adapts to `+ Add Service`, title (`>= 110px` wide) doesn't squash, and all cards stay left of sidecar (`maxCardRight <= sidecarLeft`) at `1280×800`.
>   2. Edit structured SLO `Observed p99 = 320ms` vs `Target = 100ms` -> verify SLA pill turns crimson breach state immediately -> toggle `Outage` -> test `Clear Spotlight` dismisses banner cleanly.
>   3. Import sample `catalog-info.yaml` -> confirm services + dependencies spawn in VPC groups with Readiness Scorecard badges -> test Traffic Flow Next/Prev stepping.
