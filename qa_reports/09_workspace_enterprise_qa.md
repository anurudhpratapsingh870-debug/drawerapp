# Studio 9: Workspace & Enterprise Platform — Round-2 QA & Competitive Benchmark Report

- **Routes Tested**: `/workspace`, `/embed/:sceneId`, `/embed/:nonexistent`
- **Benchmarked Competitors**: **Notion Enterprise** & **Miro Enterprise**
- **Runbook Coverage**: 15 Core Methods + RBAC, Windows Storage Resilience, Multi-Tenant Embed & Security Audit
- **Verification**: Live Playwright (`1280×800`, `1440×900`, `900×800`, Light & Dark), `verify_round2_fixes.mjs`, `sweep_part3_brutal_clickflows.mjs`

---

## 1. Round-1 → Round-2 Resolution & Method Scorecard

| ID | Method | Round-1 Status | Round-2 Status | Observed Live Evidence & Competitor Gap Analysis |
| :---: | :--- | :---: | :---: | :--- |
| **9.1** | Project Spaces Health Monitoring (`0–100%`) | PARTIAL | **PASS** | Space health scores compute dynamically (`81%`, `35%`, etc.) rather than static placeholders, and automatically decrement when member boards are trashed or unlinked. |
| **9.2** | Create Project Space (`Global Payments`) | PARTIAL | **PASS** | Creates Space cleanly with quarter target and owner email, appearing immediately in the Spaces grid. |
| **9.3** | Link & Unlink Boards (>5 boards + live recalculation) | PARTIAL | **PASS** | Linking >5 boards (`6` linked boards verified) works cleanly inside scrollable picker and updates Space health immediately. |
| **9.4** | Activity Inbox Drawer (Global Top-Bar Bell) | PARTIAL | **PASS** | Top-bar Inbox Bell is mounted globally across Workspace views/tabs and reflects unread notification counts accurately. |
| **9.5** | Notification Filtering & `"Mark all read"` | PASS | **PASS** | Filters by Mentions, Alerts, and All cleanly; `"Mark all read"` resets unread badge count to `0`. |
| **9.6** | Eraserbot CI Git Sync (`feature/infra-sync`) | PASS | **PASS** | Branch switcher + `.eraserdiagram` syntax validator operate cleanly across target repositories. |
| **9.7** | Eraserbot PR Trigger | PARTIAL | **PASS** | `"Trigger Eraserbot PR"` commits diagram sync and creates a real persisted notification inside Activity Inbox (`notif_git_*`). |
| **9.8** | Cloud Infrastructure Scanner (AWS / GCP Drift) | PARTIAL | **PASS** | Selecting GCP scans topology assets cleanly and surfaces explicit amber `DRIFT FOUND` alerts alongside asset inventory. |
| **9.9** | Import Cloud Assets to Canvas (Unique Scene IDs) | FAIL | **PASS (Verified Fix)** | Imports cloud assets cleanly with unique scene IDs (`scene_cloud_...`). **Fixed in this pass**: Deduplicated `scenes` by `id` in `workspaceStoreLogic.ts` and cleaned legacy duplicate `scene_cloud_arch` in `.velum-data/workspace.json` (`0` duplicate React key console errors). |
| **9.10** | Interactive Embed Viewer (`/embed/:sceneId`) | FAIL | **PASS (With 1 Revoke Nuance)** | Drag-panning transforms cleanly (`embedPanChangedTransform: true`: `translate(120px, 80px) scale(1)`), responsive `<iframe>` embed configurator works cleanly, and `/embed/nonexistent_qa_999` renders an explicit 404 screen. *(Note: `/embed/scene_cloud_arch` returns 404 whenever `scene_cloud_arch` has its share revoked/trashed; subtle bottom-left embed subtitle contrast could be darker in Light mode).* |
| **9.11** | Universal File Import (`.excalidraw`, `.drawio`, `.rtb`, `.lucid`, `.mermaid`) | PASS | **PASS** | Multi-format parser creates native studio boards cleanly (`scene_imp_*` verified in workspace). |
| **9.12** | Deep Workspace Search (`Cmd+K`) | PASS | **PASS** | Deep indexing finds text nested inside canvas shapes/stickies across all 8 studios cleanly. |
| **9.13** | Team RBAC Roles (`Viewer` Enforcement) | FAIL | **PASS (Verified Fix)** | `POST /api/workspace/members/invite` returns `HTTP 200` and persists invited member. **Fixed in this pass**: Switching `Acting As` to `Viewer` now enforces full read-only restrictions cleanly (`createTeamDisabled`, `addWebhookDisabled`, `saveAiDisabled`, `switchPlanDisabled`, and `newBoardDisabled` all verified `true` live via `verify_round2_fixes.mjs`, plus board Duplicate/Archive/Trash/Empty Trash/Import disabled!). |
| **9.14** | Vault Backup & Restore (Malicious / Corrupt Input Rejection) | FAIL | **PASS** | Uploading invalid/malformed JSON into Backups now rejects with an explicit crimson error banner instead of false-success green toast. |
| **9.15** | 24-Hour Guest Open Sessions | FAIL | **PARTIAL** | Open Session tokens validate expiration (`expiresAt`) and reject invalid/tampered tokens cleanly. **Open Gap**: Using a *valid* Open Session token paired with `?scene=nonexistent_999` falls back to opening an empty Schema canvas instead of displaying a clear `Board Not Found` error screen. |

---

## 2. Brutal Competitive Benchmark (vs. Notion Enterprise & Miro Enterprise)

| Dimension | Calque Enterprise | Notion Enterprise | Miro Enterprise | Gap Summary |
| :--- | :---: | :---: | :---: | :--- |
| **UI Craft (1–10)** | **8.4** | 9.5 | 8.9 | Clean editorial workspace cards, readable Space health metrics, and **fixed ISO timestamps** (`formatCompactTime` parses ISO dates cleanly into `5m ago` / `2h ago` instead of raw `"2026-12-16T..."`). Minor embed footer subtitle contrast could be sharper. |
| **Functional Reliability (1–10)** | **8.7** | 9.4 | 9.1 | Major Round-2 stability gains: fixed Windows `EPERM` `fs.rename` server crashes (`safeAtomicWriteFile`), Trash view empty mismatch (`searchScenesDeep` bypass on Trash), duplicate React key crash, `200 OK` member invite, strict `Viewer` RBAC gates, and corrupt Vault rejection (`consoleErr=0`). |
| **Feature Maturity (1–10)** | **9.0** | 9.3 | 9.2 | Project Spaces, Eraserbot CI, Cloud Scanner, `/embed`, Deep Search, 24h Open Sessions, RBAC + SCIM + TOTP 2FA + Webhooks + BYOK AI cover genuine enterprise breadth. |
| **Design Polish (1–10)** | **8.1** | 9.6 | 9.0 | Clean Trash & RBAC states (`Trash` shows all trashed boards accurately even if filter pills were previously toggled). Closing the valid-token + nonexistent `?scene` 404 edge case will complete parity. |

---

## 3. Small UI, UX & Clickflow Defects Found & Fixed

1. **[FIXED in this pass — `serverAtomicWrite.ts`] P0 Windows Server Crash on Concurrent Writes (`EPERM`)**: `fs.rename` over active `.velum-data/*.json` files crashed Windows Node server with `EPERM: operation not permitted`. Extracted `safeAtomicWriteFile` with `25ms` retry + direct overwrite fallback across `serverYjsRoomStore.ts`, `serverGovernanceStore.ts`, and `serverBlobStore.ts`.
2. **[FIXED in this pass — `WorkspaceDashboard.tsx`] `Trash 1` Counter Mismatch ("Trash is clear" Bug)**: `searchScenesDeep` unconditionally filtered out `isTrashed` scenes even when `selectedNav === 'trash'`, hiding trashed boards while `Trash 1` and `Empty Trash (1)` rendered! Bypassed `searchScenesDeep` & status filters when `selectedNav === 'trash'` -> verified live (`workspaceTrashMatchesBadge: trashBadge=1, isEmptyMsgVisible=false, emptyTrashBtnVisible=true`).
3. **[FIXED in this pass — `WorkspaceDashboard.tsx` & `WorkspaceTeamPlanView.tsx`] Unenforced `Viewer` RBAC Controls**: `Switch to Calque Plus`, `Create Team`, `Add Webhook`, `Save AI Policy`, `+ New Board`, `Blank Canvas`, `Import File`, `Empty Trash`, Duplicate, Archive, Restore, Delete, and Trash were previously enabled for `Viewer` -> verified all disabled when `Acting As: Viewer` (`workspaceViewerRbac: pass=true`).
4. **[FIXED in this pass — `WorkspaceDashboard.tsx`] Raw ISO Timestamps on Cards**: `formatCompactTime` left `2026-12-16T11:34:26.047Z` unformatted. Added ISO date parsing -> verified zero raw ISO strings on cards (`workspaceNoRawIso: rawIsoMatches=[]`).
5. **[FIXED in this pass — `workspaceStoreLogic.ts`] Duplicate Scene ID Crash**: Deduplicated `scenes` by `id` during payload sanitization.
6. **[P1 — Remaining Route Handling] Valid Open Session Token + Missing `?scene=nonexistent_999`**: Renders blank Schema board instead of explicit 404 state.
7. **[P2 — Minor Contrast] Bottom-Left Embed Subtitle**: Low contrast in light embed chrome.
