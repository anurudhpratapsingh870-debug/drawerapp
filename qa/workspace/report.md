# QA Report — Studio 2: `workspace` (`/workspace`)

**Date:** 2026-12-19
**Viewports:** Desktop `1440×900` (Light & Dark), Tablet `768×1024`, Mobile `375×812`
**Performance:** DCL `808 ms`, FCP `1,160 ms` (first cold nav; `328 ms` cached), API calls: `2` (`0` duplicates)
**Console Errors:** **2** (`net::ERR_HTTP2_PROTOCOL_ERROR`, HTTP `400` on `firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel`)
**Unlabeled Controls:** `0` | **Overflow-X:** `false` | **Esc closes `New Board` modal:** Yes

## Measured Viewport Summary

| Viewport | Overflow-X | Clipped Right | Small Targets (<44px) | Total Controls | Unlabeled |
| --- | --- | --- | --- | --- | --- |
| Desktop `1440×900` (Light) | No | None | **114** | 244 | 0 |
| Desktop `1440×900` (Dark) | No | None | **114** | 244 | 0 |
| Tablet `768×1024` | No | None | **114** | 241 | 0 |
| Mobile `375×812` | No | `Atlas`, `Deck` (horizontal filter strip) | **80** | 225 | 0 |

## Component-by-Component Review

### 1. Hub Overview & Quick-Launch Cards
- **Screenshots:** `ws_home_default_desktop.png`, `ws_home_dark_desktop.png`, `ws_home_default_tablet.png`, `ws_home_default_mobile.png`.
- **What works:** Clear board thumbnails, fast SWR caching with zero duplicate `/api/` calls, solid dark-mode chrome, clean `Sections` drawer button on mobile.
- **What's wrong:**
  - **Tablet `768px` truncates studio names to 2–3 letters:** `Tra...`, `Hu...`, `Sc...`, `Fra...`, `De...` (`BUG-WS-002`, **Major**).
  - **Information overload:** 244 interactive controls visible simultaneously (10 sidebar sections + 8 quick-launch cards + 4 recent links + 9 filter pills + search + sort + card actions) (`BUG-WS-006`, **Major UX**).
  - **Mobile `375px`:** 8 stacked quick-launch cards push ALL actual boards completely below the fold (`BUG-WS-007`, **Minor**).
  - **Dark mode thumbnail glare:** `Frame` board preview card renders pure white artboards on `#181a1f` (`BUG-WS-005`, **Major**).

### 2. Search Empty State & Special Input Test
- **Screenshot:** `ws_search_empty_desktop.png`.
- **What works:** Safe XSS handling (`<script>alert(1)</script>` rendered as text, zero execution), friendly illustration and `New Board` / `Blank Canvas` CTAs.
- **What's wrong:** Copy instructs user to `"clear the active filters"`, yet **no `"Clear search"` button exists** (`BUG-WS-004`, **Minor**).

### 3. Template Studio (`Templates`)
- **Screenshot:** `ws_templates_default_desktop.png`.
- **What works:** Rich 28-template catalog with live preview, `Populated Example | Clean Skeleton` toggle, and category sidebar.
- **What's wrong:** Right preview panel clips the `Canvas title` input right under the sticky footer buttons (`BUG-WS-008`, **Minor**); UK spelling `Favourites` mixed with US English (`BUG-WS-009`, **Polish**); legacy brand word `"Fresh vellum sheet"` appears inside Blank Canvas card (`BUG-WS-010`, **Polish**).

### 4. Team, Plan & Enterprise Security (`Team & Plan`)
- **Screenshot:** `ws_team-plan_default_desktop.png`.
- **What's wrong:**
  - **Major privacy/auth confusion (`BUG-WS-001`):** Unauthenticated visitor sees `ACTING AS Workspace Owner (Owner)` dropdown, personal email (`anurudhpratapsingh870@gmail.com`), and placeholder teammates (`Maya Lin`, `Sam Patel`) alongside `"Sign in with Google to sync across devices"`.
  - Low-contrast disabled `Active Tier` button label (`BUG-WS-011`, **Minor**).

### 5. Trash Empty State (`Trash`)
- **Screenshot:** `ws_trash_empty_desktop.png`.
- **What works:** Clean illustration and clear copy.
- **What's wrong:** Shows **`+ New Board`** and studio filter pills inside an empty Trash view (`BUG-WS-012`, **Polish**).
