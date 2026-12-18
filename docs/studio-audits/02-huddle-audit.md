# Calque Huddle (`workshop`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/shells/WorkshopBoardShell.tsx`, `src/components/WhiteboardEditor.tsx`, `src/components/workshop/BulkStickyModal.tsx`, `src/components/workshop/MagicSortPopover.tsx`, `src/components/workshop/TalktrackModal.tsx`, `src/components/workshop/WorkshopAiAssistModal.tsx`, `src/components/workshop/WorkshopBreakoutOverlays.tsx`, `src/components/workshop/WorkshopCommentsDrawer.tsx`, `src/components/workshop/WorkshopEstimationModal.tsx`, `src/components/workshop/WorkshopRandomizerPopover.tsx`, `src/utils/huddleEngine.ts`, `src/utils/workshopFacilitationEngine.ts`, `src/utils/workshopPhase1Engine.ts`, `src/utils/workshopPhase2Engine.ts`, `src/utils/workshopPhase3Engine.ts`, `src/utils/workshopProEngine.ts`, `src/utils/workshopCanvasRenderer.ts`, `src/utils/highFiveEngine.ts`, `src/utils/canvasAudioEngine.ts`.

---

## A. Sticky Notes, Bulk Authoring & Affinity Clustering (`huddleEngine.ts`, `BulkStickyModal.tsx`, `MagicSortPopover.tsx`)

1. **`parseBulkStickies` drops extra spreadsheet columns (`line.split('\t')[0]`):** Pasting multi-column CSV/TSV feedback (`Feedback | Customer | ARR | Tag`) discards every column except column 0 instead of mapping columns into sticky `author`, `#tags`, color, or `sublabel` metadata.
2. **Duplicate ID risk in `parseBulkStickies` & `magicSortStickies`:** Using `Date.now()}_${index}` without random entropy can collide when batch-creating or scripting within the same millisecond.
3. **Hardcoded dark ink (`textColor: '#0f172a'`) fails with dark or saturated custom sticky colors:** Stickies pasted via `BulkStickyModal` hardcode dark ink and `angle` jitter without checking contrast luminance or respecting Dark Mode canvas preferences.
4. **`magicSortStickies` extracts only the first `#tag` (`match(/#([a-zA-Z0-9_-]+)/)`):** Stickies with multiple tags (`#auth #urgent #enterprise`) disappear from all secondary tag columns instead of showing cross-referenced tag badges or allowing multi-group duplication choice.
5. **Sorting overwrites existing canvas layout destructively without enclosing Section Frame:** `MagicSortPopover` moves stickies to fixed `originX = 100` columns and inserts orphan `text` headers without wrapping each column in a named Frame/Section container or preserving pre-sort coordinates for undoable "unsort".
6. **No "Private Authoring / Hide Notes Until Reveal" mode:** During classic Silent Brainstorming, every sticky typed by a collaborator renders live in plain sight—enabling groupthink instead of Miro/FigJam-style masked cards revealed by facilitator.
7. **No inline sticky templates (Action Item card, Question card, Assumption card, Hypothesis card):** Every sticky is identical blank paper instead of structured micro-templates with status chip + assignee chip.
8. **Auto-resize sticky text overflows or clips when pasted with >120 chars:** Canvas stickies grow poorly vertically on overflow instead of dynamic auto-height expansion or collapsible "Read more" truncation on zoom-out.
9. **Sticky author pill toggle (`showStickyAuthors`) lacks avatar color ring or timestamp:** Showing raw text names on stickies clutters dense clusters without filtering by participant or hiding anonymous mode cleanly for retros.
10. **Convert Stickies ↔ Table loses rich metadata (`votes`, `author`, `#tags`, colors):** Converting stickies to a table (`onConvertStickiesToTable`) and back drops dot-voting tallies and author attributions.

## B. Live Facilitation, Timer, Dot Voting & Breakouts (`WorkshopBreakoutOverlays.tsx`, `workshopFacilitationEngine.ts`, `highFiveEngine.ts`)

11. **Timer sound (`canvasAudioEngine.ts`) fails silently if tab isn't interacted with or has no WebAudio fallback alert:** Browser autoplay policies mute chime alarms if a participant hasn't clicked the board yet, with zero visual full-screen gentle pulse banner.
12. **No Timer Music / Lo-Fi Ambient Focus Audio Track:** FigJam/Miro workshop timers pair countdowns with curated ambient focus beats (muted per-user) to energize silent ideation sprints.
13. **Dot Voting (`DotVotingSession`) enforces local/client limits loosely without strict per-participant server reconciliation:** Multi-tab or spoofed guest states can over-vote, and facilitators cannot see "who still has unused votes remaining" live roster breakdown.
14. **Blind Mode voting hides others' dots properly (`getVisibleVoteCount`), yet lacks automated post-timer reveal ceremony & sorted Winner Podium frame:** Revealing votes requires manual click and doesn't spotlight top-3 voted stickies or auto-cluster winners into a Decision Zone.
15. **No Ranked-Choice / Weighted 100-Dollar Allocation Voting:** Only uniform 1-point dot stamps are supported; founders running roadmap trade-offs can't allocate `$100` across initiatives or vote 1st/2nd/3rd choice.
16. **Breakout Rooms (`WorkshopBreakoutOverlays.tsx`) lack true participant routing & separate private sub-canvases:** Breakouts pan/assign frame zones on the same board rather than spinning isolated scoped views with countdown broadcast alerts ("2 mins left — returning to Main Stage") and automatic side-by-side synthesis.
17. **"Bring Everyone to Me" / Summon lacks hard camera lock:** Facilitators cannot lock participant pans during a guided walkthrough so attendees stay focused inside the active frame instead of wandering off-screen.
18. **Facilitator Controls lack RBAC enforcement on server (`edit_board` allows any editor to unlock/delete locked frames):** "Facilitator-only lock" in `huddleEngine.ts` is largely client-guarded unless explicitly tied to workspace role policies.
19. **Workshop Randomizer (`WorkshopRandomizerPopover.tsx`) is decoupled from live connected Yjs peers:** Spin-the-wheel / random picker relies on static entered/mock names rather than auto-populating currently online session attendees and tracking who has already spoken in round-robin standup.
20. **High-Five (`highFiveEngine.ts`) & Emote bursts are transient visual toys without persistent board warmth/reaction counter:** Cursor high-fives feel fun, yet don't leave optional reaction trails or feed engagement metrics into a post-workshop facilitation summary.

## C. Embedded Facilitation Widgets (`workshopProEngine.ts`, `workshopPhase1Engine.ts`, `workshopPhase2Engine.ts`, `huddleEngine.ts`)

21. **Live Poll widget (`createLivePollElement`) stores votes inside unvalidated JSON on a single `ExcalidrawElement`:** Concurrent clicks by 10 workshop participants race over element updates in Yjs (`LWW` overwrite loses simultaneous votes!) instead of using a conflict-free `Y.Map` counter per option.
22. **Interactive Kanban widget (`createInteractiveKanbanBoard`) is not actually drag-and-drop card-between-columns synced with `Plan`:** Cards live as flat canvas shapes/text inside static bounds rather than natively snapping column membership, tracking WIP limits, or syncing status changes to Calque `Plan`.
23. **Interactive Timeline (`createInteractiveTimelineElement`) has no date scrubbing or milestone link:** Visually looks like a roadmap card on canvas, yet doesn't share data or dependency math with `PlanRoadmapView`.
24. **Alignment Scale (`createAlignmentScaleElement`) relies on manual dragging of generic avatars/stickies:** No one-click anonymous "Drop your pin on the 0–100% slider" participant prompt with auto-computed median & spread variance readout.
25. **Icebreaker cards (`createIcebreakerWithReplySpaces`) pre-spawn fixed empty boxes (`replyCount: 3`):** Fixed reply slot count overflows awkwardly if 12 people join and adds noise when only 4 participate.
26. **Mind Map builder (`createMindMapStarterTree`, `parseTextOutlineToMindMap`) lacks `Tab`/`Enter` keyboard rapid-branching on canvas:** Editing a mind map node on Huddle requires clicking individual text boxes and manually re-tidying instead of auto-reflowing branches smoothly like `Atlas`.
27. **Code Block widget (`createCodeBlockElement`) lacks syntax highlighting tokenization, line numbers, and copy-code hover button:** Renders monospaced plain text inside a tinted card rather than Prism/Shiki-style highlighted snippets for engineering retro discussions.
28. **Media Card (`createMediaCardElement`) doesn't support live video/Figma/PDF inline pagination previews:** Only renders static title/image previews without interactive slide stepping.
29. **2×2 Snap Classifier (`huddleEngine.ts` Impact/Effort, Eisenhower, SWOT) computes quadrants rigidly by element center `(x, y)` without live badge feedback while dragging:** Dragging a sticky across quadrant lines gives no live "Now in: Quick Wins" hover highlight or score tally update inside quadrant headers.
30. **Project Tracker widget (`createProjectTrackerElement`) hardcodes visual cells rather than acting as an editable live status table:** Cannot add columns, sort rows, or toggle owner/status pills cleanly with one click.

## D. Estimation & Prioritization (`WorkshopEstimationModal.tsx`, `workshopPhase2Engine.ts`)

31. **Planning Poker (`WorkshopEstimationModal`) fakes teammates (`[list[0], 'Maya', 'Alex']`) when solo:** Instead of real real-time multi-user hidden card reveal over WebSocket/Yjs, local state holds votes in one browser modal, making async/live remote team poker impossible.
32. **No reveal countdown or consensus outlier highlight:** Planning poker lacks auto-highlight of min/max voters to prompt discussion, re-vote button, and custom deck scales (Fibonacci, T-Shirt `XS–XL`, Powers of 2).
33. **RICE modal edits default mock rows if <1 text card selected (`Kanban WIP drag-snap`, etc.):** Silently falls back to fabricated sample initiatives rather than importing all untagged stickies on the active frame/page.
34. **Applying RICE writes flat score text onto stickies rather than structured metadata fields:** Cannot re-sort canvas stickies later by RICE score (`magicSortStickies` only supports `color | author | tag | votes`).
35. **No direct "Send Estimated Poker/RICE Batch to `Calque Plan`" inside Estimation Modal:** Teams finish sizing 8 stories in Huddle and still must invoke a separate `huddle-to-plan` bridge action afterward.

## E. Talktrack Async Walkthroughs (`TalktrackModal.tsx`, `workshopPhase3Engine.ts`)

36. **Screen/Video canvas cursor & laser pointer NOT recorded (`includeMicAudio` records audio-only `MediaRecorder`):** Talktrack saves audio + periodic manual chapter bookmarks, so viewers watching async don't see where the presenter pointed, drew, or hovered in real time between chapters!
37. **Audio stored inside raw board `SceneDocument` state (`dataUrl`) risks blowing up localStorage & Firestore 1MB doc limit:** Saving multiple 2-minute voice walkthroughs inline inside scene JSON instead of uploading via `/api/storage/blobs` + streaming URLs breaks cloud sync.
38. **Chapter creation requires manual button click + draft label while speaking:** No automatic camera-pan auto-chapter detection or AI transcript generation with auto-chaptering (`Whisper`/Gemini audio transcription).
39. **Playhead sync (`setInterval(..., 250)`) drifts against `<audio>` playback speed / scrubbing:** Scrubbing the HTML audio timeline manually or pausing doesn't tightly lock `playheadSec` via `timeupdate` events, causing missed chapter camera jumps.
40. **No Viewer Reactions / Timestamped Comment Replies on Talktrack timelines:** Asynchronous teammates watching a Talktrack cannot leave a question pinned at `01:24` on that specific camera bookmark.

## F. Comments, Chat & Async Reviews (`WorkshopCommentsDrawer.tsx`, `WhiteboardEditor.tsx`)

41. **Cursor Chat (`onToggleCursorChat`) is ephemeral with zero transcript log or reply threading:** Spoken cursor thoughts vanish after a few seconds—great for ephemeral banter, bad when someone drops a useful URL or question mid-workshop.
42. **`WorkshopCommentsDrawer` lacks filter by unresolved/mine/page and spatial pin clustering:** With 40+ comments across a retro board, overlapping pins obscure sticky notes and drawer navigation jumps abruptly without zoom context.
43. **No Reaction Emoji Picker on Comment Threads or Canvas Stickies beyond top-level 5 editorial stamps:** Team members cannot `+1`, `👀`, or `✅` directly on comment messages.
44. **Comment notifications do not dispatch deep-links to Slack/Email via `workspaceConnectorsEngine.ts`:** Tagging `@Sarah` in a Huddle comment doesn't notify Sarah outside the browser tab.
45. **No Comment-to-Task 1-click conversion:** A comment thread resolving an issue (`"Maya will fix auth redirect"`) cannot be promoted into a `Plan` action item or sticky card inline.

## G. AI Workshop Facilitation (`WorkshopAiAssistModal.tsx`, `/api/ai/studio-assist`)

46. **AI Clustering (`onClusterByTheme`) creates static moved groups without auto-drawing labelled Theme Cluster containers + executive synthesis counts:** Clustered stickies sit in columns without cluster summary headlines, sentiment balance (`+ / - / !`), or duplicate merging.
47. **No AI "Devil's Advocate / Red-Team Bot" persona joining brainstorms:** Facilitators cannot summon an AI participant frame-side to generate 5 contrarian risks or edge-case customer objections onto sticky notes cleanly.
48. **AI Board Summary (`onSummarizeBoard`) produces ephemeral text rather than a live structured `WorkshopDoc` element or `Atlas` brief:** Requires manual copy/paste to persist decisions and action items on the board.
49. **Workshop AI Assist modal lacks scope selection (`Entire Page` vs `Current Frame` vs `Selected Stickies`):** Running AI summarization on multi-retro boards mixes Q1 and Q2 workshops together unless users manually delete old frames.
50. **No AI Audio/Meeting Transcript → Sticky Wall Importer:** Founders pasting a Zoom/Gong/Meet transcript cannot split customer quotes by speaker/pain-point/feature-request directly into color-coded sticky clusters.

## H. Shell UX, Canvas Ergonomics & Multi-Page Flow (`WorkshopBoardShell.tsx`, `workshopCanvasRenderer.ts`)

51. **Dock flyouts (`templates`, `sticky`, `shapes`, `draw`, `widgets`, `stickers`, `pages`) collide visually on short laptop viewports (`< 768px` height):** Long flyout popovers can clip below viewport bottom without internal scroll trapping or smart collision flipping.
52. **Sticky Note tool vs Quick Sticky Insertion dichotomy:** Clicking the Sticky button opens a color flyout (`activeFlyout === 'sticky'`), while pressing `S` arms cursor placement; users get confused between palette-spawn-at-center vs click-to-place-at-cursor.
53. **Quick Tab-to-Next-Sticky ("Brainstorm Sprint Flow") missing:** Pressing `Tab` or `⌘+Enter` while typing a sticky note does not immediately spawn and focus an adjacent sticky card aligned in grid flow (the #1 FigJam/Miro speed loop!).
54. **Workshop Canvas Renderer (`workshopCanvasRenderer.ts`) draws custom borders/shadows cleanly, yet lacks crisp zoom-LOD text fading ("Semantic Zoom"):** Zooming out to 15% overview on a 200-sticky retro board renders tiny illegible micro-ink instead of swapping to clean color-coded summary cluster titles.
55. **No Sticky Stack / Pile Collapse (`Collapse 12 similar stickies into 1 numbered stack`):** Large affinity mapping boards get visually overwhelming with zero expand/collapse stack mechanic.
56. **No Workshop "Presenter Agenda" sidebar checklist:** Facilitators run 4–5 timed workshop phases (Check-in → Divergence → Voting → Synthesis → Actions), yet have no sequential Agenda Drawer linking timers, frames, and voting configs per step!
57. **Templates (`WORKSHOP_TEMPLATE_IDS`) cover only 4 starter templates (`retro`, `impact-effort`, `journey`, `voting`):** Missing PM staples like Design Sprint 5-Day, Lightning Decision Jam (LDJ), User Story Mapping, Assumption Mapping, Sailboat Retro, and Opportunity Solution Tree.
58. **`Frames` sidebar (`framesSidebarOpen`) only lists frames without drag-to-reorder presentation sequence or jump-to-section hotkey (`1–9`):** Navigating large multi-frame Huddle workshops still takes manual panning.
59. **`Convert Table → Stickies` (`onConvertTableToStickies`) drops row/column header context:** Converting a 4-column table produces flat unordered stickies instead of preserving `[Column Header]` tags or grid placement.
60. **No Undo toast after destructive `Magic Sort` or `Auto-Cluster` on shared boards:** Moving 60 collaborators' stickies across the canvas leaves no single-click "Revert Sort" pill if another teammate was mid-edit.

## I. Integrations, Governance & Cross-Studio Continuity (`workspaceConnectorsEngine.ts`, `crossAppBridgeEngine.ts`)

61. **Sticky ↔ Jira / Linear / GitHub push (`workspaceConnectorsEngine.ts`) is manual element-by-element without bulk batch sync modal:** Pushing 15 prioritized action stickies from a retro requires tedious per-card wiring or falls short of mapping `Squad`, `Sprint`, and `Priority`.
62. **Pulled tracker status stamps raw text brackets (`[ENG-42 · In Progress]\n...`) directly mutating `el.text`:** Mutating user text strings makes edits fragile and overwrites user formatting/titles instead of storing structured `trackerMeta` badges rendered by `workshopCanvasRenderer.ts`.
63. **`huddle-to-plan` bridge creates a brand-new disconnected `Plan` board every run:** Clicking "Convert Stickies to Sprint Plan" spawns duplicate Plan documents instead of letting founders push new action stickies into an *existing* Q3 Plan backlog/triage queue!
64. **Slack Digest payload (`buildSlackBoardDigestPayload`) cannot embed live frame preview snapshots easily:** Sends text action bullets only without uploading an auto-cropped frame PNG summary image alongside the webhook.
65. **External Guest Workshop Mode (Zero-Login Anonymous Join with Nickname) is rough around persistence:** Temporary workshop guests invited for a 30-min customer discovery call still hit auth friction or lack granular "Can Add Stickies & Vote Only, Cannot Delete Master Frames" permissions.
66. **Export to CSV/Markdown of stickies lacks filter by Frame/Zone or Vote threshold (`>= 2 votes`):** Facilitators exporting workshop outcomes get every raw scratchpad note instead of clean frame-scoped decision tables.
67. **Calendar / Meeting Sync absent:** No "Start Huddle from Google Calendar / Zoom event" auto-populating attendee list (`WorkshopRandomizerPopover`, `Planning Poker` peers) and pushing recap link back into meeting notes.
68. **Washi Tape (`createWashiTapeElement`) & Face Stamps (`createFaceStampElement`) are decorative-only static elements:** Cannot bind face stamps cleanly to sticky cards as persistent "Assigned Owner" chips (`avatar` semantic role).

## J. Collaboration Sync, Mobile & Reliability

69. **Multi-element Yjs conflict on simultaneous group sort (`magicSortStickies`):** If User A triggers Magic Sort while User B edits sticky #12's coordinates, Yjs updates interleave unpredictably without atomic board-wide transaction locking.
70. **Locked frame background shapes still intercept selection box marquee drags if accidentally double-clicked without strict "Background Lock" layer separation.**
71. **Copy/Paste from external spreadsheet/Notion into Huddle canvas bypasses `BulkStickyModal` hint:** Pasting multi-line text with `⌘V` while nothing is selected dumps one giant tall sticky or plain text box instead of offering `"Paste 18 lines as Sticky Grid?"` toast!
72. **Sticky font sizing lacks unified `S / M / L / Auto` quick selector inside the Huddle sticky bar:** Users must dig into text properties to fix overflowing stickies.
73. **Connector lines attached to stickies don't auto-rebalance cleanly during `onTidyGrid`:** Tidying a cluster of linked sticky notes leaves dangling elbow loops or overlapping arrowheads.
74. **Touch/Tablet Huddle facilitation lacks two-finger tap undo, stylus-ink-to-sticky auto-convert, and mobile sticky quick-add dock.**
75. **Missing "Duplicate Frame + Clear Stickies" action (`Reset Workshop Template for Next Week's Retro`):** Recurring teams must manually clear 40 stickies every Friday instead of spinning clean weekly retro rounds inside multi-page tabs.
76. **No Search-by-Author / Filter-by-Vote-Count / Filter-by-Color lens directly dimming non-matching stickies on Huddle canvas.**
77. **Talktrack + Deck bridge missing:** A recorded Huddle Talktrack cannot auto-generate a `Deck` walkthrough presentation with narrated slide notes.
78. **Huddle Board Health / Engagement Analytics absent:** No post-session metrics (participants active, stickies contributed per person, vote distribution Gini, action completion rate).
79. **Image/Screenshot paste onto Kanban/Journey frames doesn't snap into frame cells/columns gracefully.**
80. **Long-running Huddle boards (>500 stickies + 200 vote dots + 100 reaction stamps) degrade `WhiteboardEditor` DOM/Canvas overlay repaint times because stickers & avatars render unbatched.**
