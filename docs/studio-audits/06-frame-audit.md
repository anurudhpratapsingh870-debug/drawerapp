# Calque Frame (`frame`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/frame/FrameStudioApp.tsx`, `src/components/frame/FrameStageCanvas.tsx`, `src/components/frame/FrameLeftRail.tsx`, `src/components/frame/FrameNodeRenderer.tsx`, `src/components/frame/FrameInspectorPanel.tsx`, `src/components/frame/FramePrototypePlayer.tsx`, `src/components/frame/FrameTokensDrawer.tsx`, `src/components/frame/FrameAccessibilityPanel.tsx`, `src/utils/frameEngine.ts`, `src/utils/wireframeCodeCompiler.ts`, `server.ts` (`/api/ai/wireframe-code`, `/api/ai/studio-assist`).

> **Architectural Verdict Note:** Many of Frame's structural limits (#1–#18 below) exist because Frame currently attempts a limited manual preset-block Figma clone instead of embracing an **AI-Native Generative Component Studio** built on top of its existing typed `FrameDesignTokens`, `FrameComponentMaster`, `FramePrototypeVariable`, `FrameArtboardBaseline`, and React/Tailwind compiler primitives.

---

## A. Component Model & Structural Hierarchy (`frameEngine.ts`, `FrameNodeRenderer.tsx`, `FrameStageCanvas.tsx`)

1. **Flat 1-level `FrameArtboard.nodes[]` hierarchy — zero recursive component nesting:** A `card`, `modal`, or `sidebar` cannot actually contain real child `FrameNode` elements (`children?: FrameNode[]`); `groupId` only groups IDs loosely on a flat array without true Flexbox parent→child Auto-Layout frames!
2. **Rigid 15-preset `FrameNodeType` ceiling (`navbar`, `hero`, `button`, `input`, `card`, `metric`, `list`, `tabs`, `avatar`, `modal`, `sidebar`, `table`, `toast`, `tabbar`, `icon`):** You literally cannot build a custom date-picker, pricing comparison slider, multi-column checkout stepper, Kanban lane, interactive chart, or bespoke SaaS widget without hacking flat `card` placeholders.
3. **Zero Token-Bound Custom TSX / Live HTML Generative Component Slot:** `FrameNodeRenderer` uses a closed 520-line `switch (node.type)` statement instead of supporting a sandboxed live-rendered generative React/Tailwind node bound cleanly to CSS `var(--frame-*)` tokens!
4. **Auto-Layout (`auto-vertical`, `auto-horizontal`, `css-grid`) lacks per-child `Fill Container` vs `Hug Contents` vs `Fixed` sizing constraints and `flexGrow` weights.**
5. **No nested mixed Auto-Layout direction (e.g., Horizontal Navbar inside Vertical Page Stack containing a 2-column Grid Card):** Real responsive UI relies on nested vertical + horizontal flex stacks (`Frame` within `Frame`), which flat artboard nodes cannot express.
6. **Constraints (`horizontal: left|right|center|scale`, `vertical: top|bottom|scale`) fail silently on non-trivial edge resizing and don't support responsive CSS media-query breakpoint rules (`mobile` vs `desktop` overrides on the same semantic component).**
7. **Text node vs Card node confusion:** There is no dedicated lightweight `text` primitive or `badge` / `divider` / `checkbox` / `switch` / `progress` primitive; users must abuse `hero` or `button` or `metric` just to place a section heading or toggle!
8. **Vector Path / Custom SVG Illustration / Icon upload primitive is missing:** `icon` renders minimal preset SVG badges (`IconGridPattern`, etc.) with no Lucide/Heroicon picker, raw SVG paste-as-vector-node, or raster/media asset slot (`image` / `video`)!
9. **Scrollable overflow inside sub-containers (`horizontal carousel` or `sticky sidebar + scrolling table`) is unsupported:** Only top-level `artboard.scrollable` exists; inner scrolling regions (`overflow-x-auto`, `overflow-y-auto`) cannot be modeled.
10. **Z-index / Layer reordering in `FrameLeftRail` (`layers` tab) moves flat array order without nested container folding, search filtering, or lock/hide keyboard shortcuts directly on canvas.**

## B. Generative AI UI Ceiling (`server.ts` `/api/ai/studio-assist`, `FrameStudioApp.tsx`, `wireframeCodeCompiler.ts`)

11. **`frame-generate-flow` AI prompt hardcodes returning exactly 2 screens (`Design 2 realistic... screens`) with 4–6 nodes drawn ONLY from 14 fixed enums (`server.ts` lines 2756–2813):** Even Gemini 4 is artificially boxed into tiny primitive toy screens rather than generating rich 12-to-25-component production UIs or full multi-screen app architectures!
12. **AI generation outputs ONLY "happy-path" screens — zero automatic state matrices:** Prompting "Stripe Checkout" never generates the synchronized `Loading Skeleton`, `Empty Cart`, `Promo Code Applied`, and `Declined Card Error` artboard variations automatically.
13. **Zero Workspace Context Grounding in AI Generation:** `frame-generate-flow` ignores `Schema` ERDs (`users`, `invoices`, API endpoints), `Atlas` PRDs/requirements, and `Flow` user journeys in the same workspace—so generated labels invent dummy placeholder names instead of real product entities and API contracts!
14. **No In-Place Selection Prompt Editing ("Make selected card a 3-tier pricing table with annual toggle"):** `SelectionQuickBar`-style conversational node/artboard editing does not exist inside `FrameStageCanvas`; AI only runs inside the top modal or blunt `frame-copy-polish` (`realistic` | `stress-de`)!
15. **No AI Reference-to-Editable-Components Decomposer:** Uploading a screenshot/sketch (`aiSketchDataUrl`) asks Gemini to approximate it with 4–6 basic preset boxes instead of faithfully reconstructing typography hierarchy, color tokens, grids, and custom UI slots cleanly.
16. **Disconnected `/api/ai/wireframe-code` vs `frameEngine.ts`:** `wireframeCodeCompiler.ts` translates *canvas* `ExcalidrawElement` boxes while `FrameInspectorPanel` uses deterministic template emitters (`emitArtboardReactTailwind`)—so Frame has zero AI-assisted production React/Next.js codebase export that matches the user's actual Tailwind/component patterns!
17. **`frame-copy-polish` limits input to `.slice(0, 14)` nodes (`server.ts` line 2854):** Any realistic screen with >14 elements silently leaves the bottom half of the screen untouched in English when testing German localization (`stress-de`)!
18. **No AI Brand Token Extractor ("Paste brand URL / logo colors → synthesize Light + Dark + High-Contrast `FrameDesignTokens` automatically").**

## C. Stage Canvas, Manipulation & Visual Polish (`FrameStageCanvas.tsx`)

19. **Zero Undo / Redo (`⌘Z` / `⌘⇧Z`) stack anywhere inside `FrameStudioApp.tsx`:** Look at `FrameStudioApp.tsx` imports & state—unlike `Flow` or `WhiteboardEditor`, pressing `⌘Z` after accidentally deleting an artboard or node does **nothing**! Wait—let's double check `FrameStudioApp.tsx`! Zero local undo stack exists!
20. **Drag-to-create marquee selection box missing on `FrameStageCanvas`:** Multi-selection requires `Shift`-clicking nodes one by one; you cannot drag a marquee rectangle across 4 elements inside an artboard.
21. **Zoom & Pan ergonomics rely on native browser scrollbars + +/- zoom buttons rather than Figma-smooth Spacebar+Drag hand pan, trackpad pinch-to-zoom, and `Shift+1` (Zoom to Fit All) / `Shift+2` (Zoom to Selection).**
22. **Artboard resizing drag handles work horizontally (`onResizeArtboardWidth`), yet lack bottom-edge manual height dragging, corner aspect lock, or interactive device-frame chrome toggle (iPhone Dynamic Island / Safari Desktop URL bar overlay).**
23. **Node inline double-click text editing missing directly on stage:** Renaming a button `"Continue"` or hero headline forces clicking the canvas element, moving cursor to `FrameInspectorPanel`, finding the Label field, and typing there.
24. **Spacing measurement overlays (`Alt` pressed distance guides) only compute basic sibling bounds without persistent redline spacing pills between hovered target and parent padding margins cleanly under zoom scaling.**
25. **No Pixel Grid / 8px Baseline Overlay customization beyond 3 presets (`baseline`, `columns-12`, `columns-4`) without gutter/margin numeric inputs.**
26. **Rulers (`showRulers`) & Guides (`FrameGuideLine`) don't sync cleanly with scrolled viewport offsets or support Shift-snap pixel coordinates + double-click guide exact numeric entry.**
27. **No Section / Group Containers wrapping multiple Artboards ("Onboarding Flow · 5 Screens") for organizing 20+ artboards on a large product stage.**
28. **Canvas Background color selector (`canvasBackgroundSelected`) edits limited backdrop states rather than offering instant light/mid-gray/dark workspace backdrops for checking white vs dark-mode screens simultaneously.**

## D. Styling, Typography & Inspector UX (`FrameInspectorPanel.tsx` — 2,242 lines)

29. **2,242-line monolithic Inspector file mixing Artboard props, Node visual styles, Prototype edge authoring, Variable creation, Dev Annotations, Baseline Diffing, and 5-target Code Emitters in one long scroll!**
30. **Single fill & stroke model — no Gradients (linear/radial/mesh), Multi-layer fills, Backdrop Blur (`backdrop-filter: blur()`), Blend Modes, or Image Fills!**
31. **No Independent Border Sides (`border-bottom-only` hairline divider) — `strokeWidth` applies uniformly around all 4 edges.**
32. **`FrameCustomShadow` supports 1 drop shadow tuple without color/opacity RGBA picker or inner shadow / focus ring glow tokens.**
33. **Typography controls (`FONT_FAMILIES`: 5 hardcoded names) don't load actual webfont CSS (`Geist`, `Space Grotesk`, etc.) into the iframe/renderer cleanly unless already present on `document`—resulting in font fallback lies!**
34. **Text alignment (`left|center|right`), text decoration (`underline`, `strikethrough`, `uppercase` transform), and truncation (`line-clamp-2`) toggles missing from Type inspector.**
35. **Numeric scrubbing inputs (dragging over `W`, `H`, `X`, `Y`, `Radius`, `Gap` labels like Figma) absent—requires clicking and typing integers.**
36. **Pastel swatch palette (`PASTEL_SWATCHES`) is 6 hardcoded hexes rather than dynamic semantic status/brand token swatches (`Success`, `Warning`, `Danger`, `Info`, `Surface-Raised`) linked to `FrameDesignTokens`!**

## E. Design Tokens & Component Master System (`FrameTokensDrawer.tsx`, `frameEngine.ts`)

37. **No Component Variants Matrix (`Size × Tone × State × Icon` axes) on `FrameComponentMaster`:** Promoting a node creates a single frozen master snapshot (`promoteNodeToMaster`) without structured variant axes (`variant=primary|ghost|danger`, `size=sm|md|lg`) switchable via crisp Inspector dropdowns!
38. **Component Slot Properties (boolean toggles like `showLeadingIcon: true`, `hasBadge: false`, `textOverride`) don't exist cleanly for structured Master reuse.**
39. **`Propagate Master` (`propagateMasterToInstances`) only pushes flat style/label fields destructively unless tracked in `instanceOverrides[]`—and has no visual "Show Modified Instances / Compare to Master" diff view.**
40. **Tokens (`FrameDesignTokens`) cover only 7 palette colors + 1 spacing unit + 1 radius scale:** Missing Semantic Color Scopes (`danger`, `warning`, `success`, `focusRing`), Elevation Shadows scale (`sm/md/lg`), Typography Role Tokens (`display`, `h1`, `body`, `mono` mapped dynamically), and Custom User-Created Mode names (e.g., `Brand A`, `Brand B`, `ACME White-Label`).**
41. **No Token Aliasing / Primitive-to-Semantic Two-Tier Architecture (`blue-600` → `color.action.primary`) cleanly represented in UI despite partial W3C JSON export (`exportTokensToW3cJson`).**
42. **Design System Audit (`computeDesignSystemAudit`) measures hardcoded vs token colors passively without 1-click "Snap Hardcoded Hexes to Nearest Design Token" auto-fix!**
43. **No Cross-Board Shared Team Component & Token Library:** `components[]` and `tokens` trap inside a single `Frame` board JSON—changing a primary button in one board never updates other Frame boards in the same workspace!

## F. Interactive Prototyping & Flows (`FramePrototypePlayer.tsx`, `frameEngine.ts`)

44. **Interactive form inputs (`type: 'input'`) inside `FramePrototypePlayer` are static visual cards—users testing a prototype CANNOT actually type an email/password, check a checkbox, or toggle tabs live!**
45. **Prototype variable expressions (`FramePrototypeVariable`) allow basic single equality conditions (`== | != | > | <`) and `set/toggle/increment` ops without template string interpolation (`Welcome, {{userName}}` or `Total: ${{seatCount * 29}}`) inside rendered node labels!**
46. **No Multi-Action Chaining per Trigger (`On Click → Set Variable isLoading=true → Delay 800ms → Navigate to Success Screen`)!** Only 1 `PrototypeEdge` fires cleanly per source+trigger.
47. **Smart Animate / `smart-morph` (`computeSmartAnimateMatches`) only computes label match sets (`Set<string>`) with basic CSS keyframe hints rather than true spring-interpolated `(x, y, w, h, opacity, color)` FLIP animation between screens!**
48. **Scroll interactions missing:** No Fixed Sticky Headers/Tabbars (`node.sticky === 'top'|'bottom'` rendered faithfully inside fixed mobile viewport frame during scroll), Scroll-To-Anchor actions, or Horizontal Swipe carousels.
49. **No Device Keyboard / Native Sheet / Toast overlay stacking (opening a modal over an already-scrolled background screen loses scroll position or dims inconsistently).**
50. **Click Heatmap (`recordHeatmap`, `showHeatmap`) in `FramePrototypePlayer` stores clicks ephemerally in local component React state—closing the modal erases all usability test click logs!**
51. **Zero Shareable Public Prototype Link (`/prototype/:shareId`) with clean mobile frame preview & unauthenticated Stakeholder Comment Pins!** (Share currently shares the full editor/board or embed instead of a dedicated Figma-Player presentation URL).
52. **No Interactive Node-Wire Bezier Curves visible in Prototype Mode across artboards that can be dragged cleanly when zooming or dragging artboards around (edges visually compete or clip on scrolled stage bounds).**
53. **Multiple Prototype Flows per File (`Flow 1: Onboarding`, `Flow 2: Settings Billing`) missing:** Only one global `isStartScreen` boolean exists across all artboards on a board!

## G. Dev Inspect, Spec Diffing & Code Export (`FrameInspectorPanel.tsx`, `frameEngine.ts`)

54. **Deterministic Code Emitters (`emitArtboardReactTailwind`, `emitNodeSwiftUi`, `emitNodeFlutter`) generate flat absolute-positioned `div` coordinates (`style={{ left, top, width, height }}` in free mode) or generic toy wrappers rather than clean semantic Flex/Grid production TSX (`<header>`, `<main>`, `<form>`, Tailwind responsive `md:` classes)!**
55. **Multi-file Project / Zip Export missing:** Exporting React/Tailwind dumps single-screen snippets without `tokens.css`, `tailwind.config.ts`, reusable `components/*.tsx` files (from `FrameComponentMaster`), and `App.tsx` router wiring all screens together!
56. **Baseline Diff (`captureArtboardBaseline`, `computeArtboardBaselineDiff`) stores only ONE single snapshot (`baselineSnapshot`) per artboard without named version snapshots (`v1.0 Approved`, `v1.1 Sprint 4`) or visual ghost-overlay comparison on canvas!**
57. **`Code Connect` (`node.codeConnect`) is an unvalidated free-text path string (`@/components/Button`):** Zero GitHub repo scan to autocomplete real React components/props from the team's actual repository!
58. **`Dev Annotation` (`endpoint`, `rule`, `owner`) sits isolated inside Frame instead of picking live endpoints straight from the workspace's `Schema` OpenAPI/DB model!**
59. **Asset Slice Export (`exportNodeAssetSlice`: `@1x SVG`, `@2x PNG`, `@3x WebP`) renders synthetic programmatic SVG approximations of widgets instead of capturing true live DOM/Canvas fidelity cleanly across custom fonts/shadows.**
60. **No Keyboard Redline Measure Inspector Mode (`inspect` mode hover-between-any-two-nodes pixel distance crosshairs like Figma Dev Mode).**

## H. Accessibility (`FrameAccessibilityPanel.tsx`, `frameEngine.ts`)

61. **WCAG 2.2 checks (`auditArtboardAccessibility`) evaluate color contrast + 44×44 touch targets nicely, yet miss Focus Order cycle validation, ARIA landmark hierarchy (`<h1>` → `<h2>` heading skips, missing `<main>` / `<nav>`), form `<label>` associations, and `prefers-reduced-motion` transition checks.**
62. **Vision Simulation (`protanopia`, `deuteranopia`, `tritanopia`, `achromatopsia`) applies basic CSS SVG color-matrix filters without showing side-by-side confusion pair warnings (e.g., `"Red Error & Green Success buttons indistinguishable under Deuteranopia"`).**
63. **Tab Order overlay (`showTabOrder`) draws numbered badges passively without allowing drag-reordering of tab index priority directly in the rail/canvas.**

## I. Figma Interop, Collaboration & Cross-Studio Continuity

64. **Zero real Figma Import (`.fig`, Figma REST API URL paste, or Figma Clipboard SVG/HTML JSON paste):** Designers migrating existing Figma frames into Calque Frame have zero direct import path!
65. **Zero Real-Time Yjs Multiplayer / Live Cursors / Selection Locks:** Two designers or PM+Engineer collaborating on screens inside `FrameStudioApp` overwrite each other's entire `frameState` JSON via `onUpdateScene` (`LWW`)!
66. **Stage Comments (`PrototypeComment`) only show/pin smoothly inside `FramePrototypePlayer` (`showComments`, `commentPinMode`), NOT directly on the main Design Stage canvas beside artboards!**
67. **No Comment Thread Replies (`PrototypeComment` is a single string + `resolved` flag, missing multi-author reply lists and `@mentions`).**
68. **Exporting/Embedding Frame inside `Deck` (`DeckLivePortal`) shows a static summary card (`headlineStats`, `previewItems`) instead of embedding an actual clickable miniature `FramePrototypePlayer` right inside the Deck slide!**
69. **Bridges (`frame-to-plan`, `frame-to-trace`) are one-shot copies:** Changing an API endpoint or adding a new error-state artboard in `Frame` never flags linked `Plan` frontend tickets as out-of-date!
70. **No Reverse `Schema → Frame` CRUD/UI Scaffolding or `Atlas PRD → Frame` auto-screen generator integrated cleanly into Frame's "New Artboard" kickoff.**

## J. Responsive Shell, Performance & Polish (`FrameStudioApp.tsx`, `FrameLeftRail.tsx`)

71. **Left Rail (`FrameLeftRail.tsx`) hides completely below `md` (`hidden md:flex`) with no mobile/narrow drawer toggle button to access Layers, Artboards, UI Kit, or Component Masters on tablets/small screens!**
72. **Stage Canvas lacks Artboard quick-duplicate (`⌘D` on selected artboard header) or "Create Responsive Pair (Duplicate Mobile → Auto-Reflow Desktop 1440)" single-click button on artboard chrome.**
73. **Hardcoded Stage Bounds (`stageBounds = max(1200, maxX+160)`):** Adding artboards negatively (`x < 0` or `y < 0`) clips artboards off the scrollable left/top edges!
74. **Artboard auto-arrange / tidy ("Align 6 artboards in neat 2-row flow grid") missing on canvas background selection.**
75. **Prototype Variable Panel hides deep inside `FrameInspectorPanel` when background/artboard selected rather than a quick Variables Drawer tab cleanly visible alongside `Design Tokens`.**
76. **`FrameTokensDrawer` mixes raw hex `<input type="color">` without saved brand preset galleries, contrast pair previewer (Text on Accent, Muted on SurfaceAlt), or Tailwind v4 `@theme` CSS snippet output.**
77. **Export Modal (`FrameStudioApp.tsx`) lacks live multi-screen Storybook / Interactive Sandbox URL preview link ("Open Live App Preview in New Tab").**
78. **No Component Usage Tracker ("This Button Master is used on 9 artboards — click any instance to jump there").**
79. **Keyboard shortcuts conflict or fail on macOS/Windows differences (`Delete`/`Backspace`, `1/2/3` mode switch missing from `VELUM_SHORTCUT_CATALOG` global help modal).**
80. **Large Frame boards (>20 rich artboards) re-render all artboards & accessibility checks synchronously on every keystroke in `FrameInspectorPanel` without virtualization or memoized per-artboard inspection.**
