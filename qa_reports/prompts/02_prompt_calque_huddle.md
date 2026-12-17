# V2 Master Engineering Prompt — Studio 2: Calque Huddle (`/app/workshop`)
**Target Competitor Benchmark**: **FigJam** & **Miro**  
**Primary Files**:  
- `src/components/shells/WorkshopBoardShell.tsx`, `src/components/WhiteboardEditor.tsx`, `src/components/SelectionQuickBar.tsx`  
- `src/components/workshop/MagicSortPopover.tsx`, `src/components/workshop/BulkStickyModal.tsx`, `src/components/workshop/WorkshopAiAssistModal.tsx`  
- `src/components/workshop/WorkshopBreakoutOverlays.tsx`, `src/components/workshop/WorkshopCommentsDrawer.tsx`, `src/components/workshop/WorkshopEstimationModal.tsx`, `src/components/workshop/WorkshopRandomizerPopover.tsx`, `src/components/workshop/TalktrackModal.tsx`  
- `src/utils/huddleEngine.ts`, `src/utils/workshopPhase1Engine.ts`, `src/utils/workshopPhase2Engine.ts`, `src/utils/workshopPhase3Engine.ts`, `src/utils/workshopProEngine.ts`, `src/utils/workshopFacilitationEngine.ts`, `src/utils/highFiveEngine.ts`, `src/utils/canvasAudioEngine.ts`, `src/utils/crossAppBridgeEngine.ts`

---

## Copy-Paste AI Studio Prompt (Run 1 Studio Per Session)

> Upgrade **Calque Huddle (`/app/workshop`)** into a **9.8/10 FigJam + Miro** collaborative workshop studio. Execute strictly across **Phase A → Phase D** without regressing any existing unit tests (`src/utils/*.test.ts`).
>
> ---
>
> ## PHASE A: Verified Bugfixes, Clickflow Unification & Micro-UI Polish
>
> ### A1. Critical Bugs & Split Clickflows to Fix
> 1. **Unify `SelectionQuickBar` Clustering & `MagicSortPopover` Tag Sorting (`SelectionQuickBar.tsx`, `MagicSortPopover.tsx`, `huddleEngine.ts`)**:
>    - **Root Bug**: Users lasso-select stickies containing `#frontend` / `#database` tags and click **`Cluster by Theme`** (`SelectionQuickBar.tsx:995`), which runs `sentiment` heuristics and ignores `#tags`. Meanwhile **`Sort by Tag`** (`MagicSortPopover.tsx:121`) is buried inside the left `Sticky` creation flyout!
>    - **Exact Fix**:
>      - Put a unified **`Magic Sort ▾`** split menu directly on **`SelectionQuickBar.tsx`** whenever >=2 stickies (`type: 'sticky'` OR `shapeVariant === 'sticky'`) are selected: **Sort by Tag (`#tag`)**, **Sort by Color**, **Sort by Author**, **Sort by Votes**, **Cluster by Theme (Semantic)**.
>      - Parse all `#tag` tokens cleanly, cluster case-insensitively (`#frontend`, `#database`, `Untagged`) into labeled column sections with smooth animated position transitions (`220ms ease-out`) and a 1-click **"Undo Sort"** toast!
> 2. **Eliminate Blind Dot-Voting Count Leak (`SelectionQuickBar.tsx`, `workshopPhase1Engine.ts`)**:
>    - **Root Bug**: While Dot-Voting **Blind Mode** is ON, clicking/selecting any sticky exposes **`+1 Vote · 1`** inside the selection toolbar before Reveal.
>    - **Exact Fix**: While `votingState.blindMode && !votingState.revealed`, redact aggregate counts across canvas sticky badges, selection bars, tables, and exports—showing *only* the current user's private votes (`My vote: 1`). Reveal computes ranks `#1`, `#2`, `#3` and launches confetti cleanly.
> 3. **Fix Wide/Resized Stickies Ignored by `2×2 Priority Matrix` (`huddleEngine.ts`, `workshopPhase1Engine.ts`)**:
>    - Switch 2×2 Matrix (`Value vs. Complexity`) and Section quadrant assignment to **center-point hit-testing + >=50% bounding overlap** so widened stickies (`width: 280–400px`) dragged into `"Major Bets"` snap to internal grid slots and increment quadrant counters immediately on drop and decrement on delete.
> 4. **Rebuild 1-to-5 Team Alignment Scale Widget (`WorkshopBoardShell.tsx`, `workshopPhase1Engine.ts`)**:
>    - Render draggable numbered participant tokens (`1`..`5`) with avatar initials that snap smoothly along the `1 (Low)` → `5 (High)` horizontal track.
>    - Place the real-time distribution histogram cleanly *above or below* the track with dedicated vertical spacing so bars **never** overlap widget header text at any zoom level.
> 5. **Fix `1280offscreenTop=1` Layout Leak (`WorkshopBoardShell.tsx`)**:
>    - Audit all floating HUD/toolbar/tooltip wrappers on `/app/workshop` at `1280×800`, `1440×900`, and `900×800` so every visible element stays strictly inside `y >= 0` (`1280offscreenTop=0`).
>
> ### A2. Small-UI Details & Micro-Interactions ("Paper-Cut Elimination")
> - **Hover Tooltips with Keycaps**: Every left-dock button (`Select (V)`, `Sticky (S)`, `Text (T)`, `Arrow (A)`, `Pen (P)`, `Frame (F)`, `Timer`, `Comment (C)`) shows crisp tooltip + subtle shortcut pill after `350ms` hover.
> - **Sticky Author & Timestamp Pill Toggle**: Clean bottom-left corner toggle `"Show Authors"` so teams can switch between anonymous ideation and attributed notes cleanly.
> - **Cursor Feedback & Snap Guides**: Show `grab`/`grabbing` cursors when dragging stickies into frames/matrices; render crisp `--velum-snap-guide` magnetic alignment lines and `"8 items selected"` pill badge.
> - **Actionable Undo Toasts**: Performing Magic Sort, Explode Table → Stickies, Convert Stickies → Table, or Clear Votes displays a bottom toast with 1-click **`Undo`**.
> - **Empty States & Dark Mode**: Every drawer (Timer, Voting, Icebreaker, Comments, Breakout) handles empty states gracefully, closes cleanly on `Escape` and outside click, and uses `var(--velum-on-accent)` over `--velum-accent` (`#dceeb1` lime in Dark Mode).
>
> ---
>
> ## PHASE B: Bare-Minimum Competitor Parity Checklist (FigJam + Miro)
> 1. **Sticky Quick-Spawn (`+` Handles & `Tab`/`Enter`)**: Selecting a sticky shows 4 magnetic `+` side handles (`Top/Right/Bottom/Left`); clicking a handle spawns & arrow-wires a sibling sticky in 1 click and enters text edit immediately.
> 2. **Jump-to-Frame Outline Sidebar**: Toggleable left Frame Index listing all frames/sections (`Icebreaker`, `2×2 Matrix`, `Breakout Group 1`) with 1-click smooth pan-and-zoom (`Presentation Step` order support).
> 3. **Focus Timer Enhancements (`canvasAudioEngine.ts`)**: Add **`+1m` quick extend**, **Pause / Resume / Reset**, live **soundscape audio preview button**, mute toggle, and synced floating pill visible while panning away.
> 4. **FigJam High-Five & Stamp Radial Wheel (`highFiveEngine.ts`)**: Hold `H` + shake/collide cursors for High-Five particle burst + optional sound; Stamp Wheel (`👍`, `❤️`, `🔥`, `👀`, `✅`, `🎉`) spawns spring-bouncing reactions that tally cleanly per sticky.
> 5. **Tactile Mind Map Branching (`workshopProEngine.ts`)**: Inside Huddle, pressing `Tab` spawns a curved colorful child branch and `Enter` spawns a sibling branch with auto-tree rebalancing (no manual overlapping).
> 6. **CSV / Spreadsheet Paste Prompt & Markdown Export**: Pasting multi-line TSV/CSV offers `"Paste as Sticky Matrix"` vs `"Paste as Table"`; `"Export Workshop Summary (.md)"` compiles frames, top voted stickies (`#1–#5`), Action Items, and open comment threads cleanly.
> 7. **Strict Facilitator Guardrails**: Participant mode locks `Alt+L` layer unlock/delete on Facilitator-locked frames (`canModifyElementLock`) and blocks `Reveal` in both Private Brainstorming and Blind Voting.
>
> ---
>
> ## PHASE C: "Above the Competition" Moat Feature
> - **Top-Voted Ideas → 1-Click Plan Tasks (`crossAppBridgeEngine.ts`, `WorkshopBoardShell.tsx`)**:
>   - Inside the Voting Leaderboard / Matrix `"Major Bets"` header, add **`Send Top Voted to Calque Plan →`** which converts selected/winning stickies into structured Backlog/Kanban tasks (preserving `#tags` as Labels, vote rank as Priority `P0/P1`, and author as Reporter) and links directly to the target Plan board!
>
> ---
>
> ## PHASE D: Mandatory Unit & Playwright Verification Gates
> - **Unit Tests**: Extend `huddleEngine.test.ts` / `workshopPhase2Engine.test.ts` covering wide-sticky (`width: 320`) center-point 2×2 Matrix counting, `#tag` extraction sorting across `type: 'sticky'` and rectangles, blind-vote UI redaction helper, and Top-Voted → Plan bridge mapping.
> - **Playwright E2E Checklist (`http://localhost:3000/app/workshop`)**:
>   1. `Shift+S` Bulk Stickies (`6` lines, `3` columns, `Warm Coral`) → verify Warm Coral color preserved + `Escape` closes modal.
>   2. Create 6 stickies with `#frontend` / `#database` → lasso-select all → click **`Sort by Tag`** inside `SelectionQuickBar` → verify labeled `#frontend` / `#database` columns + `Undo` restores scatter.
>   3. Start Blind Dot-Voting (`3` votes) → vote → select sticky before reveal → verify zero aggregate count leak (`+1 Vote · 1` hidden) → Reveal → verify confetti + `#1`/`#2` badges.
>   4. Widen a sticky (`320px`) → drag into `Major Bets` → verify counter increments cleanly.
>   5. Alignment Scale: drag numbered token to `4` → verify zero histogram overlap.
>   6. Verify `1280×800` Light & Dark sweeps report `1280offscreenTop=0`, `0` console errors, `>= 4.5:1` contrast.
