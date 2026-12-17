# Master Engineering Prompt — Studio 2: Calque Huddle (`/app/workshop`)
**Target Competitor Benchmark**: **FigJam** & **Miro**  
**Primary Files**:  
- `src/components/shells/WorkshopBoardShell.tsx`, `src/components/WhiteboardEditor.tsx`, `src/components/SelectionQuickBar.tsx`  
- `src/components/workshop/MagicSortPopover.tsx`, `src/components/workshop/BulkStickyModal.tsx`  
- `src/components/workshop/WorkshopAiAssistModal.tsx`, `src/components/workshop/WorkshopBreakoutOverlays.tsx`, `src/components/workshop/WorkshopEstimationModal.tsx`, `src/components/workshop/TalktrackModal.tsx`  
- `src/utils/huddleEngine.ts`, `src/utils/workshopPhase1Engine.ts`, `src/utils/workshopPhase2Engine.ts`, `src/utils/workshopPhase3Engine.ts`, `src/utils/workshopProEngine.ts`, `src/utils/workshopFacilitationEngine.ts`, `src/utils/highFiveEngine.ts`, `src/utils/canvasAudioEngine.ts`

---

## Copy-Paste AI Studio / Engineering Prompt

> Upgrade **Calque Huddle (`/app/workshop`)** into a true paid **FigJam + Miro** collaborative workshop studio by unifying split sticky-sorting workflows, hardening blind-voting secrecy, upgrading interactive facilitator widgets to tactile drag physics, and eliminating layout edge leaks.
>
> ### 1. Exact Bugs, Clickflow Splits & Broken Workflows to Fix
> 1. **Unify `SelectionQuickBar` Clustering & `MagicSortPopover` Tag Sorting (`SelectionQuickBar.tsx`, `MagicSortPopover.tsx`, `huddleEngine.ts`)**:
>    - **Problem**: Users select scattered `#frontend` / `#database` stickies on canvas and click **`Cluster by Theme`** (`SelectionQuickBar.tsx:995`), which runs `sentiment` clustering and ignores `#tags`. Meanwhile **`Sort by Tag`** (`MagicSortPopover.tsx:121`) is hidden inside the left `Sticky` creation flyout!
>    - **Required Fix**:
>      - Expose **`Sort by Tag (#)`**, **`Sort by Color`**, **`Sort by Author`**, **`Sort by Votes`**, and **`Cluster by Theme (AI/Semantic)`** directly in a clean dropdown/popover inside **`SelectionQuickBar.tsx`** whenever >=2 stickies are selected!
>      - Ensure `Cluster by Theme` / `Sort by Tag` parses `#tag` tokens (e.g., `#frontend`, `#database`, `#backend`, `#p0`) inside sticky text cleanly for both `type: 'sticky'` and sticky rectangles, spawning crisp labeled columns (`#frontend`, `#database`, `Untagged`) with zero overlap and animated smooth-glide transitions.
> 2. **Fix Blind Dot-Voting Count Leak on Selection (`SelectionQuickBar.tsx`, `workshopPhase1Engine.ts`)**:
>    - When **Dot-Voting** is active with **Blind Mode ON**, clicking/selecting a sticky must **NOT** reveal other participants' vote totals (currently `+1 Vote · 1` leaks in the selection badge before Reveal!).
>    - **Required Fix**: While `votingState.blindMode && !votingState.revealed`, show *only* the current user's own `+1 / -1` local dot feedback (`You: 1 vote`) and completely hide aggregate votes across canvas sticky badges, selection bars, and exports until Facilitator clicks **Reveal Results** (which triggers confetti + `#1 / #2` rank badges).
> 3. **Fix Wide/Resized Stickies Ignored by `2×2 Priority Matrix` (`huddleEngine.ts`, `workshopPhase1Engine.ts`)**:
>    - Manually widened or resized stickies dragged into `"Major Bets"` currently fail strict containment checks and keep quadrant counters at `0`.
>    - **Required Fix**: Switch 2×2 Priority Matrix & Section containment geometry to **center-point hit-testing + >=50% bounding-box overlap**, snap cleanly to internal quadrant grid slots, auto-expand or neatly reflow inside `"Major Bets"`, `"Quick Wins"`, `"Fill-Ins"`, `"Thankless Tasks"`, and recalculate counters immediately on drag end & delete.
> 4. **Fix 1-to-5 Team Alignment Scale Draggable Tokens & Header Overlap**:
>    - Replace static button clicks / cramped bar overlays with tactile **draggable numbered avatar/voter tokens** that snap cleanly to slots `1`, `2`, `3`, `4 (High)`, `5`, plus a cleanly separated live distribution histogram bar placed below the scale track with **zero text/header overlap** at any zoom level.
> 5. **Fix Layout Sweep `1280offscreenTop=1` (`WorkshopBoardShell.tsx`)**:
>    - Audit vertical top positioning of floating controls/tooltips inside `/app/workshop` at `1280×800` so no interactive or visible auxiliary element sits above `y = 0` (`1280offscreenTop=0`).
>
> ### 2. Missing Features & Subfeatures vs. FigJam & Miro (Implement All)
> 1. **FigJam Playful Collab Physics (`highFiveEngine.ts`, Cursor Chat, Stamps)**:
>    - Wire `highFiveEngine.ts` cleanly so holding **`H`** + colliding cursors triggers crisp FigJam-style High-Five burst animation + subtle audio cue (`canvasAudioEngine.ts`).
>    - Upgrade **Stamp Wheel (`S` / Stamp tool)**: radial FigJam stamp selector (`👍`, `❤️`, `🔥`, `👀`, `✅`, `🎉`) with mouse-click bursts spawning floating spring-animated emoji particles + incrementing sticky reaction pills.
>    - Ensure Ephemeral Cursor Chat (`/`) supports multi-line wrap up to 140 chars, color-matched participant pill, smooth 6s fadeout, and instant `Escape` cancel.
> 2. **Smart Connector Mind Mapping & Diagramming in Huddle (`workshopProEngine.ts`)**:
>    - Support `Tab` (child branch) and `Enter` (sibling branch) from any Mind Map node with auto-tree spacing (no overlap), collapse/expand node subtrees, and curved colorful FigJam-style branch splines.
> 3. **Miro Breakout Rooms, Talktrack Async Walkthroughs & Planning Poker (`WorkshopBreakoutOverlays.tsx`, `TalktrackModal.tsx`, `WorkshopEstimationModal.tsx`)**:
>    - Ensure Breakout Rooms create real isolated pages with timer broadcast countdown (`"2m remaining"`) and 1-click **"Recall All Groups to Main Room"** organizing outputs into clean labeled frames.
>    - Wire **Focus Timer + Web Audio Soundscapes** (`Lo-Fi Ambient Beats`, `Rain`, `Focus Pulse`, volume slider, mute toggle, custom `MM:SS` preset, `0:00` gentle gong) cleanly with visual countdown pill synced across participant tabs.
> 4. **Rich Sticky Authoring UX (`BulkStickyModal.tsx`, Inline Templates, Connectors)**:
>    - Selecting a sticky shows 4 magnetic side `+` quick-add handles (`Top/Right/Bottom/Left`) that spawn & wire a neighbor sticky in 1 click (Miro parity).
>    - Support `Paste CSV/TSV` directly onto canvas (`Ctrl+V` 2D lines) → prompt `"Paste as Sticky Grid"` or `"Paste as Rich Table"`.
>
> ### 3. UI/UX, Dark Mode & RBAC Standards
> - Preserve strict **Facilitator Super-Lock** across Layers drawer (`Alt+L`), Selection bar, and right-click context menu when acting as Participant; block `Reveal` buttons in Private Brainstorm & Blind Voting for non-facilitators.
> - Ensure all Workshop accent pills (`--velum-accent: #dceeb1` dark mode lime) use `--velum-on-accent` (`#0a0a0b`) for WCAG AA contrast.
>
> ### 4. Required Unit & Live Verification Tests
> - Unit tests (`huddleEngine.test.ts` / `workshopPhase2Engine.test.ts`): center-point 2×2 Matrix snapping with wide stickies (`width: 320`), `#tag` extraction (`#frontend`, `#database`), and blind-mode vote redaction helper.
> - Live Playwright Verification:
>   1. `Shift+S` Bulk Stickies (`6` lines, `3` columns, Warm Coral) + `Escape` close test.
>   2. Lasso select `#frontend`/`#database` stickies → click `Sort by Tag` directly from `SelectionQuickBar` → verify columnar grouping.
>   3. Blind Dot-Voting: cast votes, select sticky before reveal -> verify aggregate vote count is hidden (`0` leak) -> Reveal -> verify confetti + `#1`/`#2` rank badges.
>   4. Resize a sticky wide (`320px`) -> drop into `Major Bets` -> verify `Major Bets` counter increments accurately.
>   5. Alignment Scale: drag numbered token cleanly to `4` -> verify zero histogram/header overlap -> verify `0` console errors and `1280offscreenTop=0`.
