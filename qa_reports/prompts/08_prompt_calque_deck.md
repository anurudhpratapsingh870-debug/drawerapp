# V2 Master Engineering Prompt — Studio 8: Calque Deck (`/app/deck`, `/deck-live/:id`, `/room/:id`)
**Target Competitor Benchmark**: **Pitch** & **Gamma**  
**Primary Files**:  
- `src/components/deck/DeckStudioApp.tsx`, `src/components/deck/DeckSlideStage.tsx`, `src/components/deck/DeckPresenterModal.tsx`  
- `src/components/deck/DeckPublicRoutes.tsx`, `src/components/deck/DeckInspectorPanel.tsx`, `src/components/deck/DeckModalsAndPanels.tsx`  
- `src/utils/deckEngine.ts`, `src/utils/crossAppBridgeEngine.ts`, `src/components/SceneThumbnailSVG.tsx`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Upgrade **Calque Deck (`/app/deck`, `/deck-live/:id`, `/room/:id`)** into a **9.8/10 Pitch + Gamma** live storytelling platform. Execute strictly across **Phase A → Phase D** preserving `Ctrl+P` Presenter shortcut, `<1024px` speaker notes, WebSocket laser sync, `/room/:id` approvals, and Vector PDF export.
>
> ---
>
> ## PHASE A: Verified Bugfixes & Micro-UI Polish
>
> ### A1. Critical Bugs & Visual Defects to Fix
> 1. **Fix Dark-on-Dark Trace Portals Inside Dark Mode Slides (`DeckSlideStage.tsx:699-718`, `SceneThumbnailSVG.tsx`)**:
>    - **Root Bug**: Embedding a **Calque Trace** board via `+ Portal` or `Storyteller` into a Dark Mode slide renders black/dark ink strokes over dark surfaces, making wireframes almost invisible.
>    - **Exact Fix**: Pass explicit Dark Mode theme harmonization into embedded `SceneThumbnailSVG` / portal containers inside `DeckSlideStage.tsx` so dark ink lines (`#000000` / `#1e293b`) automatically adapt cleanly to luminous light slate strokes (`#e4e4e7` / `#c5b0f4`) inside high-contrast `#141416` Dark Mode slide portal frames!
> 2. **Clamp Presenter Laser Pointer Inside `16:9` Slide Bounds (`DeckPresenterModal.tsx:1027-1035`)**:
>    - **Root Bug**: Holding `L` and moving near the top of Presenter Mode draws the fixed red laser dot *on top of* the Presenter header/controls bar.
>    - **Exact Fix**: Scope laser dot + fading SVG trail strictly inside the `aspect-video` slide stage container (`overflow-hidden` relative coordinates `[0..1, 0..1]`), clamping pointers at `[0%, 100%]` so top presenter controls remain untouched *and* WebSocket sync to `/deck-live/:id` maps identically on every screen resolution!
> 3. **Guarantee Reload Persistence on Freshly Inserted `/poll` Live Sessions (`DeckStudioApp.tsx`, `DeckPublicRoutes.tsx`, `deckEngine.ts`)**:
>    - Ensure inserting a `/poll` slide via `/` menu commits the poll slide immediately to persisted storage (`/api/workspace/state` + IndexedDB) *and* flushes incoming WebSocket audience votes (`deck-live:vote`) cleanly into persisted `deckState` so reloading Presenter, Editor, or Audience tabs immediately preserves exact tallies & bars (`pollPersistedAfterReload: true`).
> 4. **Upgrade Left-Rail Drag Reorder Feedback & Dark Mode Disabled Controls (`DeckStudioApp.tsx:1110`, `DeckModalsAndPanels.tsx`)**:
>    - Replace narrow border-only drop targets with full-card top/bottom 50% hit-zone calculation displaying a sharp **`2px` `--velum-accent` insertion line** between target slides + `Alt+Up / Alt+Down` keyboard reorder shortcuts.
>    - Fix disabled `← Prev` / `Next →` buttons in Dark Mode to retain clear hairline borders and readable muted labels.
>
> ### A2. Small-UI Details & Micro-Interactions ("Pitch Studio Craft")
> - **Slide Undo / Redo Toast (`Cmd+Z`)**: Deleting, duplicating, or reordering slides supports full Undo (`"Deleted Slide 4 · Undo"`) cleanly.
> - **Slide Pacing Estimator (`Notes 3` & Presenter)**: Calculate estimated spoken duration per slide (`~130 wpm` based on speaker notes + bullet density) and show pacing alert if Presenter timer falls behind.
> - **Keyboard Slide Editing Flow**: Support `Escape` cascading exit from active text block → slide deselection → close modals cleanly; arrow keys smoothly preview `"Smooth Push"`, `"Morph"`, and `"Fade"` transitions right on stage.
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (Pitch + Gamma)
> 1. **1-Click Non-Destructive Layout Switcher (`DeckInspectorPanel.tsx`, `deckEngine.ts`)**:
>    - Switching a populated slide between `Title`, `KPI Metric Trio`, `2-Column Comparison`, `Quote + Visual`, and `Portal Split` **automatically maps & preserves existing headline, body bullets, KPIs, and attached portals** without wiping content cleanly (Gamma/Pitch core!).
> 2. **Presenter Freehand Pen & Highlighter Annotations During Live Talk (`DeckPresenterModal.tsx`)**:
>    - Toggle **`D` Draw** beside **`L` Laser** inside Presenter Mode to circle diagrams live in red/amber ink during calls (clears with `Clear Ink` or automatically on `Exit`, mirroring over WebSocket to `/deck-live/:id`).
> 3. **Native Editable `.pptx` PowerPoint Export (`deckEngine.ts`)**:
>    - Implement clean Office Open XML (`.pptx`) generator alongside Vector PDF (`16:9` slides exporting titles, structured bullet boxes, KPI cards, speaker notes, and high-res portal thumbnails).
> 4. **Global Brand Kit Master Styling (`Brand & Masters`)**:
>    - Changing Brand Kit Primary Color, Heading Font, or Footer Logo inside `Brand & Masters` applies live across **every** slide in the deck with 1 click (Pitch style).
> 5. **Slide Assignee, Per-Slide Workflow Status & Live Audience Q&A (`DeckStudioApp.tsx`, `DeckPublicRoutes.tsx`)**:
>    - Assign per-slide owners (`Alex`, `Maya`) + filter by status (`Draft / Review / Approved`); add an **`Audience Q&A`** tab inside `/deck-live/:id` where remote viewers submit & upvote questions visible live to Presenter!
> 6. **Gamma Interactive Card Blocks & Safe External Embeds**: Support expandable accordion toggle blocks, numbered step timelines, and sanitized YouTube / Loom / Figma embed blocks inside slides.
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Interactive Live Query Portals (`"Open & Edit Live Source"` + Real-Time Sync)**:
>   - Every Trace, Schema, Plan, Flow, and Atlas portal slide inside **Deck** (including `/room/:id` review links) renders an interactive snapshot that auto-refreshes whenever underlying studio boards change (zero stale screenshots, removing any leftover hardcoded prose mismatches like `"9 items / 77 pts"`), AND lets reviewers jump to/approve the exact linked studio board cleanly!
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests (`deckEngine.test.ts`)**: non-destructive layout switcher retaining existing text/portal fields, `.pptx` package structural validation, `[0..1]` clamped laser normalization, and slide Undo/Redo state history.
> - **Playwright E2E Checklist (`http://localhost:3000/app/deck`)**:
>   1. Insert `/poll` slide → open `/deck-live/:id` in Tab 2 → cast vote → reload both Tab 1 & Tab 2 immediately → confirm vote counts persist (`pollPersistedAfterReload: true`).
>   2. Add Trace portal slide → toggle Dark Mode → verify embedded Trace wireframe strokes pass `>= 4.5:1` contrast (no dark-on-dark loss).
>   3. Press `Ctrl+P` → hold `L` & drag laser pointer above the slide into the header toolbar area → confirm glowing laser dot stays clamped inside `aspect-video` slide box.
>   4. Drag slide #4 above slide #2 via left rail → confirm visual insertion line + clean reorder; switch slide layout without losing title text; test Vector PDF & `.pptx` export.
