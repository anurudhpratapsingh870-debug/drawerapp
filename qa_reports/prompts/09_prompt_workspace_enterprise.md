# Master Engineering Prompt — Studio 9: Workspace & Enterprise Platform (`/workspace`, `/embed/:sceneId`)
**Target Competitor Benchmark**: **Notion Enterprise** & **Miro Enterprise**  
**Primary Files**:  
- `src/App.tsx`, `src/components/WorkspaceDashboard.tsx`, `src/components/workspace/WorkspaceTeamPlanView.tsx`  
- `src/components/workspace/WorkspaceShareModal.tsx`, `src/components/workspace/NotificationInboxDrawer.tsx`, `src/components/workspace/WorkspaceConnectorsPanel.tsx`, `src/components/workspace/CrossAppPromoteModal.tsx`  
- `src/components/modals/CloudScannerModal.tsx`, `src/components/modals/EraserbotGitSyncModal.tsx`  
- `src/components/embed/InteractiveEmbedViewer.tsx`, `src/components/LocalVaultPanel.tsx`  
- `server.ts`, `src/utils/serverGovernanceStore.ts`, `src/utils/serverAtomicWrite.ts`, `src/utils/workspaceGovernanceEngine.ts`, `src/utils/projectSpacesEngine.ts`, `src/utils/cloudScannerEngine.ts`, `src/utils/eraserbotEngine.ts`, `src/utils/workspaceHubEngine.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Harden **Workspace & Enterprise Platform (`/workspace`, `/embed/:sceneId`, `?mode=open-session`, `server.ts`)** to **Notion Enterprise + Miro Enterprise** production security, routing accuracy, DevOps clarity, and granular collaboration governance. Preserve all fixes already verified (Windows `EPERM` `safeAtomicWriteFile`, Trash view `searchScenesDeep` bypass, `Viewer` RBAC gates, ISO timestamps, duplicate scene ID dedup) and resolve every remaining gap below.
>
> ### 1. Exact Security, Routing & UX Defects to Fix (Zero Tolerance)
> 1. **Fix Valid Open-Session Token + Invalid/Missing `?scene=` Silent Fallback (`App.tsx:840-857`, `server.ts`)**:
>    - **Bug**: Visiting `/?mode=open-session&token=<VALID_TOKEN>&scene=nonexistent_999` passes token validation on `/api/share/session` and then renders `payload.sceneSnapshot` from the token (opening an unrelated/blank Schema canvas) instead of flagging `404 · Board Not Found`!
>    - **Required Fix**:
>      - In `App.tsx:843` and server `/api/share/session`: when an explicit `sceneParam` is provided in the URL, strictly check `(localMatch?.id === sceneParam) || (payload.sceneSnapshot?.id === sceneParam)`! If `sceneParam` does not match the token's authorized scene or no matching non-trashed board exists, display the explicit **`404 · Board Not Found`** (`urlSessionError`) state cleanly instead of opening another board!
> 2. **Clear Persistent Status Filter Pill State (`Shared Live`, `Open Comments`) on Navigation (`WorkspaceDashboard.tsx`)**:
>    - Currently `statusFilter` (`'shared' | 'comments'`) stays latched silently if users switch to `Trash`/`Archived` (where the filter bar is hidden) and return or move around collections. Reset transient status filters cleanly (or show an explicit `"Filtered by Shared Live · Clear ×"` banner across all collection views) so boards never look mysteriously missing.
> 3. **Clarify Live vs. Sandbox Mode on `Eraserbot CI` & `Cloud Scanner` (`EraserbotGitSyncModal.tsx`, `CloudScannerModal.tsx`)**:
>    - Explicitly display a crisp badge (`"Sandbox Simulation Mode · Configure GitHub / AWS Credentials in Connectors to Sync Live"`) whenever no live GitHub token or AWS/GCP read-only role is configured, while keeping PR inbox notifications and `DRIFT FOUND` diagram imports working seamlessly.
>    - Also allow `Cloud Scanner` imported assets to place smartly in free canvas coordinates (avoiding stacking at `(100, 100)` over existing boards when appending into an existing canvas).
> 4. **Sharpen Light-Mode Contrast on `/embed/:sceneId` Footer Subtitle (`InteractiveEmbedViewer.tsx`)**:
>    - Increase Light Mode text contrast on bottom-left board/zoom metadata subtitle (`>= 4.5:1`) and ensure default seeded demo boards referenced in docs (`scene_cloud_arch`) are cleanly shareable or auto-point `/embed/` tests cleanly when active.
>
> ### 2. Missing Features & Subfeatures vs. Notion Enterprise & Miro Enterprise (Implement All)
> 1. **Granular Board-Level ACLs & Team-Scoped Access (`workspaceGovernanceEngine.ts`, `WorkspaceShareModal.tsx`, `server.ts`)**:
>    - Beyond workspace-wide `Owner / Admin / Editor / Viewer`, support per-board **Access Policy** (`Workspace Inherited` vs. `Restricted to Teams / Specific Members`, e.g., `"Platform Team: Edit · Everyone Else: No Access / View Only"`), enforced cleanly on `/api/workspace/scenes/:id` and UI Open/Edit buttons!
> 2. **Server-Side Write Guard Verification Across Studio Mutations (`server.ts`, `App.tsx`)**:
>    - When `Viewer` opens an existing board via `Open`, launch the studio canvas in **strict Read-Only / View Mode** (`viewModeEnabled = true`, comment-only or view-only based on ACL) AND reject unauthorized `PUT /api/workspace/scenes/:id` calls on the server with `403 Forbidden`.
> 3. **Visual Cross-Studio Version History & Milestone Checkpoints (`SceneHistoryDrawer.tsx`, `sceneDiff.ts`)**:
>    - Wire `sceneDiff.ts` into `SceneHistoryDrawer` across studios so users can name checkpoints (`"Pre-v2 Refactor"`), inspect real element counts (`+4 Added, 2 Modified, 1 Deleted`), highlight diffed items, and restore cleanly.
> 4. **Audit Log CSV/JSON Export & Compliance Filters (`WorkspaceTeamPlanView.tsx`)**:
>    - Add date-range + actor + action filtering and **Export Security Audit CSV / SIEM JSON** button cleanly gated to `Admin` / `Owner` roles.
> 5. **Board-Level SAML/SCIM Setup Wizard & OAuth Connector Test Harness (`WorkspaceConnectorsPanel.tsx`)**:
>    - Show real IdP metadata fields (`ACS URL`, `Entity ID`, `Certificate`), SCIM Bearer provisioning endpoint preview + copyable token status, and SSRF-validated webhook delivery history (`200 OK` / `4xx` response log with latency ms).
> 6. **Clean Peer-Dependency Resolution (`package.json`)**:
>    - Resolve `vite` vs `esbuild` optional peer mismatch so plain `npm install` succeeds cleanly without requiring `--legacy-peer-deps`, and eliminate `/dev-sw.js` console error on dev routes.
>
> ### 3. UI/UX & Layout Standards
> - All Workspace views (`Home`, `Starred`, `Shared`, `Project Spaces`, `Libraries`, `Templates`, `Backups`, `Team & Plan`, `Trash`), modals, and `/embed/:sceneId` must render with **0 console errors**, **0 page errors**, human-readable relative timestamps, `>= 4.5:1` Light/Dark contrast, and responsive mobile drawer layout (`390×844`).
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`workspaceGovernanceEngine.test.ts`, `projectSpacesEngine.test.ts`, `workspaceHub.test.ts`, `serverPhase4Security.test.ts`): per-board ACL resolution (`team` restriction overriding org `Editor`), Open Session strict `sceneParam` mismatch check, corrupt vault rejection, SSRF IPv4/IPv6/DNS-rebind guard, and Windows `safeAtomicWriteFile`.
> - Live Playwright Verification:
>   1. Test `/?mode=open-session&token=<VALID>&scene=nonexistent_999` → must render **`404 · Board Not Found`**, NOT fall back to opening an empty Schema canvas!
>   2. Switch `Acting As` to **`Viewer`** → confirm all workspace mutations disabled AND opening a board enters Read-Only mode (`PUT` edits blocked cleanly).
>   3. Open `Trash` with/without active filters → confirm `Trash (N)` count matches visible trashed cards -> `Empty Trash` / `Restore` works cleanly.
>   4. Test `/embed/:sceneId` pan + zoom + `<iframe>` generator + `/embed/nonexistent_qa_999` 404 screen + `Cmd+K` deep search across all 8 studios (`0` console errors).
