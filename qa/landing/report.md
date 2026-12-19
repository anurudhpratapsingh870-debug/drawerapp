# QA Report — Studio 1: `landing` (Marketing & Product Landing Pages)

**Date:** 2026-12-19
**Routes Tested (12/12):** `/`, `/sketch`, `/workshop`, `/architect`, `/plan`, `/frame`, `/flow`, `/atlas`, `/deck`, `/pricing`, `/roadmap`, `/does-not-exist-qa` (fallback → `/`)
**Viewports:** Desktop `1440×900` (Light & Dark), Tablet `768×1024`, Mobile `375×812`
**Console Errors:** `0` | **Failed Network Requests (≥400):** `0` | **Broken Images:** `0`

## Performance Scorecard (Measured Live via Playwright + PerformanceObserver)

| Route | TTFB | FCP | Overflow-X | Small Targets (<44px) | Controls | Broken Imgs |
| --- | --- | --- | --- | --- | --- | --- |
| `/` (mobile 375, light) | 6 ms | 564 ms | No (375/375) | 2 | 90 | 0 |
| `/` (desktop 1440, dark) | 6 ms | 516 ms | No | 1 | 93 | 0 |
| `/pricing` | 5 ms | 196 ms | No | 1 | 44 | 0 |
| `/roadmap` | 6 ms | 184 ms | No | 1 | 50 | 0 |
| `/sketch` | 4 ms | 164 ms | No | **17** | 70 | 0 |
| `/workshop` | 5 ms | 428 ms | No | **7** | 52 | 0 |
| `/plan` | 5 ms | 300 ms | No | 1 | 48 | 0 |
| `/frame` | 4 ms | 180 ms | No | 1 | 47 | 0 |
| `/flow` | 7 ms | 180 ms | No | 1 | 48 | 0 |
| `/atlas` | 5 ms | 360 ms | No | 1 | 48 | 0 |
| `/deck` | 4 ms | 340 ms | No | 1 | 47 | 0 |
| `/does-not-exist-qa` → `/` | 5 ms | 244 ms | No | 1 | 93 | 0 |

> **Tooling note:** `axe-core` and `lighthouse` are not installed in this container. Metrics above come from headless Chromium `PerformanceObserver` + automated DOM/a11y checks.

## Component-by-Component Review

### 1. Top Navigation & `Products` Mega-Menu
- **Screenshots:** `landing_home_default_desktop.png`, `landing_products-menu_open_desktop.png`, `landing_home_default_mobile.png` (`/architect`), `landing_home-true_default_mobile.png` (`/`).
- **What works:** Clean single-row header on `/` with indigo CTA (`Enter Workspace`), working theme toggle, solid mobile header on `/` (`Calque` + moon + CTA + hamburger fit cleanly at `375px`).
- **What's wrong:**
  - **Mobile hamburger menu clipped on `/architect` (`375px`)** — only a sliver renders off the right edge (`BUG-LAND-001`, **Major**).
  - Pressing `Escape` does **not** close the open `Products` mega-menu (`BUG-LAND-003`, **Major**).
  - `Products` dropdown anchors far left of its trigger and overlaps tightly over hero headline and preview pills without scrim/elevation separation (`BUG-LAND-008`, **Minor**).
  - `/architect` header shows both `Blueprints` and `Schema Blueprints` side-by-side (`BUG-LAND-006`, **Minor**).

### 2. Home Hero & Interactive 8-App Preview (`/`)
- **Screenshots:** `landing_home_default_desktop.png`, `landing_home-true_dark_desktop.png`, `landing_home-true_default_mobile.png`.
- **What works:** Strong dark mode parity on `/`, clear 8-studio tab switcher, crisp hand-drawn SVG preview, zero console errors, sub-600ms FCP.
- **What's wrong:**
  - Negative `letter-spacing` across marketing typography squeezes spaces between words across **all 11 pages** (e.g., `"Openin Schema →"`, `"anentire organization"`, `"yourwork."`, `"systemboundaries"`, `"Offline DesktopPWA Mode"`) (`BUG-LAND-004`, **Major visual/readability**).
  - Above-the-fold mobile preview card cuts off `"Frame"` / `"Flow"` tabs cleanly only by scroll (minor polish).

### 3. `/architect`, `/sketch`, `/workshop` Flagship Landing Pages
- **Screenshots:** `landing_home_dark_desktop.png` (`/architect` dark), `landing_home_default_tablet.png` (`/architect` tablet), `landing_sketch_default_desktop.png`, `landing_workshop_default_desktop.png`.
- **What works:** Tablet layout on `/architect` reflows gracefully; `/sketch` purple pill hero and `/workshop` warm FigJam-inspired hero feel distinct and engaging.
- **What's wrong:**
  - `/architect` dark mode renders blinding **white cards inside light pastel boxes** (`US-EAST-1` mint / `US-WEST-2` cream) against `#0a0a0b` (`BUG-LAND-002`, **Major**).
  - `/sketch` demo stage has **17 interactive controls under `44×44px`**; `/workshop` has **7** (`BUG-LAND-011`, **Minor**).
  - `/workshop` switches primary button styling to solid `#000` black instead of suite indigo (`BUG-LAND-012`, **Polish**).

### 4. `/plan`, `/frame`, `/flow`, `/atlas`, `/deck` Catalog Landing Pages
- **Screenshots:** `landing_plan_default_desktop.png`, `landing_frame_default_desktop.png`, `landing_flow_default_desktop.png`, `landing_atlas_default_desktop.png`, `landing_deck_default_desktop.png`.
- **What works:** Cohesive structure, fast FCP (180–360ms), zero overflow, clean preview widgets.
- **What's wrong:**
  - Internal developer label **`CALQUE <APP> DEDICATED NAVBAR`** appears verbatim in the customer-facing preview header of all 5 pages (`BUG-LAND-009`, **Minor**).
  - `/atlas` tab shortcut badges skip numbers (`1, 2, 6, 8` instead of sequential `1, 2, 3, 4`) (`BUG-LAND-010`, **Minor**).

### 5. `/pricing`, `/roadmap`, and Footer
- **Screenshots:** `landing_pricing_default_desktop.png`, `landing_roadmap_default_desktop.png`, `landing_footer_default_desktop.png`.
- **What works:** Clean 3-column roadmap board with vote counts and search input; clear pricing toggle (`Monthly` / `Annual -20%`).
- **What's wrong:**
  - Footer displays **`SOC 2 TYPE II · AES-256 · TLS 1.3`** and Trace canvas says **`Cloud Snapshots (SOC 2 Sync)`** — flag for legal/compliance accuracy unless actually SOC 2 Type II certified (`BUG-LAND-005`, **Minor/Risk**).
  - Same tight word-cramping letter-spacing across Pricing cards and Roadmap descriptions (`BUG-LAND-004`).
  - Also verified: `404` unknown path (`/does-not-exist-qa`) cleanly redirects to `/`.
