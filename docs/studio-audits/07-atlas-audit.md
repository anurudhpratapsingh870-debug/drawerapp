# Calque Atlas (`atlas`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/atlas/AtlasStudioApp.tsx`, `src/components/atlas/AtlasSpatialCanvas.tsx`, `src/components/atlas/AtlasTopologyCanvas.tsx`, `src/components/atlas/AtlasOutlineView.tsx`, `src/components/atlas/AtlasTreeMatrixView.tsx`, `src/components/atlas/AtlasDecisionMatrixView.tsx`, `src/components/atlas/AtlasNodeSidecar.tsx`, `src/components/atlas/AtlasExperienceOverlays.tsx` (`KnowledgeGraphModal`, `FlashcardsStudyModal`, `ZenModeOverlay`, `PitchModeOverlay`), `src/utils/atlasEngine.ts`.

---

## A. Spatial Canvas, Editing & Navigation (`AtlasSpatialCanvas.tsx`, `atlasEngine.ts`)

1. **Algorithmic Auto-Layout ONLY — no manual drag-reposition for docked nodes or edge waypoints:** Moving a child topic to customize radial breathing room or rearrange sibling positions manually isn't saved (only `floating` topics store `floatX`/`floatY`, and only `vpcOffsets` drag in Topology)!
2. **No Pan/Zoom Controls inside `AtlasSpatialCanvas` (`mindmap`, `tree`, `fishbone`, `timeline`):** While `AtlasTopologyCanvas` implements `zoom`/`pan`, `AtlasSpatialCanvas` relies purely on native browser `overflow: auto` scrollbars with **zero zoom % slider, fit-to-screen button, or space-drag canvas panning**!
3. **Inline on-node editing missing cleanly across spatial views:** Clicking a mind-map/org/fishbone node opens `AtlasNodeSidecar` rather than double-clicking the node card directly on SVG/DOM canvas to edit title inline + hit `Tab` for child / `Enter` for sibling instantaneously (XMind/Whimsical flow!).
4. **Drag-and-drop node reparenting missing in Spatial Views (`mindmap`, `tree`, `fishbone`):** Users cannot drag `Branch B` onto `Branch A` visually on the mind-map canvas to reparent it—they must use outline `Indent/Outdent` buttons or sidecar tricks!
5. **Summary Brackets (`summaryBrackets`) & Subtree Boundaries (`boundaries`) lack direct click-to-edit labels or multi-sibling drag handles on canvas:** Creating/adjusting summary brackets spanning siblings 2..4 isn't interactively selectable on the canvas itself.
6. **Relation Arcs (`AtlasRelationArc`) only route simplistic curves that frequently slice straight through intermediate node boxes without label collision avoidance or double-click label editing.**
7. **Floating Topics (`floating: true`) lack automatic grid snap, multi-select lasso, or drag-and-drop directly onto a parent node to dock (`onDockFloatingNode` uses UI selection helpers rather than live drop targets on canvas).**
8. **Node Rich Content on Canvas is bare:** Images/thumbnails, inline checklist preview rows, SLA bars, and custom cover emojis don't render directly inside mind-map/org nodes cleanly (stuck inside Sidecar).
9. **Timeline View (`computeTimelineLayout`) uses crude text `node.timeframe` strings without real calendar sorting, overlap resolution, or milestone markers cleanly aligned across horizontal tracks.**
10. **Fishbone (Ishikawa) View (`computeFishboneLayout`) clips or overlaps deep (>2-level) cause sub-bones cleanly when categories have >4 sub-causes.**

## B. Multi-View Parity (`AtlasOutlineView.tsx`, `AtlasTreeMatrixView.tsx`, `AtlasDecisionMatrixView.tsx`)

11. **`AtlasOutlineView` is a flat structured list rather than a true keyboard-first block outliner (Workflowy/Roam/Notion):** Missing slash-commands (`/`), block drag-handles, zoom-in-on-bullet breadcrumbs (`Click bullet → whole view becomes subtree root`), `⌘↑/↓` reorder, and inline Markdown preview while typing.
12. **`AtlasTreeMatrixView` (`Table`) lacks inline cell editing & column customization:** Users viewing pillars in tabular matrix cannot double-click `Priority`, `Timeframe`, `Owner`, or `Status` cells directly in the table, nor add custom columns!
13. **Decision Matrix (`AtlasDecisionMatrixView`) caps criterion weights and scores rigidly (`1..5`, `10..50`) without custom units (e.g. `$ Cost`, `ms Latency`), automatic score normalization from `Atlas` data, or multi-voter team scoring columns (averaging Founder + CTO + PM scores)!**
14. **Decision Sensitivity Simulation (`AtlasDecisionSensitivityResult`) tests static multipliers programmatically without interactive slider "Drag Criterion Weight → Watch Winner Rank Bars Reorder Live" visual animation!**
15. **Missing "Board / Kanban Column" view inside Atlas (`Exploring | Aligned | Decided | Parked`) for rapidly triaging research insights or strategic options.**
16. **Org Chart (`tree` view) lacks headcount budget rollups, dotted-line matrix reporting (`dottedManagerId`) interactive drag wiring, and "Open Role (`isOpenRole`)" hiring timeline sync to `Plan`.**

## C. SRE Service Topology & Incident Simulation (`AtlasTopologyCanvas.tsx`, `atlasEngine.ts`)

17. **Service Dependency Graph (`computeTopologyLayout`) derives parent-child hierarchy primarily from tree `parentId` + weak cross arcs instead of full arbitrary N:M mesh DAG edges (`Gateway → Auth`, `Billing → Auth`, `Billing → Ledger`)!**
18. **Live Telemetry Ingestion (`telemetryDraft` modal in `AtlasStudioApp.tsx`) is manual JSON paste (`[{ id, p99Ms, errorRate, status }]`):** Zero real Prometheus / Datadog / Grafana / CloudWatch / PagerDuty / OpenTelemetry webhook connectors to update live service `healthStatus` and `slaBreached` automatically!
19. **Monthly Cost (`monthlyCostUsd`) per service node has zero budget threshold alerts or aggregation by `Team` / `Environment` / `Cloud Provider` in Topology headers.**
20. **Environment Switcher (`prod | staging | dev`) filters existing nodes by a single string property rather than showing true per-environment topology diffs (e.g., Prod has Multi-AZ Postgres & Redis Cluster; Staging has single instance).**
21. **Blast Radius (`simulateBlastRadius`) models binary cascading failure from 1 outage node without partial degradation (`50% latency spike` when `Redis` degrades vs hard crash), fallback/cache bypass annotations, or Customer ARR revenue-at-risk calculation!**
22. **Packet Flow Stories (`AtlasPacketFlowStory`) animate node highlights sequentially without showing live edge protocol payload headers (`gRPC · TLS 1.3 · 12ms`), hop-by-hop latency waterfall bar, or failure branch toggles.**
23. **Circular Dependency Detector (`detectCircularDependencies`) warns passively with red indicators without offering 1-click AI/architectural refactor suggestion ("Introduce Async Pub/Sub Event Bus to break cycle").**
24. **Backstage `catalog-info.yaml` Import/Export misses multi-entity Kubernetes/TechDocs annotations, OpenAPI API-entity refs (`providesApis` / `consumesApis`), and continuous GitHub repo `catalog-info.yaml` polling!**

## D. Living Wiki, Markdown, Knowledge Graph & Backlinks (`AtlasNodeSidecar.tsx`, `KnowledgeGraphModal`, `atlasEngine.ts`)

25. **Workspace Knowledge Graph (`buildKnowledgeGraph`) links `[[wikilinks]]` and `backlinkSceneIds` per-board/snapshot cleanly ONLY on explicit modal trigger—missing a real persistent workspace-wide Cross-Board Index & Graph Explorer!**
26. **Typing `[[` inside `notesMarkdown` in `AtlasNodeSidecar` gives ZERO autocomplete popup menu of existing Atlas nodes, `Schema` services, `Plan` issues (`ENG-42`), or `Frame` artboards!**
27. **`AtlasNodeSidecar` (`1,285 lines`) edits Markdown in a raw `<textarea>` with a manual `Write | Preview` toggle instead of a modern inline WYSIWYG/Block Markdown editor (`headings`, `bold`, `/callout`, `live checklists`, `code blocks`, `Mermaid`, `tables`).**
28. **Incoming Backlinks (`incomingBacklinks`) show titles passively without contextual surrounding snippet paragraphs ("Mentioned in *Q3 Auth Spec*: '...relies on [[Ledger Service]] for idempotency...'") like Obsidian/Notion/Roam!**
29. **Zero Workspace-Wide File/Folder Tree & Nested Sub-Pages for Atlas Docs:** Today every Atlas document is a single `SceneDocument` card on Dashboard rather than a real structured Wiki tree (`Engineering / Architecture / Onboarding / RFCs`) with sidebar folder navigation!
30. **No Local `.md` Folder / Git Repository Two-Way Sync for Atlas Knowledge Base:** Unlike `localFileSync.ts` raw scene dumps, engineers cannot sync an Obsidian vault or repo `/docs/*.md` folder bidirectionally with YAML frontmatter intact (`owner`, `status`, `tags`, `p99`).
31. **Evidence Excerpts (`AtlasSourceExcerpt`: `quote`, `sourceTitle`, `sourceUrl`, `pageRef`) lack PDF highlight/web-clipper browser bookmarklet import and citation auto-linking into Proposals/Decks.**
32. **No Inline Live Studio Embeds inside Atlas Documents:** You cannot embed a live interactive `Schema` diagram, `Plan` ticket status chip, or `Frame` clickable mockup inline inside an `Atlas` spec note!

## E. AI Thinking, Extraction, Study & Pitch Overlays (`AtlasExperienceOverlays.tsx`, `AtlasStudioApp.tsx`)

33. **AI Sub-Ideas / Red-Team / Pros-Cons Expansion (`expandBranchWithSuggestions`) generates shallow 1-level bullet suggestions without reading sibling/parent context deeply or grounding against linked `Schema`/`Plan` workspace docs.**
34. **AI Document Extraction (`buildAtlasFromExtractedDoc`) works on single pasted plain text blocks without URL scraping, PDF/Docx parsing, audio meeting transcript diarization, or incremental "Merge into existing Atlas map without overwriting manual edits".**
35. **No "Chat with Entire Atlas Knowledge Base (RAG Q&A with Exact Node Citations)" assistant drawer querying across *all* Atlas boards, ADRs, and PRDs!**
36. **Flashcards Study Mode (`FlashcardsStudyModal`) cycles linearly through generated QA cards with zero Spaced Repetition System (SRS / SM-2 / FSRS scheduling timestamps) or mastery progress persistence across sessions!**
37. **Zen Mode (`ZenModeOverlay`) offers distraction-free writing/focus on 1 node, yet drops rich sidecar controls (checklists, excerpts, AI prompt expand, live word-count goal) while inside Zen.**
38. **Pitch Mode (`PitchModeOverlay`) steps top-down through `AtlasPitchStep` outline linearly without interactive branch skipping (jumping dynamically during Q&A) or laser pointer.**
39. **Speech-to-Node Voice Capture (`isListeningVoice` via Web Speech API) fails silently on unsupported browsers (Firefox/Safari quirks) without Whisper/Gemini audio transcription fallback or automatic comma/topic splitting.**
40. **AI Synthesize Subtree Brief (`synthesizeSubtreeBrief`) outputs temporary copyable modal text rather than writing an `Executive Summary` sticky card, `Atlas` parent summary, or `Deck` slides directly!**

## F. Inspection, Undo & State Ergonomics (`AtlasStudioApp.tsx`, `AtlasNodeSidecar.tsx`)

41. **Single-slot Undo (`undoEntry` 5.5s toast) ONLY (`AtlasStudioApp.tsx` lines 170–210):** There is **NO multi-step Undo/Redo history stack (`⌘Z` / `⌘⇧Z`)** anywhere in Atlas! Deleting a 15-node branch after the 5.5s toast expires is permanently unrecoverable!
42. **Search & Filters (`Filters` bar) lacks boolean tags (`tag:security AND status:aligned`), SLA breach filters, Orphaned-Node finder, or Search-Across-All-Atlas-Boards global results.**
43. **Focus Branch (`focusBranchId`) hides non-focused subtrees properly, yet shows no breadcrumb navigation path (`Root > Platform > Billing Service`) at top of canvas to step up one level cleanly.**
44. **1,285-line `AtlasNodeSidecar.tsx` packs Core Notes + Pros/Cons + Checklists + Excerpts + Backlinks + Relations + SRE Config (`cloudProvider`, `p99`, `uptime`, `repoUrl`, `onCall`, `runbookUrl`) into one massive scrolling form—cluttering non-SRE docs with empty cloud dropdowns!**
45. **Tag Management lacks workspace-wide tag autocomplete, tag color coding, batch tag rename/merge, or tag hierarchy (`#area/auth`).**
46. **Deleting a parent node (`deleteAtlasNode`) removes the entire subtree at once without an optional "Delete Node Only & Promote Children Up 1 Level" choice.**
47. **Checklist items (`AtlasChecklistItem`) lack owner assignment, due dates, or 1-click "Promote Checklist Item to `Calque Plan` Task".**
48. **Cannot pin/favorite key Atlas nodes or bookmark strategic "Lenses" (Saved Views) inside a single large knowledge map.**

## G. Import, Export, Collaboration & Cross-Studio Continuity

49. **Zero Real-Time Yjs Multiplayer / Live Cursors / Per-Node Comments:** Like `Plan`, `Frame`, `Flow`, and `Deck`, Atlas writes monolithic `studioData.atlas` snapshots (`LWW`), causing simultaneous co-authors to overwrite each other's notes and mind-map edits!
50. **Zero Node Comment Threads / Review Annotations:** Reviewers reading an RFC or Architecture Topology in Atlas cannot highlight a sentence or pin a comment thread directly on a node.
51. **Obsidian Canvas `.canvas` Import/Export (`importObsidianCanvasToAtlas`, `exportAtlasToObsidianCanvas`) treats floating layout loosely and drops Obsidian file/link card types cleanly.**
52. **Markdown Export (`exportAtlasToMarkdown`) flattens Checklist, Pros/Cons, Excerpts, and SRE metrics unevenly—and re-importing via `parseMarkdownOutlineToAtlas` loses all rich node metadata (`color`, `status`, `scores`, `excerpts`, `pros/cons`)!**
53. **SVG Export (`exportAtlasToSvg`) omits relation arcs, boundary labels, and custom inline dark/light theme fidelity cleanly when topology view is active (`AtlasTopologyCanvas`).**
54. **Missing Notion ZIP / Confluence HTML / Roam JSON / XMind `.xmind` importers for teams migrating existing knowledge hubs.**
55. **`atlas-to-plan` bridge creates a disconnected Plan board without bidirectional status badges (when `ENG-42` ships in Plan, the linked `Atlas` node still says `exploring`!).**
56. **`atlas-incident-pack` bridge generates static postmortem Deck slides without including live Topology snapshot visuals, Blast Radius trees, or timeline excerpts cleanly.**
57. **Header Tab Overload (`AtlasStudioApp.tsx` VIEW_TABS):** Packing 8 views (`Map`, `Org`, `Fishbone`, `Timeline`, `Table`, `Outline`, `Matrix`, `Topo`) + `More Views` + Filters + AI + Graph + Flashcards + Pitch + Zen creates discoverability fragmentation where half the best features hide in secondary dropdowns.
58. **Skeleton Themes (`monochrome | rainbow | print`) only restyle branch stroke colors lightly rather than offering full layout styling presets (`Classic Hand-Drawn`, `Clean Executive`, `Dark Blueprint`, `Org Compact`).**
59. **No keyboard-only full navigation across all 8 views (`WASD`/Arrow spatial move, `Space` toggle collapse, `E` edit, `/` command bar).**
60. **Print HTML (`exportAtlasToPrintHtml`) renders outline text rather than embedding the visual SVG Mindmap/Topology/Decision Matrix charts nicely for PDF board packets.**

## H. Sub-Feature Depth & Reliability Edge Cases

61. **Decision Criterion Scores (`scores: Record<string, number>`) cannot mark `"N/A (Exclude from Weighted Average)"`, biasing partial matrices toward 0 scores.**
62. **Readiness Score (`computeServiceReadinessScore`) penalizes missing metadata strings without actionable 1-click "Run SRE Checklist & Fix Missing Fields" drawer.**
63. **Service `onCall` & `runbookUrl` sit as passive inputs rather than syncing from PagerDuty/Opsgenie schedules or verifying `200 OK` reachability.**
64. **Mind Map Edge Styling lacks tapered organic curves, orthogonal elbow branches, or custom edge labels directly on parent-child connectors.**
65. **Canvas Node Copy/Paste (`⌘C` / `⌘V` subtree clone across two different Atlas boards) is missing.**
66. **No "Convert Selected Mind Map Branch → Sub-Board (`[[Child Atlas Doc]]`)" split refactoring for maps growing past 150 nodes.**
67. **Excerpt URLs & Runbook URLs lack rich preview unfurling (Page Title, Favicon, GitHub PR/Issue status pill).**
68. **Tree Matrix & Outline don't support drag-and-drop row reordering across pillars cleanly.**
69. **Multi-parent / DAG concepts in Mind Map (`Add Secondary Parent`) cannot be modeled cleanly outside weak `RelationArc` dashes.**
70. **Audio/Podcast Summary Mode ("Generate 2-min NotebookLM-style spoken briefing from this Atlas research map") absent despite already having audio primitives in the workspace.**
71. **No Public Wiki Publish Mode (`/wiki/:slug` clean read-only documentation portal with left tree nav, instant search, and table of contents for external customers or new hires!).**
72. **Template gallery (`ATLAS_TEMPLATES`) lacks domain depth (Product Discovery Opportunity Solution Tree, OKR Cascade, Competitor Teardown Matrix, Postmortem 5-Whys, Tech Radar).**
73. **No Change Log / "What Changed in Knowledge Graph Since Last Week" unread digest highlight on Dashboard.**
74. **Large Atlas maps (>250 nodes) render full unvirtualized DOM/SVG trees on `AtlasSpatialCanvas` and `AtlasOutlineView`, causing noticeable lag during fast typing in `AtlasNodeSidecar`.**
75. **Keyboard shortcuts (`1..8` view switching) can leak into inputs if focus checks miss contenteditable/select edge cases.**
76. **MCP `/api/mcp` summary for Atlas exposes shallow counts/titles instead of returning full markdown briefs, decision matrix winners, and SRE outage blast-radius graphs to IDE agents.**
77. **No Bulk Tag / Bulk Status / Bulk Owner action bar when filtering nodes in `Outline` or `Table` view.**
78. **Fishbone & Timeline layouts don't auto-adapt card sizing nicely when titles exceed 60 characters, causing text clipping inside fixed-width layout rects.**
79. **Atlas lacks `LinkedSuiteSwitcher` integration in its top header (`AtlasStudioApp.tsx` didn't wire `LinkedSuiteSwitcher` unlike Schema/Flow/Plan/Deck!), stranding Atlas outside the quick suite-navigation bar!**
80. **No Scheduled Automated Weekly Digest ("Email/Slack every Monday: 3 `exploring` decisions stale >14 days, 2 SLA breaches in Topology") to keep Atlas living rather than becoming stale docs.**
