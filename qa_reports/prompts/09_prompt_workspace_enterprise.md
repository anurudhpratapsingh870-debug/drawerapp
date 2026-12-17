# V2 Master Engineering Prompt — Studio 9: Workspace & Enterprise Platform (`/workspace`, `/embed/:sceneId`)
**Target Competitor Benchmark**: **Notion Enterprise** & **Miro Enterprise**  
**Primary Files**:  
- `src/App.tsx`, `src/components/WorkspaceDashboard.tsx`, `src/components/workspace/WorkspaceTeamPlanView.tsx`  
- `src/components/workspace/WorkspaceShareModal.tsx`, `src/components/workspace/NotificationInboxDrawer.tsx`, `src/components/workspace/WorkspaceConnectorsPanel.tsx`, `src/components/workspace/CrossAppPromoteModal.tsx`  
- `src/components/modals/CloudScannerModal.tsx`, `src/components/modals/EraserbotGitSyncModal.tsx`  
- `src/components/embed/InteractiveEmbedViewer.tsx`, `src/components/LocalVaultPanel.tsx`, `src/components/editor/SceneHistoryDrawer.tsx`, `src/components/ShortcutsModal.tsx`  
- `server.ts`, `src/utils/serverGovernanceStore.ts`, `src/utils/serverAtomicWrite.ts`, `src/utils/workspaceGovernanceEngine.ts`, `src/utils/projectSpacesEngine.ts`, `src/utils/cloudScannerEngine.ts`, `src/utils/eraserbotEngine.ts`, `src/utils/workspaceHubEngine.ts`, `src/utils/sceneDiff.ts`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Harden **Workspace & Enterprise Platform (`/workspace`, `/embed/:sceneId`, `?mode=open-session`, `server.ts`)** into a **9.8/10 Notion Enterprise + Miro Enterprise** multi-studio hub. Preserve every verified Round-2 fix (Windows `EPERM` `safeAtomicWriteFile`, Trash `searchScenesDeep` bypass, ISO timestamps, `Viewer` RBAC gates, duplicate scene ID dedup) while fixing all remaining routing, ACL, version-diff, and enterprise polish gaps below.
>
> ---
>
> ## PHASE A: Verified Routing, Security & Micro-UI Fixes
>
> ### A1. Critical Remaining Defects to Fix
> 1. **Fix Valid Open-Session Token + Nonexistent `?scene=` Silent Fallback (`App.tsx:840-857`, `server.ts`)**:
>    - **Root Bug**: Opening `/?mode=open-session&token=<VALID_TOKEN>&scene=nonexistent_999` passes `/api/share/session` token validation and renders `payload.sceneSnapshot` (loading another/blank Schema board) instead of throwing `404 · Board Not Found`.
>    - **Exact Fix**: Both `/api/share/session` and `App.tsx:843` must strictly validate that `sceneParam` (when supplied) matches the authorized shared scene ID (`targetDoc.id === sceneParam` and `!targetDoc.isTrashed`). On mismatch or unknown scene ID, display explicit **`404 · Board Not Found`** (`urlSessionError`) with zero fallback to other workspace boards!
> 2. **Clear or Surface Persistent Status Filter Latch (`WorkspaceDashboard.tsx`)**:
>    - When `statusFilter` (`'shared' | 'comments'`) or `selectedTagFilter` is active, show a sticky compact `"Active Filter: Shared Live · Clear ×"` pill across ALL board sections (`Home`, `Starred`, Folders) OR clear transient filters cleanly when switching sidebar views so boards never appear silently missing.
> 3. **Clarify Sandbox Simulation vs Live Cloud/Git Credentials (`EraserbotGitSyncModal.tsx`, `CloudScannerModal.tsx`)**:
>    - Surface an explicit **`Sandbox Simulation Mode`** banner (with quick link to `Team & Plan → Connectors`) whenever real GitHub App OAuth tokens or AWS/GCP IAM roles are unconfigured, keeping drift scans and PR inbox notifications honest and unmistakable.
>    - When `Import Assets to Canvas` appends cloud nodes to an existing board, calculate non-overlapping free canvas bounds instead of dropping nodes on `(100, 100)` over existing diagrams.
> 4. **Sharpen Light Mode Embed Subtitle Contrast & Seed Cleanliness (`InteractiveEmbedViewer.tsx`)**:
>    - Boost Light Mode footer subtitle text contrast on `/embed/:sceneId` to `>= 4.5:1` (`#475569` / `#1e293b` on clean translucent pill) and verify `scene_cloud_arch` remains embeddable cleanly in default workspace seeds unless explicitly revoked.
> 5. **Fix `npm install` Peer Conflict & Dev ServiceWorker Error (`package.json`, `vite.config.ts`)**:
>    - Align `esbuild` / `vite` versions cleanly so plain `npm install` succeeds without `--legacy-peer-deps`, and eliminate `/dev-sw.js` `UnknownError` console spam in dev mode.
>
> ### A2. Small-UI Details & Micro-Interactions ("Notion Enterprise Finish")
> - **Interactive Template Preview Before Cloning (`TemplateStudioView.tsx`)**: Clicking any Studio Template opens a crisp large preview + `"What's included (N shapes / flows)"` modal before clicking **"Use Template"** (instead of blind 1-click spawn).
> - **Drag-and-Drop Boards Into Nested Collections**: Dragging a board card onto any sidebar Folder/Collection highlights the target folder and moves the board with a 1-click `"Moved to Infra · Undo"` toast.
> - **Global Offline Sync Queue Pill**: Next to `OfflineIndicator`, display pending local edits (`"3 offline changes queued"` → `"Synced"` on reconnect).
> - **Deep Search Jump Highlighting (`Cmd+K`)**: Selecting a deep search match inside `UnifiedCommandPalette` opens the target board, smoothly centers viewport on that matched shape/sticky/task/service `targetElementId`, and pulses a brief `--velum-selection-halo` ring!
> - **Unified Keyboard Shortcuts Cheat Sheet (`ShortcutsModal.tsx`, `?`)**: Pressing `?` anywhere displays studio-filtered shortcuts cleanly.
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (Notion Enterprise + Miro Enterprise)
> 1. **Per-Board Granular ACLs & Team-Scoped Permissions (`workspaceGovernanceEngine.ts`, `WorkspaceShareModal.tsx`, `server.ts`)**:
>    - Add per-board **Access Scope** (`Workspace Default` vs `Restricted to Selected Teams & Members` e.g., `Platform Team = Editor`, `Everyone Else = No Access / Viewer`), enforced on both UI board cards/Open actions *and* server `/api/workspace/scenes/:id` endpoints (`403 Forbidden`).
> 2. **Strict `Viewer` Read-Only Editor Launch + Server Mutation Lock (`App.tsx`, `server.ts`, `WhiteboardEditor.tsx`)**:
>    - When `Acting As: Viewer` clicks **Open** on any board across all 8 studios, launch the canvas cleanly in **Read-Only View Mode** (disabling canvas/DSL/Kanban/Topology writes while optionally allowing comments per board ACL) AND reject unauthorized client writes on server `PUT /api/workspace/scenes/:id` with `403`.
> 3. **Visual Cross-Studio Version History Diff Viewer (`SceneHistoryDrawer.tsx`, `sceneDiff.ts`)**:
>    - Wire `sceneDiff.ts` cleanly into `SceneHistoryDrawer` across studios so teams can save named version milestones (`"v1.4 Pre-Migration"`), view structured element diffs (`+4 Added · 2 Modified · 1 Deleted`), visually spotlight changed elements, and restore deterministically!
> 4. **Audit Log Filtering + SIEM CSV / JSON Export (`WorkspaceTeamPlanView.tsx`)**:
>    - Filter Security Audit Logs by actor, event type (`share.created`, `member.role_updated`, `ai.policy_updated`), and date range, with **Export Audit CSV / JSON** gated strictly to `Admin` / `Owner`.
> 5. **SAML 2.0 / OIDC Metadata & Webhook Delivery Diagnostics (`WorkspaceConnectorsPanel.tsx`, `WorkspaceTeamPlanView.tsx`)**:
>    - Display copyable ACS URL, Entity ID, SCIM Endpoint URL, and recent webhook delivery status table (`200 OK · 84ms` vs `4xx` retry trace, SSRF-blocked `127.0.0.1` rejections).
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Cross-Studio Unified Search, Graph Lineage & Instant Board Promotion (`CrossAppPromoteModal.tsx`, `WorkspaceDashboard.tsx`)**:
>   - In Project Spaces, show an interactive **Studio Dependency Graph** linking a Space's boards end-to-end (`Huddle Ideation → Plan Roadmap → Frame Screens → Schema ERD → Flow BPMN → Atlas Catalog → Deck Brief`), flagging cross-studio health impacts cleanly across the whole workspace!
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests (`workspaceGovernanceEngine.test.ts`, `projectSpacesEngine.test.ts`, `sceneDiff.test.ts`, `serverPhase4Security.test.ts`)**: board-level team ACL blocking unauthorized org `Editor`, Open Session strict `sceneParam` mismatch rejection, `sceneDiff` added/modified/deleted accuracy, SSRF webhook IPv4/IPv6/loopback guard, and Windows `safeAtomicWriteFile`.
> - **Playwright E2E Checklist (`http://localhost:3000/workspace`)**:
>   1. Visit `/?mode=open-session&token=<VALID>&scene=nonexistent_999` → must display **`404 · Board Not Found`**, zero silent fallback!
>   2. Switch `Acting As` to **`Viewer`** → confirm workspace mutations disabled AND clicking **Open** opens board in Read-Only mode (blocking edits).
>   3. Toggle `Shared Live` → open `Trash` → verify trashed boards display & `Restore` / `Empty Trash` work cleanly.
>   4. Test `Cmd+K` jumping straight to a nested node inside another studio with highlight flash, `SceneHistoryDrawer` visual diff preview, and `/embed/:sceneId` Light-mode contrast + drag-pan + `/embed/nonexistent_qa_999` 404 (`0` console errors across `1440×900`, `1280×800`, `900×800`).
