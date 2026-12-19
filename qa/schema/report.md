# QA Report — Studio 3: `schema` (`/app/architect`)

**Date:** 2026-12-19
**Viewports:** Desktop `1440×900` (Light), Tablet `768×1024`, Mobile `375×812`
**Performance:** FCP `592 ms` (cached) | **Console Errors:** `0` | **Failed APIs:** `0` | **Unlabeled Controls:** `0`

## Viewport Audit Matrix

| Viewport | Overflow-X | Clipped Right Controls | Small Targets (<44px) | Total Controls |
| --- | --- | --- | --- | --- |
| Desktop `1440×900` | No | None | 20 | 68 |
| Tablet `768×1024` | No | **`Search⌘K`, `Comments`, `Theme`, `Share`, `Present`, `Code & Spec`, `Reset`, `Zoom out`** | 24 | 67 |
| Mobile `375×812` | No | Hidden desktop chrome refs (`Connector`, `Message Q`, `/ Insert`, `✦ AI`) | 14 | 33 |

## Component-by-Component Review
- **Canvas & Chrome (Desktop `1440`):** Clean monochrome Eraser.io craft (`#FCFBF9` warm snow, hairline borders, crisp Inter + JetBrains Mono), zero console errors, zero unlabeled buttons.
- **Tablet `768px` (`schema_canvas_default_tablet.png`):** **Broken breakpoint (`BUG-SCH-001`, Blocker/Major)** — right half of header (`Share`, `Present`, `Search`, `Theme`, `Code`), bottom toolbar (`Legend`, `/ Insert`, `AI`), and bottom-right zoom pill are clipped off-screen because the desktop shell renders at `768px` with an un-collapsed `244px` sidebar.
- **Mobile `375px` (`schema_canvas_default_mobile.png`):** Clean `MobileStudioChrome` header + bottom toolbar with `+ More`. Canvas opens zoomed in (`172%`) showing only a cropped corner of `teams` instead of fitting the diagram (`BUG-SCH-003`, **Major**).
- **Icons 70 Sidebar (`schema_sidebar-icons_default_desktop.png`):** `gcp` pack pill clips slightly with no scroll cue; **multiple AWS/Azure tiles display truncated duplicate vendor prefixes** (`AWS`, `AWS`, `Amazon`, `Amazon`, `Amazon`, `Azure`, `Azure`) instead of service names (`BUG-SCH-005`, **Minor**).
- **Export Modal (`schema_export_modal_desktop.png`):** Sharp checkerboard preview, balanced format grid, theme/background toggles. **Pressing `Escape` does NOT close the modal (`BUG-SCH-002`, Major)**.
- **Proposals (`schema_proposals_default_desktop.png`) & Reviews (`schema_reviews_default_desktop.png`):** Crisp 3-pane RFC editor + live Bill of Materials + Governance Sign-Off panel. Minor singular/plural copy bug (`"All 1 components"`, `"All 1 connectors"` — `BUG-SCH-006`) and ERD column count mismatch (`teams` shows `2 cols` on canvas vs `3 columns` in `Models`/`Proposals`, `BUG-SCH-007`).
- **Note on `Split` mode capture:** Earlier `schema_split_default_desktop.png` did not save because clicking `Split` matched before the canvas chrome finished animating; desktop `Canvas`/`Models`/`Proposals`/`Reviews` all verified.
