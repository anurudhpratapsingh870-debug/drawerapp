# QA Report — Studio 10: `deck` (`/app/deck` + Public Routes)
**FCP:** `392 ms` | **DCL:** `367 ms` | **Console Errors:** `0` on editor (`1` expected 404 each on invalid public IDs) | **Unlabeled:** `0` | **Small Targets (<44px):** `7` / 33 | **Mobile Clipped:** **`Play-All Slides`**
- **Desktop Light (`deck_default_light_desktop.png`):** Crisp 16:9 slide editor, narration panel, speaker notes, walkthrough chapters.
- **Public 404 routes (`deck_public-live_missing_desktop.png`, `room`, `embed`):** All 3 degrade cleanly with clear CTAs (`Return to Calque` / `Return to Workspace`).
- **Real bugs:** `Play-All Slides` clips past right edge on `375px` mobile (`BUG-DCK-001`, **Major**); dark mode keeps slides `01–04` pure white on black (`BUG-DCK-002`, **Major**); floating AI prompt bar covers speaker notes/chapters (`BUG-DCK-003`, **Minor**); theme mismatch between light `deck-live`/`room` 404 and dark `embed` 404 (`BUG-DCK-004`, **Polish**).
