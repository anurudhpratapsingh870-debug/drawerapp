# Calque Deck (`deck`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/deck/DeckStudioApp.tsx`, `src/components/deck/DeckSlideStage.tsx`, `src/components/deck/DeckInspectorPanel.tsx`, `src/components/deck/DeckPresenterModal.tsx`, `src/components/deck/DeckModalsAndPanels.tsx` (`DeckAnalyticsAndRoomView`, `DeckBrandKitModal`, `DeckNarrationRecorder`, `DeckReadabilityModal`, `DeckSlashCommandModal`), `src/components/deck/DeckPublicRoutes.tsx`, `src/utils/deckEngine.ts`, `server.ts` (`/api/deck-live/*`, `/api/deck-analytics/*`, `/api/deck-rooms/*`).

---

## A. Slide Canvas Architecture & Layout Rigidity (`DeckSlideStage.tsx`, `deckEngine.ts`)

1. **Rigid 9-Template Slot System (`DECK_LAYOUT_META`: `title`, `split`, `metrics`, `portal`, `comparison`, `chart`, `word-cloud`, `code-quote`, `closing`) — ZERO freeform spatial slide canvas:** Users cannot drag-move text boxes, resize images, place two small charts side-by-side next to an arrow, annotate screenshots with callout badges, or layer decorative shapes on a slide!
2. **Inline WYSIWYG editing directly on the slide (`DeckSlideStage`) is almost completely missing:** Clicking the slide headline, subtitle, KPI card value, or bullet point doesn't let you type straight on the canvas cleanly—all editing must route clumsily through `DeckInspectorPanel` form inputs on the right!
3. **Zero Slide Undo / Redo (`⌘Z` / `⌘⇧Z`) stack in `DeckStudioApp.tsx`:** Accidentally deleting a slide, overwriting bullets via AI Polish, or applying a Slash Command (`DeckSlashCommandModal`) cannot be undone via `⌘Z`!
4. **No Copy/Paste Slides or Slide Elements across different Deck boards.**
5. **Fixed 16:9 aspect ratio (`aspectRatio: '16:9'` hardcoded in `DeckState`):** Founders building vertical mobile social summaries, 4:3 memos, or print A4 executive packets cannot switch aspect ratio presets.
6. **Zero Table Block primitive on slides:** Slides support bullets, 3 metrics, comparison 2-column bullets, and charts, yet have **no crisp structured data table** (`Pricing Tiers`, `Milestone Dates`, `Competitor Feature Matrix`)!
7. **Media assets (`mediaUrl`) allow only 1 image per slide (`code-quote` / `split` slots) with ZERO image crop, rounded corner radius toggle, caption overlay, GIF/MP4 video embed, or multi-image gallery layout!**
8. **3 Fixed Slide Surfaces (`paper`, `cream`, `ink`) only:** Brand Kit (`DEFAULT_BRAND_KIT`) sets a single `accentColor` and `headingFont`, yet cannot customize slide background gradients, custom textures, typography pairings, font sizes (`S/M/L`), or dark-on-brand covers cleanly!
9. **Brand Kit Lock (`brandKit.locked`) barely enforces guardrails:** Locking a Brand Kit should restrict per-slide color/font overrides by collaborators while exposing approved brand palette swatches cleanly.
10. **No Slide Grid Multi-Select Bulk Actions (`Slide Grid` mode):** Reordering drags 1 slide cleanly, yet users cannot Shift-select 4 slides to batch-hide, batch-delete, batch-apply `ink` surface, or save as a section group!

## B. Charts, Metrics, Diagrams & Interactive Widgets (`DeckSlideStage.tsx`, `DeckInspectorPanel.tsx`)

11. **Charting engine (`DeckChartVisual`) supports 5 static SVG presets (`bar`, `stacked_bar`, `line`, `donut`, `funnel`) with hard truncation (`rows.slice(0, 8)`, `seriesNames.slice(0, 4)`) and ZERO interactive hover tooltips, data labels on bars/points, axis scale formatting (`$`, `%`, `k/M`), or trendline overlays!**
12. **Chart data lives disconnected from `Plan` Insights & `Schema` Cost BOM:** Users must hand-edit raw CSV strings (`csvDraft`) in the inspector instead of binding a Deck KPI or Chart live to `Plan` Sprint Velocity, `Plan` ARR Totals, or `Schema` Cloud Monthly Cost!
13. **Metrics Grid (`metrics`) hardcodes 3 cards (`slice(0, 3)`) without support for 2-up, 4-up, 6-up KPI scorecards or sparkline mini-charts inside each card.**
14. **Code Block (`codeBlock`) renders monospace preformatted text without actual syntax highlighting (TypeScript/SQL/JSON color tokens) or copy-code button.**
15. **Quote Callout (`quoteCallout`) lacks author avatar photo, company badge, or ARR/customer logo slot.**
16. **Word Cloud (`computeWordCloudLayout`) computes static non-interactive pills in editor with zero stop-word filtering, synonym merging (`AI` + `ai`), moderation queue before public reveal, or live reset button.**
17. **Quiz / Rating / Multiple Poll widgets (`DeckPollWidget`) lack countdown timers, show-correct-answer leaderboard confetti in `quiz` mode, or NPS score calculation (`% Promoters - % Detractors`) in `rating` mode!**

## C. Live Workspace Portals — Deck's Biggest Moat Underutilized (`DeckSlideStage.tsx`, `deckEngine.ts`)

18. **Live Portals (`DeckLivePortal` / `resolveLivePortalSummary`) are NOT actually interactive live studios inside the slide!** Look at `DeckSlideStage.tsx`: a Portal slide renders a generated summary preview box (`headlineStats`, up to few `previewItems` bullets + "Open Studio" button) instead of embedding an **actual interactive zoomable/pannable live `FramePrototypePlayer`, live `Schema` SVG/Flow player, interactive `Plan` Roadmap slice, or `Atlas` Topology explorer right inside the slide!**
19. **Zoom slider (`zoomPct: 75..150`) on Portals scales coarse card UI minimally without panning to a specific Artboard, Service Cluster, or Flow Lane ("Spotlight node `AuthService` inside this Portal slide")!**
20. **No Cross-Slide Portal Snapshot Lock vs Live Mode toggle:** Board decks for external investors often want "Freeze metrics as of Q3 Close (Oct 1)" rather than mutating silently if someone edits the underlying working board mid-board-meeting!
21. **Multi-Portal Split Layout missing:** Cannot show "Architecture (`Schema`) on Left + Delivery Roadmap (`Plan`) on Right" on a single comparison slide!

## D. Presenter Mode, Audience Live Session & Collaboration (`DeckPresenterModal.tsx`, `server.ts`)

22. **Server Live Session (`/api/deck-live/sessions`) & Review Rooms (`/api/deck-rooms`) store state ephemerally or in basic server memory/disk stores without durable Firestore multi-instance horizontal persistence + clean room expiration/password-gate management!**
23. **Presenter Ink Pen (`strokes` in `DeckPresenterModal.tsx`) is purely local non-broadcasted ephemeral state:** Remote attendees watching on `/api/deck-live/:sessionId` cannot see the presenter's temporary red laser trail cleanly over WebSocket unless specific trail packets succeed, and pen ink drawings don't broadcast to audience screens or save as feedback annotations!
24. **Presenter Dual-Screen / Pop-Out Speaker View missing:** Presenter notes (`showNotes`), elapsed timer, and *Next Slide Preview* sit overlaid inside the single browser modal window instead of popping out a clean separate Speaker Teleprompter Window (`window.open` / `BroadcastChannel` sync) for real Zoom/Projector sharing!
25. **Step Builds (`stepBuildEnabled`) only reveal bullets sequentially (`1..N`) — cannot animate individual metric cards, highlight specific chart bars, or animate slide-to-slide Morph transitions on shared titles/elements (Keynote Magic Move)!**
26. **Audio/Video Narration Recorder (`DeckNarrationRecorder`) stores recorded WebM/audio blobs inconsistently or risks hitting payload bloat, with zero automated transcription → Speaker Notes / Closed Captions (`.vtt` subtitles) generation!**
27. **Play-All Fluid Walkthrough (`isPlayingAll` in Notes mode) advances chapters clumsily across slides without clean scrubbing timeline bar showing chapter markers (`DeckWalkthroughChapter`), playback speed (`1.0x / 1.5x / 2.0x`), or Picture-in-Picture presenter webcam bubble!**
28. **Audience Q&A (`DeckLiveQaQuestion`) lacks Presenter Moderation Queue ("Approve before visible to audience"), answer status timestamps, and 1-click "Export Answered Q&A FAQ to `Atlas` Doc".**
29. **No Live Slide Reactions Heatmap ("Slide 4 confused 14 viewers / Slide 7 received 22 hearts") fed cleanly back into Analytics!**
30. **QR Code (`generateQrMatrix`) opens in Live Drawer without an instant "Floating Corner Mini-QR + Join Code (`calque.app/live/4829`) Toggle" directly on the cover slide stage while waiting for attendees to join!**

## E. Review Rooms, Public Routes & Viewer Analytics (`DeckPublicRoutes.tsx`, `DeckModalsAndPanels.tsx`)

31. **Public Review Room (`DeckPublicRoutes.tsx`) lacks granular access controls:** No email-domain allowlist, NDA clickwrap gate, per-viewer unique tracking links ("Generate unique link for Sequoia Partner A vs Benchmark Partner B"), watermark overlays (`Confidential — Prepared for Partner X`), or link expiration dates!
32. **Review Room Sign-Off / Approval (`POST /api/deck-rooms/:roomId/approval`) accepts unverified free-text reviewer names cleanly without cryptographic email verification or linking approval decisions back to slide-level feedback.**
33. **Review Room Slide Comments lack pin-on-slide `(x, y)` spatial coordinates:** Reviewers comment per-slide generically without clicking a specific chart bar or headline to pin feedback!
34. **Viewer Analytics (`DeckViewerAnalyticsSummary`) tracks slide views/dwell cleanly on Presenter/Public sessions, yet lacks drop-off funnel visualization per slide, per-viewer session drill-down ("Which 3 slides did Investor X spend 4 minutes reading?"), CSV export, or Webhook alert ("Investor just opened your Series A Deck!").**
35. **Review Room Linked Boards (`linkedBoardIds`) displays plain links instead of clean scoped read-only interactive previews inside the Data Room!**

## F. AI Deck Storyteller & Editing Intelligence (`DeckStudioApp.tsx`, `DeckInspectorPanel.tsx`, `/api/ai/studio-assist`)

36. **AI Storyteller (`applyAiDeckStorytellerResult`) generates rigid single-shot 5–8 slide outlines without first collaborating on an editable Outline Card Stack ("Reorder/tweak 8 slide beats → Render Deck")!**
37. **AI fails to pull real numeric metrics, charts, and embedded portal references from selected `aiSelectedBoardIds` (`Plan` ARR, `Schema` services/cost, `Atlas` decision winners) deeply:** Generated slides frequently summarize titles cleanly while still inventing placeholder bullet text or generic KPIs!
38. **Slide Polish (`handleAiPolish` modes: `tighten`, `metrics`, `notes`, `translate`) misses multi-slide batch polish (`Translate entire 14-slide Deck to Japanese`), Tone-shift (`"Rewrite for Technical Architecture Review"` vs `"Seed Investor Pitch"`), and Visual Layout Auto-Switch (`"Split this text-heavy slide into 2 crisp visual slides"`).**
39. **Readability Audit (`auditDeckReadability` / `DeckReadabilityModal`) flags dense word counts passively without 1-click "Auto-Condense All Flagged Dense Slides with AI" batch fix button!**
40. **No AI "Generate Custom SVG Diagram / Infographic / Comparison Visual" directly onto a slide canvas slot.**
41. **No AI Speaker Script Coach ("Rehearse Deck → AI grades pacing, filler words, and tough investor Q&A objections per slide").**

## G. Import, Export & Ecosystem Interop (`deckEngine.ts`, `DeckStudioApp.tsx`)

42. **PPTX Importer (`importPptxBytesToDeck`) maps generic XML slide shapes crudely into the 9 fixed layouts—dropping charts, SmartArt, tables, multi-column text boxes, custom fonts, and speaker formatting silently!**
43. **PPTX Exporter (`exportDeckToPptxBytes`) emits simplified PowerPoint layouts that omit custom SVG Charts (converting or skipping complex stacked/donut/funnel visuals), Word Clouds, and Live Portal interactive thumbnails!**
44. **PDF Export (`exportDeckToPdfBytes`) builds vector/styled pages via manual `fflate`/stream layout primitives that lag behind high-fidelity headless/CSS-print crispness across custom fonts, CJK characters, emoji glyphs, and live portal snapshots!**
45. **Standalone HTML Export (`exportDeckToStandaloneHtml`) creates a readable self-contained file yet strips interactive Polls, step-builds, and smooth fluid scrolling chapters.**
46. **Markdown Import (`importMarkdownToDeck`) & Export (`exportDeckToMarkdownHandout`) lose Brand Kit, layout metadata, metrics grids, and portal IDs on round-trip.**
47. **Zero Google Slides / Pitch / Figma Slides / Notion Presentation importer or Google Slides API live sync.**
48. **Zero LinkedIn / X Carousel PDF Square Export (`1080×1080` or `1080×1350`) for founder marketing decks.**

## H. Shell UX, Navigation & Multi-Player Polish (`DeckStudioApp.tsx`, `DeckInspectorPanel.tsx`)

49. **Zero Real-Time Yjs Multiplayer / Live Cursors on Deck Editor:** Two co-founders refining a Series A Deck together before a pitch overwrite each other's entire `DeckState` JSON (`LWW`)—losing slide edits silently!
50. **Left Thumbnail Rail (`thumbListRef`) lacks Section Headers / Collapsible Chapters ("01 Problem", "02 Solution", "03 Financials"), slide search (`⌘F` across all slides + speaker notes), or compact vs large thumbnail zoom.**
51. **Section Title (`slide.sectionTitle`) exists in `DeckSlide` type (`deckEngine.ts` line 101) yet has no full Agenda Overview auto-slide generator or interactive chapter jump sidebar in Fluid/Notes mode!**
52. **Hidden Slides (`slide.hidden`) lack "Skipped Section Collapse" in thumbnail rail and confuse new editors who wonder why Slide 6 didn't appear in Presenter Mode.**
53. **Fluid Document View (`viewFormat === 'fluid'` Gamma-style) scrolls slides vertically nicely, yet hides live section table-of-contents and lacks Gamma-style inline drag-reorder cards cleanly between sections.**
54. **Slash Command Modal (`DeckSlashCommandModal`) opens as a centered modal triggered by toolbar button—typing `/` directly on the slide canvas doesn't open an inline floating command menu at cursor!**
55. **Team Master Slides (`loadTeamMasterSlides`, `saveTeamMasterSlide`) store in browser `localStorage` only (`deckEngine.ts`), NOT synced to Firestore Workspace Governance / Cloud Vault for actual team-wide reuse!**
56. **Applying a Team Master Slide inserts a static detached clone—updating the Master Cover Slide later doesn't propagate font/footer/brand updates to linked decks.**
57. **Slide Owner (`slide.owner`) & Review Status (`draft | review | approved`) lack a "My Assigned Slides" filter, Reviewer Sign-off notifications, or Readiness Tracker ("11/14 slides approved for Demo Day").**
58. **Notes View (`mode === 'notes'`) renders textareas per slide cleanly yet lacks rich formatting, estimated speaking time counter per slide (`~1m 20s @ 130 WPM`), and total presentation duration budget target (`Target: 12m · Current: 14m 40s`)!**
59. **Slide Transition customization (`fade`, `slide`, `push`, `scale`) applies uniformly without subtle ease/duration control or "Reduce Motion" respect toggle.**
60. **Top Header (`DeckStudioApp.tsx` at `1024px–1280px`) remains tight with Title + `LinkedSuiteSwitcher` + 4 Mode Tabs + `Add Slide` + `Portal` + `AI` + `Brand` + `More` + `Present` buttons.**

## I. Reliability, Keyboard Ergonomics & Edge Cases

61. **Inspector (`DeckInspectorPanel.tsx`, 940 lines) forces repetitive `Array.map` / line-splitting `<textarea>` for bullets (`bullets.join('\n')`), making multi-level sub-bullets (`  • nested point`) clumsy and buggy!**
62. **Slide Title & Subtitle contrast check missing when user picks custom `Brand Kit` accent colors (`accentColor` on `ink` vs `paper` surfaces often yields unreadable low-contrast links/buttons!).**
63. **Polling (`voteDeckSlidePoll`) & Word Cloud (`submitWordCloudEntry`) inside Editor preview mutate live slide state directly without separating "Test Reset Poll Responses before Presenting" into a clean 1-click Reset toolbar button!**
64. **Dragging slides rapidly in `Slide Grid` view uses ref workarounds (`dragSlideIdRef`, `dropInsertIdxRef`) with no smooth touch/mobile drag-reorder support.**
65. **Large decks (>40 slides with embedded charts + high-res media + narration) store inside single `SceneDocument` JSON cleanly only until base64 media exceeds size limits if server blob upload (`uploadBlobToServer`) fails offline.**
66. **External links (`https://...`) inside bullets or speaker notes don't auto-linkify cleanly inside Presenter/Review Room stages.**
67. **No "Compare Slide Versions / Snapshot Diff" ("What changed between Board Deck v1 vs Final?") inside Deck.**
68. **Keyboard shortcuts in `DeckStudioApp` (`1..4` tabs, `Space`/`Arrow` in Presenter) lack single-key canvas slide actions (`⌘D` duplicate active slide cleanly from anywhere, `⌘⇧↑/↓` move slide order).**
69. **MCP `/api/mcp` Deck summary reports generic slide counts without exposing narrative structure, KPI values, open Q&A feedback, or Readability audit status to workspace agents.**
70. **Mobile Studio Editor (`< 768px`) stacks Stage above cramped Inspector controls with no clean mobile slide-deck carousel + bottom sheet inspector pattern.**

## J. Sub-Feature Depth & Founder Operating Loop Gaps

71. **No Auto-Sync "Weekly Founder Update Generator":** Pulls `Plan` shipped items this week + velocity chart + `Schema` milestones + `Atlas` decisions automatically into a recurring Friday Investor/Team Deck draft!
72. **No "Send Deck as Formatted Substack/Email Update Body" exporter cleanly stripping slide chrome into narrative KPI paragraphs + PNG chart snapshots.**
73. **Chart CSV Editor (`csvDraft`) requires manual comma-separated typing instead of clean interactive spreadsheet cell grid (`+ Add Row`, `+ Add Series`).**
74. **Comparison Layout (`comparison`) forces strictly 2 columns (`left` vs `right`)—cannot do 3-column or 4-column feature/option trade-offs cleanly (only `Atlas` Decision Matrix has N options).**
75. **Missing "Slide Timing Rehearsal Log" showing actual stopwatch time spent per slide during practice runs against planned speaking targets.**
76. **Word Cloud Profanity / Duplicate Stemming filter missing during live public audience sessions (`/api/deck-live/:sessionId/interact`).**
77. **Slide-level speaker visibility settings lack "Confidential / Appendix Slide" tagging so Presenter View shows appendix slides cleanly on demand (`Jump to Appendix A–D`) without breaking main slide count (`7 / 10`).**
78. **Live Portal `Plan` / `Frame` previews fail gracefully to fallback text cards if the linked source scene was trashed (`isTrashed`)—lacking an alert badge ("Linked Portal Board Moved to Trash — Relink or Restore") inside `DeckReadabilityModal`!**
79. **Review Room (`DeckAnalyticsAndRoomView`) analytics view mixes mock/fallback baseline data cleanly or starts empty without a clear "Share First Review Link" guided funnel.**
80. **Deck templates (`DECK_STARTER_TEMPLATES`) don't adapt dynamically to the user's current workspace domain/boards when clicked from Dashboard or `+ New Deck`.**
