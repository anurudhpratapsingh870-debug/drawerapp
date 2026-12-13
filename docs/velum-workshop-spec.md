# Velum Workshop Specification — Stage 2 FigJam & Miro Parity

## 1. Objective & Sources Verified
Velum Workshop (`/app/workshop`) delivers collaborative whiteboard ideation, facilitation, and convergence with the tactile clarity and mechanics documented in FigJam and Miro:
- **Sticky notes & rapid ideation**: Figma Help Center (*Guide to FigJam* `1500004362321`, *Sticky notes in FigJam* `1500004414322`)
- **Sections & organization**: Figma Help Center (*Organize your FigJam board with sections* `4939765379351`)
- **Voting sessions & timer**: Figma Help Center (*Run voting sessions in FigJam* `9359912208663`)
- **Stamps, emotes & cursor chat**: Guide to FigJam (`1500004362321`) + Miro collaborative clustering patterns

---

## 2. Baseline Visual & Working Audit (Captured `.playwright-cli/baseline-workshop-canvas.png`)
Inspecting our existing `/app/workshop` implementation surfaced specific craft and behavioral gaps:
1. **Left Creation Dock emoji craft defect**: Button #10 rendered a raw yellow OS emoji (`💡`) inline next to crisp monochrome SVG icons. Replace with a crisp custom monochrome Stamp icon (`IconStamp`) while displaying an armed stamp badge only when a user arms a stamp.
2. **Disconnected retro columns (`scene_sprint_retro`)**: The seed board's `"What went well"`, `"Needs attention"`, and `"Next sprint bets"` cards used plain `rectangle` + loose `text` headers instead of real interactive `frame` sections. Dragging a section left stickies behind.
3. **Plain dashed `frame` rendering**: In Workshop mode, `frame` needs true **Section** presentation — soft tinted rounded container, crisp colored border, top-left pill header tab, double-click header rename, and **Hide/Reveal section contents** curtain (`sectionCollapsed`).
4. **Sticky rapid-ideation gaps**:
   - Dropping a sticky via `N` / `S` canvas click did not auto-focus the inline text editor.
   - Pressing `Cmd/Ctrl + Enter` while typing inside a sticky only closed editing instead of FigJam's signature rapid-ideation flow (commit + create & focus adjacent sibling sticky preserving color & author).
   - Workshop floating quick-bar (`SelectionQuickBar`) lacked instant sticky pastel swatches popover, font family (`Nunito` / `Excalifont` / `Mono`), sticky size (`Square` / `Wide`), **Author signature toggle (`hideAuthor`)**, **Create Section from selection (`Shift+S`)**, and **Organize (Cluster Color / Cluster Votes / Cluster Topics / Summarize)** popover.
5. **Voting, Timer & Facilitation gaps**:
   - `votingSession.blindMode` existed in data types/renderer but had no toggle in the UI, nor did the popover allow setting a voting prompt/topic or ending voting to reveal a ranked **1st / 2nd / 3rd Results Summary** with jump-to-card navigation.
   - Timer lacked a quick **+1m** extension control and optional subtle Web Audio completion chime.
   - Stamps flyout lacked **Emotes** (animated floating canvas burst) and **Cursor Chat** (temporary speech pill following the cursor).
   - Workshop phase strip (`Ideate / Cluster / Decide`) only emitted a toast instead of surfacing quick contextual facilitation actions.

---

## 3. Target Architecture & Behavioral Spec

### A. Stickies & Rapid Ideation
- **Quick Drop & Edit**: Clicking on the canvas with `sticky` tool immediately opens inline editing on the new sticky (`startInlineTextEditing`).
- **Rapid Sibling Creation (`Cmd/Ctrl + Enter`)**: While editing a sticky note (not starting with `/` or `->` flow syntax), `Cmd/Ctrl + Enter` commits the current note and creates an adjacent sibling sticky (`createSiblingStickyElement`) to the right (or next row) with matching color & author, immediately focused for typing.
- **Sticky Contextual Quick-Bar** (`SelectionQuickBar` in `workshop` mode):
  - **Color Swatches Popover**: Instant 1-click access to `WORKSHOP_STICKY_PALETTE` (Warm Butter, Mint Leaf, Sky Ice, Blush Coral, Lavender Mist, Peach Glow).
  - **Font Family & Text Size**: Cycle `Simple (Nunito)` / `Hand (Excalifont)` / `Code (Mono)` + `A- / A+` font sizing or `Square (212×212)` vs `Wide (300×176)` shape proportion.
  - **Bold & Alignment / Checklist**: Quick text emphasis and list toggle.
  - **Author Signature Toggle**: Per FigJam docs, toggles `@authorTag` visibility (`hideAuthor?: boolean`).
  - **Pin Vote / React** when relevant, plus **Create Section (`Shift+S`)**, **Organize (`By Color`, `By Votes`, `AI Summarize`)**, **Duplicate**, **Lock**, **Delete**.

### B. Real Sections (`type: 'frame'`, `frameStyle: 'section'`)
- **Visual Spec**: Rounded rectangle (`16px` radius), subtle fill (`8%–18%` tint or custom section palette), `1.5px` crisp border, and a colored top-left pill header tab (`frameName`).
- **Container Drag**: Moving a section automatically moves all elements whose centers sit inside the section bounds (`expandSelectionWithFrameChildren`).
- **Hide / Reveal Section**: Toggling `sectionCollapsed` renders a clean translucent privacy veil inside the section (`"Section hidden · Click Reveal to show"`), hiding sticky notes inside until unhidden.
- **Wrap Selection (`Shift+S` or Quick-Bar)**: Computes tight padded bounding box around selected items and creates a real labeled section behind them (`wrapSelectionInSection`).
- **Double-Click Header**: Double-clicking the section header pill renames the section inline (or via promptless inline input).
- **Seed Data Upgrade**: `scene_sprint_retro` uses real `type: 'frame'` (`frameStyle: 'section'`) containers for *What went well*, *Needs attention*, and *Next sprint bets*.

### C. Voting Sessions, Leaderboard & Timer
- **Dot-Voting Setup Popover**:
  - Editable **Voting Topic / Prompt** (`votingSession.prompt`)
  - Votes per participant selector (`3`, `5`, `8`)
  - **Blind Voting** toggle (`votingSession.blindMode` — masks dot counts & avatars on cards while voting is active)
  - **Start Voting** / **End Voting & Show Results** CTA
- **Results Panel**: Ending a voting session reveals a ranked leaderboard (`1st`, `2nd`, `3rd`...) computed via `buildVotingLeaderboard(elements)` showing vote counts, percentages, and click-to-pan canvas focus + winner highlight rings.
- **Timer**: Presets (`1m`, `3m`, `5m`, `10m`), live floating pill when running, **+1m** quick add button on both the running pill and popover, plus an optional Web Audio chime when reaching `00:00`.

### D. Stamps, Emotes Burst, Cursor Chat & AI Organize
- **Left Dock (`WorkshopBoardShell`)**: Crisp monochrome `IconStamp` SVG instead of `💡`; keyboard `E` opens Stamps/Emotes in Workshop mode; `N` / `S` opens sticky placement.
- **Stamps & Emotes Flyout**:
  - **Stamps**: Persistent reaction badges dropped onto board or stamped onto cards.
  - **Emotes**: Fires rising temporary floating reaction particles across the viewport (`❤️`, `🔥`, `👏`, `🎉`, `🚀`).
- **Cursor Chat**: Quick input bubble (`C` stays comment pin; header/flyout or `/` quick chat pill triggers ephemeral cursor speech bubble following pointer on canvas).
- **Cluster & Summarize**:
  - Deterministic clustering by **Color**, **Vote Count**, or **Author/Sentiment** wraps each group into real `frame` sections (`sortOrClusterStickiesIntoSections`).
  - **Summarize Board / Selection**: Generates a clean Workshop Summary Card backed by `/api/ai/analyze` (`synthesize`) with fast deterministic client fallback (`summarizeWorkshopStickiesLocally`).

### E. Persistence Parity
All Workshop properties (`hideAuthor`, `sectionCollapsed`, `frameStyle`, `votes`, `voteDots`, `reactions`, `votingSession.prompt`, `votingSession.blindMode`) serialize cleanly through IndexedDB, Express `/api/workspace/scenes/:sceneId`, and `cloudWorkspaceService.ts` (`sanitizeElementsForFirestore` + `appState`).
