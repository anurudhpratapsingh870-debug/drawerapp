# Calque Studio — Live QA Inventory (Phase 0)

**Stack Detected:**
- **Frontend:** React `19.0.1`, TypeScript `7.0.2`, Vite `8.3.0` (Rolldown), Tailwind CSS `4.3.3`
- **Routing:** Custom SPA router (`src/utils/suiteRouting.ts` + `src/App.tsx`)
- **State / Sync:** React local state + `localStorage` + Yjs `13.6.33` WebSockets + Firebase `13.4.0` Auth/Firestore
- **Backend:** Express `4.21.2` (`server.ts` via `tsx`), `ws` `8.23.1`, `@google/genai` `3.7.0`, `firebase-admin` `14.6.0`
- **Motion / Graphics / Icons:** `motion` `12.23.24`, `roughjs` `4.6.6`, `lucide-react` `0.546.0`, custom SVG icon packs (`packages/icons/`, 70 SVGs across 8 packs)
- **PWA:** `vite-plugin-pwa` `2.0.0` (104 precache entries, `6,879.62 KiB`)
- **Build & Test:** `npm run build` (`vite build`), `npm run lint` (`tsc --noEmit`), `npx tsx --test src/utils/*.test.ts` (537 tests)
- **QA Tooling:** Global `playwright-cli` + headless Chromium (`1440×900`, `768×1024`, `375×812`) + **real `axe-core` (`46` scans, Light & Dark across 23 routes)** and **real `Lighthouse` (`14` JSON reports)** installed isolated in `/tmp/qa-tools` (zero changes to `package.json`), plus custom DOM/tap-target/overflow/console/network checks. Raw reports saved in `/qa/_reports/{axe,lighthouse}/`.

---

## Complete Studio, Route & Screen Checklist

### 1. `landing` — Marketing & Product Landing Pages (12 bugs, 30 PNGs)
- [x] `/` — Home Hero, 8-app interactive studio preview, integration ticker, release banner, catalog, footer
- [x] `/sketch`, `/workshop`, `/architect`, `/plan`, `/frame`, `/flow`, `/atlas`, `/deck` — 8 product landing pages
- [x] `/pricing` — Pricing tiers & FAQ
- [x] `/security` — Pricing `#security` anchor (covered under `/pricing` suite check)
- [x] `/roadmap` (`/releases`, `/changelog`) — Release notes / changelog
- [x] Unknown route fallback (`/does-not-exist-qa`) — canonicalization check

### 2. `workspace` — Unified Workspace Hub (`/workspace`) (14 bugs, 21 PNGs)
- [x] Sidebar & core destinations (`Home`, `Starred`, `Shared`, `Templates`, `Archive`, `Backups`, `Team & Plan`, `Trash`, mobile `Sections` drawer)
- [x] Top bar, quick-create studio strip, search, lens filters, sort, grid/list toggle, `⌘K` open & empty
- [x] Board cards hover, `New Board` / Template Studio open + long-text (`Esc` dismissal verified)
- [x] Empty states (search empty + long-text/XSS, `⌘K` empty, Starred/Shared/Archive/Trash empty), loading state, dark mode, desktop/tablet/mobile (`375px`)

### 3. `schema` — System Architecture Studio (`/app/architect`) (11 bugs, 19 PNGs)
- [x] Header, left sidebar (`Library`, `Icons 70`), canvas (L/D), ERD tables, zoom pill, bottom toolbar
- [x] Views: `Canvas`, **`Split` (race check + L/D + Tablet)**, `Doc`, `Models` (+ empty), `Proposals`, `Reviews & Rules`
- [x] Modals/Drawers: `⌘K`, `/ Insert`, `Share` (`Esc` OK), `Code` drawer, `Shortcuts` (`Esc` OK), `SchemaExportModal` (`Esc` failed — `BUG-SCH-002`)
- [x] Desktop `1440×900`, Tablet `768×1024` (`BUG-SCH-001` Blocker), Mobile `375×812`

### 4. `trace` — Hand-Drawn Sketch Studio (`/app/sketch`) (2 bugs, 3 PNGs)
- [x] Default load (Light/Dark desktop + Mobile `375px`), RoughJS canvas, dark mode surface audit, cold hydration timing

### 5. `huddle` — Collaborative Workshop Studio (`/app/workshop`) (2 bugs, 3 PNGs)
- [x] Default load (Light/Dark desktop + Mobile `375px`), facilitation chrome (`BUG-HUD-001` Blocker: blank canvas)

### 6. `plan` — Roadmap & Planning Studio (`/app/plan`) (3 bugs, 3 PNGs)
- [x] Default load (Light/Dark desktop + Mobile `375px`), Gantt/timeline columns, `TODAY` marker, tap targets

### 7. `frame` — Wireframe & Prototype Studio (`/app/frame`) (4 bugs, 3 PNGs)
- [x] Default load (Light/Dark desktop + Mobile `375px`), UI Kit, artboards, Dev Inspect bar, a11y label check (`BUG-FRM-001`)

### 8. `flow` — Workflow & Automation Studio (`/app/flow`) (3 bugs, 3 PNGs)
- [x] Default load (Light/Dark desktop + Mobile `375px`), BPMN swimlanes, lint health badge, desktop clipping check

### 9. `atlas` — Strategy & Knowledge Atlas (`/app/atlas`) (2 bugs, 3 PNGs)
- [x] Default load (Light/Dark desktop + Mobile `375px`), mind map/topology, cross-link connectors, owner truncation

### 10. `deck` — Presentation Deck Studio (`/app/deck` + public routes) (4 bugs, 6 PNGs)
- [x] `/app/deck` — Slide editor (Light/Dark desktop + Mobile `375px`), narration card, speaker notes, floating AI bar
- [x] `/deck-live/:id` — Missing-ID 404 fallback verified (`/deck-live/demo-invalid-id`)
- [x] `/room/:id` — Missing-ID 404 fallback verified (`/room/demo-invalid-id`)
- [x] `/embed/:id` — Missing-ID 404 fallback verified (`/embed/demo-invalid-id`)

---

## Tooling Notes
- **Server:** Local dev server on `http://localhost:3000` (Express + Vite middlewares, HMR disabled)
- **Live URLs:** `https://ais-dev-3jaqafwokpd2e2b5opne3m-295795899130.asia-southeast1.run.app`
- **No source edits rule:** Enforced throughout the entire QA run. Only files under `/qa/` were created/updated.
- **Final synthesis:** `/qa/SUMMARY.md`
