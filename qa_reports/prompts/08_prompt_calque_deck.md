# Master Engineering Prompt — Studio 8: Calque Deck (`/app/deck`, `/deck-live/:id`, `/room/:id`)
**Target Competitor Benchmark**: **Pitch** & **Gamma**  
**Primary Files**:  
- `src/components/deck/DeckStudioApp.tsx`, `src/components/deck/DeckSlideStage.tsx`, `src/components/deck/DeckPresenterModal.tsx`  
- `src/components/deck/DeckPublicRoutes.tsx`, `src/components/deck/DeckInspectorPanel.tsx`, `src/components/deck/DeckModalsAndPanels.tsx`  
- `src/utils/deckEngine.ts`, `src/utils/crossAppBridgeEngine.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Upgrade **Calque Deck (`/app/deck`, `/deck-live/:id`, `/room/:id`)** into a polished **Pitch + Gamma** interactive presentation platform by fixing Dark Mode portal legibility, stage-clipping the Presenter laser pointer, smoothing left-rail slide drag-and-drop, guaranteeing live poll vote persistence across newly inserted slides, and adding layout morphing + `.pptx` export.
>
> ### 1. Exact Bugs & Visual Defects to Fix (Zero Tolerance)
> 1. **Fix Dark-on-Dark Trace Portals in Dark Mode Slides (`DeckSlideStage.tsx:699-718`)**:
>    - **Bug**: Embedding a Calque Trace board portal inside a Dark Mode slide renders dark ink strokes/shapes over dark card surfaces, leaving the embedded sketch illegible.
>    - **Required Fix**: Apply dark-theme color adaptation (`harmonize/adapt stroke & background` via CSS filter or SVG/element stroke inversion helper in `deckEngine.ts` / `SceneThumbnailSVG.tsx`) inside Dark Mode slide portals (`#141416` dark slate portal container with light high-contrast strokes `#e4e4e7` / `#c5b0f4`), so embedded Trace/Schema/Flow previews look crisp on dark slides!
> 2. **Clip Presenter Laser Pointer Inside `16:9` Slide Stage (`DeckPresenterModal.tsx:1027-1035`)**:
>    - **Bug**: Holding `L` and moving toward the top of Presenter Mode draws the fixed red laser dot over the top Presenter control bar (`End Show`, timer controls) instead of confining it to the slide.
>    - **Required Fix**: Scope the SVG/canvas laser dot & fading trail (`overflow-hidden` inside the `aspect-video` slide stage ref) with relative normalized `(x%, y%)` coordinates cleanly clamped to `[0%, 100%]` of the slide stage. This also guarantees pixel-accurate laser sync across different screen aspect ratios on `/deck-live/:id` audience views!
> 3. **Persist Ephemeral Poll Votes Cleanly on Newly Inserted `/poll` Slides (`DeckStudioApp.tsx`, `DeckPublicRoutes.tsx`, `deckEngine.ts`)**:
>    - **Bug**: While saved poll slides persist votes across reload via `commitDeckState`, inserting a new `/poll` slide via Slash Insert and casting live votes immediately without saving/flushing before reload showed `voteAfterReload: null` in automated reload checks.
>    - **Required Fix**: Auto-commit newly inserted `/poll` slides immediately to both server (`/api/workspace/state` / live room store) and IndexedDB upon creation *and* sync incoming WebSocket audience votes (`deck-live:vote`) back into persisted `deckState` immediately so refreshing Presenter, Editor, or Audience tabs always restores exact vote counts and percentages.
> 4. **Improve Left-Rail Drag-and-Drop Reorder Feedback & Dark Mode `← Prev` Contrast (`DeckStudioApp.tsx:1110`, `DeckModalsAndPanels.tsx`)**:
>    - Upgrade left-rail slide reordering with generous drop zones + a vivid 2px accent drop-indicator line between slides (before/after) + keyboard `Alt+Up / Alt+Down` slide reorder shortcuts.
>    - Fix disabled `← Prev` / `Next →` contrast in Dark Mode so disabled state still has clear hairline border and readable muted ink instead of merging flat into the background.
>
> ### 2. Missing Features & Subfeatures vs. Pitch & Gamma (Implement All)
> 1. **1-Click Non-Destructive Slide Layout Switcher (`DeckInspectorPanel.tsx`, `deckEngine.ts`)**:
>    - Select any slide and click **"Switch Layout"** (`Title`, `KPI Metric Trio`, `2-Column Comparison`, `Quote + Visual`, `Portal Split`) while **automatically preserving existing title, body, bullets, and portal references** rather than spawning a blank slide (Gamma/Pitch essential!).
> 2. **Fluid Gamma Smart Card Blocks (`DeckSlideStage.tsx`)**:
>    - Add expandable toggles, stat callout rows, numbered timeline steps, and responsive 2/3-column card grids that auto-balance text height without overlapping slide edges.
> 3. **Native `.pptx` PowerPoint Export Alongside 16:9 Vector PDF (`deckEngine.ts`)**:
>    - Add pure-TS Office Open XML (`.pptx`) generator (or crisp slide-by-slide ZIP/XML packager) exporting headings, bullets, KPI blocks, and embedded PNG/SVG portals cleanly into editable PowerPoint slides!
> 4. **Pitch-Style Slide Ownership, Status Workflow & Per-Slide Dwell Funnel (`DeckStudioApp.tsx`)**:
>    - Allow assigning an owner (`Maya`, `Alex`) + status (`Draft`, `In Review`, `Approved`) directly on each left-rail slide thumbnail, and show per-viewer dwell/drop-off funnels inside `Analytics 4`.
> 5. **Rich Embed Block (`/embed` — YouTube / Loom / Figma / Live URL)**:
>    - Support safe sandboxed live iframe cards on slides for interactive product demos during presentations.
>
> ### 3. UI/UX & Multi-Tab Consistency
> - Verify `Ctrl+P` / `Cmd+P` Presenter shortcut, `<1024px` accessible Speaker Notes, `Smooth Push` 60fps arrow-key transitions, `/deck-live/:id` multi-tab sync + vote deduplication, and `/room/:id` anchored comments + `Approve Slide Deck`.
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`deckEngine.test.ts`): non-destructive layout switcher preserving text/portal data, poll vote deduplication + state serialization, `.pptx` XML structure sanity, and relative `[0..1]` laser coordinate normalization.
> - Live Playwright Verification:
>   1. Insert `/poll` slide -> open `/deck-live/:id` in Tab 2 -> cast vote -> reload Tab 1 & Tab 2 immediately -> verify votes & percentages persist identically!
>   2. Insert `+ Portal` (Trace wireframe) -> toggle Dark Mode -> confirm legible contrast inside portal frame (`>= 4.5:1`).
>   3. Press `Ctrl+P` -> hold `L` & drag laser cursor to top edge of viewport -> confirm laser dot clamps inside `16:9` slide stage without covering Presenter header controls.
>   4. Drag slide #3 above slide #1 in left rail using drop indicator -> verify slide order + numbers update -> export Vector PDF & `.pptx`.
