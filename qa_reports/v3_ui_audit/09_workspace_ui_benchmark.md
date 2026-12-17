# V3 Competitor Pixel, Typography & Usability Audit — Studio 9: Workspace & Enterprise (`/workspace`)

**3 Live Benchmarks Audited**:
1. **Notion Workspace & Enterprise** (`demo.hellonotion.com` live interactive workspace, `jhosselyn.notion.site` public DB views, `notion.com/enterprise`)
2. **Coda / Superhuman Docs & Enterprise** (`docs.superhuman.com` interactive multi-page hub/table/timeline/kanban, `coda.io/solutions/team-size/enterprise`)
3. **Miro Enterprise** (`miro.com` workspace chrome & navigation patterns observed alongside Notion/Coda)

---

## 1. Minute Visual & CSS Token Comparison Table

| Token / Dimension | **Notion (`demo.hellonotion.com`)** | **Coda / Superhuman Docs** | **Calque Workspace Baseline (`1326×946`) & `V3` Target** |
| :--- | :--- | :--- | :--- |
| **Workspace Top Bar Height** | **`44px`** (`Share 50.7×28px`, `Comments 33×28px`, avatar cluster) | Compact doc topbar (`Hide pages 28×28`, breadcrumbs, **`Copy doc 86.7×28px`**) | Calque currently uses **`65px` marketing-style header** + nested toolbar! Slim down to **`48px` crisp workspace bar** with **`28px–32px` compact pills** |
| **Left Navigation Sidebar Width** | **`249px`** (`Workspace switcher 233×32px`, **utility/tree rows `233×30px`**) | **`280px`** collapsible (`Hide pages 28×28`, **nested page rows `264×36px`**) | Calque uses `223×36px` sidebar buttons (`radius: 11px`). Tighten to **`240–248px` collapsible rail** with `30–32px` utility/folder rows (`radius: 8px`)! |
| **Sidebar Taxonomy & Grouping** | **1. Utilities** (`Search`, `Home`, `Inbox`) → **2. Teamspaces** (nested tree) → **3. Private** → **4. Bottom (`Settings`, `Templates`, `Trash`)** | Nested expandable page tree (`Product hub` → `Integrations` → `Figma / Miro / Sheet`) | Group Calque left rail cleanly: **Quick Utilities (`Cmd+K`, `Home`, `Inbox`) → `8 Studios` → `Project Spaces & Collections` → `Backups / Team & Plan / Trash`** |
| **Home / Recents Grid Cards** | **`144×144px`** compact Recent Visited cards + crisp `884×30px` task rows | Category tiles `145×126px` | Tighten Studio Quick-Launch strip + Recent cards into sleek scannable proportions with clean relative timestamps (`5m ago`, zero raw ISO!) |
| **Database / View Switchers** | `136×28px` view tabs (`Recently edited \| Mine \| Table \| All`) + `44.8×28` `New`, **`30px` list rows** | `124×34px` / `108×34px` view-switcher tabs (`Feature list \| Timeline \| Cards \| Calendar`) | Keep Grid/List switcher crisp (`32px`), add sticky `"Active Filter · Clear ×"` banner across all views |
| **Enterprise Governance Parity** | SAML SSO, SCIM provisioning, SIEM/DLP, EU/US residency, Zero LLM retention, Teamspace ACLs | SAML 2.0 + 2FA, SCIM + Google Groups ACLs, 12-mo Audit API, Legal Hold / eDiscovery, Admin Policies | Add **Per-Board Team ACLs**, **strict `Viewer` Read-Only editor lock + server 403**, **Audit CSV/SIEM export**, **visual `sceneDiff` History**, **Sandbox Simulation badges**, & strict `open-session` `?scene=` 404 |

---

## 2. Usability, Simplicity & Feature Takeaways for Workspace V3

1. **Collapsible `248px` Workspace Rail (Notion & Coda Pattern)**:
   - Let users collapse/expand the `248px` Workspace sidebar cleanly (`Ctrl+\`) so deep Project Spaces or Libraries get full breathing room, mirroring Notion (`249px`) and Coda (`280px` + `Hide pages`).
2. **Inline Notion-Grade `Cmd+K` Command Palette (`30px` Scanned Results)**:
   - Selecting any deep search match jumps directly into that studio canvas, pans cleanly onto the matched `targetElementId` node/sticky/task/SLA card, and flashes a `--velum-selection-halo` ring.
3. **Honest Sandbox Badges & Strict Route Security**:
   - Mark simulated `Eraserbot PR` / `Cloud Scanner` previews clearly when OAuth/IAM credentials aren't linked, sharpen `/embed/:sceneId` Light-mode subtitle contrast (`>= 4.5:1`), and enforce `404 · Board Not Found` cleanly on `/?mode=open-session&token=VALID&scene=nonexistent_999`.

---

## 3. Saved Competitor Screenshots
- **Notion**: `C:\Users\dextop\.gemini\antigravity\brain\ad102102-5314-4e0f-a9d7-0a7c7b4168c3\browser_sandbox\screenshots\step_61_shot_2.png`, `step_75_shot_1.png`, `step_77_shot_1.png`, `step_77_shot_2.png`, `step_84.png`, `step_86_shot_2.png`, `step_88_shot_1.png`, `step_88_shot_2.png`, `step_108_shot_1.png`, `step_108_shot_2.png`
- **Coda / Superhuman Docs**: `...\step_92.png`, `step_98_shot_1.png`, `step_98_shot_2.png`, `step_98_shot_3.png`, `step_100_shot_1.png`, `step_100_shot_2.png`, `step_102_shot_2.png`, `step_102_shot_3.png`, `step_110_shot_1.png`
