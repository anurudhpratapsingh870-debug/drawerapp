# V2 Master Engineering Prompt — Studio 7: Calque Atlas (`/app/atlas`)
**Target Competitor Benchmark**: **Spotify Backstage** & **IcePanel**  
**Primary Files**:  
- `src/components/atlas/AtlasStudioApp.tsx`, `src/components/atlas/AtlasTopologyCanvas.tsx`, `src/components/atlas/AtlasNodeSidecar.tsx`  
- `src/components/atlas/AtlasSpatialCanvas.tsx`, `src/components/atlas/AtlasDecisionMatrixView.tsx`, `src/components/atlas/AtlasOutlineView.tsx`, `src/components/atlas/AtlasTreeMatrixView.tsx`, `src/components/atlas/AtlasExperienceOverlays.tsx`  
- `src/utils/atlasEngine.ts`, `src/utils/signatureCanvasRenderer.ts`, `src/utils/crossAppBridgeEngine.ts`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Upgrade **Calque Atlas (`/app/atlas`)** — keeping all recently merged & verified `Topology 8` capabilities (SRE fields, SLA breach pills, Outage Radar Aura, Dependency Trace, VPC group drag, `Clear Spotlight` dismissal, and `cardW=220` sidecar clearance at `1280×800`) — into a unified, world-class **Spotify Backstage + IcePanel** Service Catalog & Live Architecture Explorer. Execute strictly across **Phase A → Phase D**.
>
> ---
>
> ## PHASE A: Verified UX Reworks & Micro-UI Polish
>
> ### A1. Contextual Framing & Numeric Precision to Fix
> 1. **Fix Split Mind-Map vs. SRE Catalog Onboarding Identity (`AtlasStudioApp.tsx`)**:
>    - **Root UX Friction**: On load, the header CTA says **`+ Add Branch`**, sub-bar says **`Depth L1/L2/All`**, and views `1–7` read like a Mind Mapper—hiding Atlas's true SRE Service Catalog (`Topology 8`).
>    - **Exact Fix**:
>      - When an SRE Topology template (`atlas-service-topology` or boards imported from Schema/Cloud Scanner) opens, default `viewMode` directly to **`topology`** (`Topology 8`) cleanly!
>      - In `topology` mode, dynamically adapt chrome copy: CTA reads **`+ Add Service`**, sub-bar shows **Cloud Switcher (`All / AWS / GCP / On-Prem`)**, **Tier Filter (`All / Tier-1 / Tier-2`)**, **Environment Switcher (`Prod / Staging / Dev`)**, and live **Health Counter Pill (`6 Healthy · 1 Degraded · 1 Outage`)**!
> 2. **Upgrade Freeform SLA String Parsing to Structured Numeric Threshold Inputs (`AtlasNodeSidecar.tsx`, `atlasEngine.ts`)**:
>    - **Root Limitation**: `isSlaMetricBreached` currently parses heuristic strings (`"p99: 42ms · 99.99%"`), missing custom text like `"latency ~300"`.
>    - **Exact Fix**: Expose clean structured fields right inside `AtlasNodeSidecar`: **`Observed p99 (ms)`**, **`Target SLO p99 (ms)`**, **`Availability (%)`**, and **`Target Uptime (%)`**. Sync edits into the docked SLA pill (`p99: 310ms > 100ms SLO · BREACH`) and evaluate red breach alerts deterministically (`observedP99 > targetP99 || uptime < targetUptime`).
> 3. **Add Native Zoom / Pan / Fit Controls Directly on `Topology 8` (`AtlasTopologyCanvas.tsx`)**:
>    - Add smooth mouse-wheel/drag pan + `- / 100% / + / Fit View (Shift+1)` bottom-left controls directly inside `AtlasTopologyCanvas` (preserving `maxCardRight <= sidecarLeft` at default `1280×800` while letting 15+ node topologies scale comfortably!).
>
> ### A2. Small-UI Details & Micro-Interactions ("IcePanel Polish")
> - **Search Match Auto-Center & Flash (`Cmd+F` / Search Box)**: Typing `"Postgres"` dims unrelated services cleanly *and* adds a `"Focus Match"` / click-to-pan jump flashing a crisp ring around matching cards (`0`-match banner stays cleanly dismissible).
> - **Right-Click Card Menu**: Right-clicking a Service card offers `Trace Dependencies`, `Simulate Blast Radius`, `Add Downstream Service`, `Toggle Healthy/Degraded/Outage`, `Copy Runbook Link`, `Delete Service`.
> - **Clickable Runbook & Repo Verification Badges**: Render crisp external-link icons + URL validation (`http/https` check preventing `javascript:` XSS) on Runbook, On-Call, and Repo fields in `AtlasNodeSidecar`.
> - **Undo Toast & Empty Topology State**: Deleting a service or detaching from a VPC shows a bottom Undo toast; empty topology boards offer a 1-click **"Load Production SRE Starter"** card.
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (Backstage + IcePanel)
> 1. **Spotify Backstage `catalog-info.yaml` Importer & Exporter (`atlasEngine.ts`, Export/Import Modal)**:
>    - Parse standard Backstage YAML entities (`apiVersion: backstage.io/v1alpha1`, `kind: Component / API / Resource`, `spec.type`, `spec.lifecycle`, `spec.owner`, `spec.dependsOn`, `metadata.annotations`) into `Topology 8` cards + dependency edges AND export any Atlas graph cleanly back to `catalog-info.yaml`!
> 2. **Production Readiness / Service Maturity Scorecards (`AtlasStudioApp.tsx`, `AtlasNodeSidecar.tsx`)**:
>    - Compute deterministic **SRE Readiness % (`0–100%`)** per service (`+20% Criticality Tier`, `+20% Runbook URL`, `+20% On-Call Schedule`, `+20% Numeric SLO Target`, `+20% Repo URL & VPC Boundary`), showing Gold/Silver/Bronze readiness pills on cards and team rollup stats in `Table 5`.
> 3. **Circular Dependency Detector & Team Cost/Risk Rollup View (`atlasEngine.ts`, `AtlasTopologyCanvas.tsx`)**:
>    - Detect circular runtime calls (`Service A → Service B → Service A`), highlighting cycle edges in amber with warning banner, and show per-**Owning Team** card rollup (`Checkout Squad: 3 Services · 1 Outage · $940/mo`).
> 4. **IcePanel Interactive Packet Flow Stories Inside `Topology 8` (`AtlasTopologyCanvas.tsx`)**:
>    - Author & play multi-step animated request journeys (`Step 1: API GW → Step 2: Auth Service → Step 3: Billing → Step 4: Postgres`) directly across `Topology 8` nodes with Play / Step Forward / Step Back / Reset controls and glowing edge step pills `1`, `2`, `3`.
> 5. **Telemetry JSON Snapshot Ingestor**: Paste/fetch JSON service metrics (`[{ id, p99Ms, errorRate, status }]`) inside `Topology 8` to update multiple services' Health Auras and SLA pills simultaneously!
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Cross-Suite Incident Review Pack (`Topology 8 → Deck / Plan`, `crossAppBridgeEngine.ts`)**:
>   - When simulating a **Redis Blast Radius** or toggling a service to **Outage**, offer a 1-click **"Create Incident Deck + Remediation Tasks →"** CTA directly inside the Blast Radius banner that opens a live Executive Postmortem Slide in **Calque Deck** *and* seeds P0 remediation items in **Calque Plan**!
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests (`atlasEngine.test.ts`)**: Backstage `catalog-info.yaml` bidirectional round-trip, structured `observedP99 > targetP99` breach checks, circular dependency detection, and Readiness Scorecard % math.
> - **Playwright E2E Checklist (`http://localhost:3000/app/atlas`)**:
>   1. Open `Topology 8` at `1280×800` → verify `+ Add Service` header, readable title (`>= 110px`), zero clipping under sidecar (`maxCardRight <= sidecarLeft`), and working zoom/pan controls.
>   2. Set structured `Observed p99 = 350` vs `Target SLO = 100` → confirm red SLA breach pill immediately → toggle `Outage` → verify Blast Radius banner + `Clear Spotlight` dismissal.
>   3. Import Backstage `catalog-info.yaml` → verify services + dependencies + Readiness badges spawn → run Traffic Flow stepping (`1 → 2 → 3`).
>   4. Test `Table 5`, `Matrix 7`, and Dark Mode (`0` clipping, `0` console errors).
