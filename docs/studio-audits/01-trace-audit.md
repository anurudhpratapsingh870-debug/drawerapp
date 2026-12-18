# Calque Trace (`sketch`) — Deep Component & Feature Audit (80 Problems)

**Scope Inspected:** `src/components/shells/SketchDesignShell.tsx`, `src/components/WhiteboardEditor.tsx`, `src/components/sketch/TraceReferenceModal.tsx`, `src/components/SelectionQuickBar.tsx`, `src/components/CanvasDirectOverlays.tsx`, `src/components/CanvasMinimapOverlay.tsx`, `src/components/CanvasRulersOverlay.tsx`, `src/components/CanvasSlashMenu.tsx`, `src/components/ColorStudioPopover.tsx`, `src/components/GeometryInspectorSection.tsx`, `src/components/FindReplacePanel.tsx`, `src/components/StencilLibraryDrawer.tsx`, `src/components/SmartExportModal.tsx`, `src/utils/traceEngine.ts`, `src/utils/traceInkGeometry.ts`, `src/utils/sketchPlusEngine.ts`, `src/utils/sketchDefaults.ts`, `src/utils/excalidrawGeometry.ts`, `src/utils/excalidrawLib.ts`, `src/utils/canvasProEngine.ts`, `src/utils/canvasRichTextRenderer.ts`, `src/utils/signatureCanvasRenderer.ts`, `server.ts`.

---

## A. Freehand Ink, Brush Physics & Trace Geometry (`traceEngine.ts`, `traceInkGeometry.ts`, `WhiteboardEditor.tsx`)

1. **Synthetic pressure curves only — Web PointerEvents `e.pressure` / `tiltX` / `tiltY` not preserved end-to-end:** Pen styles (`fineliner`, `fountain`, `brush`, `marker`, `chisel-nib`) look good cosmetically, but stylus tilt azimuth (`tiltX`/`tiltY`), twist, and barrel-button eraser switching are not captured into true calligraphic angle modulation.
2. **Post-stroke stabilization instead of live predictive smoothing:** `stabilizeStrokePoints` in `traceEngine.ts` runs after lift or beautify rather than real-time pulled-string / lazy-mouse live cursor preview during fast drawing, causing visible jitter while sketching and sudden path snapping on pointer-up.
3. **RDP simplification drops sharp corners along smooth curves (`simplifyPolylineRDP`):** Ramer-Douglas-Peucker has no cusp/corner preservation detector, so fast handwritten letters like `M`, `W`, `4`, or sharp diagram bends round out aggressively at higher `inkSmoothing` values.
4. **Pixel-vs-vector eraser asymmetry (`eraserMode: 'stroke' | 'object'`):** Stroke-segment splitting (`splitFreedrawStroke`) cuts `points` in coarse discrete chunks without exact geometric intersection interpolation along segment edges, leaving jagged stub endpoints when trimming cross-hatched sketches.
5. **Highlighter ink layering blends inconsistently in Dark Mode:** `isHighlighter` strokes rely on translucent opacity blending without `multiply`/`screen` dark-surface compositing rules or auto-z-ordering behind crisp foreground black/ivory strokes.
6. **Chisel-nib outline (`computeChiselInkOutline`) self-intersects on tight loops:** When nib direction reverses rapidly inside cursive handwriting, the offset ribbon twists into bowtie polygons that render pinch gaps when filled.
7. **No multi-page ink palm-rejection heuristics:** Touch + Apple Pencil / stylus events in `WhiteboardEditor.tsx` do not differentiate `pointerType === 'pen'` from accidental palm `pointerType === 'touch'` contacts during zoom/draw transitions.
8. **Handwriting-to-Text (OCR) missing on selected `freedraw` clusters:** Users can convert strokes to geometric shapes (`recognizeHandDrawnShapeEnhanced`), but cannot select handwritten labels/annotations and convert them into native editable `text` elements.
9. **Ink selection stays bound to raw bounding box:** You cannot lasso-erase or lasso-recolor partial sub-paths of merged strokes cleanly without regenerating new elements and losing z-index/group ordering.
10. **No pressure calibration / curve editor per brush:** `SketchBrushStyle` exposes preset nibs in `SketchDesignShell.tsx`, but offers no pressure-sensitivity curve (`minWidth%`, `maxWidth%`, `velocityThinning`, `taperStart/End`) popover.

## B. Trace Image Underlay & Raster Vectorizer (`TraceReferenceModal.tsx`, `traceEngine.ts`)

11. **Hard 220px downsampling cap in `sampleImageToBitmap`:** High-resolution sketches, iPad exports, or UI screenshots are clamped to `maxDim = 220` before contour tracing, destroying fine typography, icons, and thin dividing lines.
12. **Hard 140-stroke cap in `traceMonochromeContourPaths` (`maxStrokes: 140`):** Complex whiteboards or architectural photos truncate silently partway through contour extraction, dropping entire quadrants of the drawing without prioritizing longest/largest contours first.
13. **Monochrome-only vectorization:** `sampleImageToBitmap` collapses RGBA directly to grayscale `luma`, discarding color channels completely—users cannot color-quantize or trace multi-color whiteboard marker photos (red/blue/black markers) into colored vector strokes.
14. **Pixel-staircase artifacts in contour walker:** Chain tracing produces axis-aligned staircase artifacts before RDP runs, rather than Chaikin smoothing or Potrace-style cubic Bezier curve fitting (`svgPath` / smooth quadratic splines).
15. **No centerline skeletonization mode (`Zhang-Suen` / medial axis):** Drawing outlines around thick marker lines produces hollow double-walled outlines (`outline` tracing) instead of single centerline strokes editable as diagrams or arrows.
16. **Underlay (`createTraceUnderlayElement`) lacks real-time crop, perspective de-skew, or contrast controls:** Photos of skewed angled whiteboards placed on Trace cannot be 4-corner perspective-rectified inside the canvas or `TraceReferenceModal.tsx`.
17. **No interactive zoom/pan or before/after split slider inside `TraceReferenceModal.tsx`:** The SVG preview renders statically; users adjusting `threshold` and `simplifyEps` sliders cannot inspect small details at 200% zoom or toggle original-vs-traced overlay comparison.

## C. Shape Recognition & Geometric Construction (`traceEngine.ts`, `canvasProEngine.ts`, `GeometryInspectorSection.tsx`, `shapeMorphingEngine.ts`)

18. **Only 10 heuristic shape classes recognized (`line`, `circle`, `rectangle`, `diamond`, `triangle`, `arrow`, `pill`, `star`, `cloud`, `double-arrow`):** Common sketching primitives like parallelograms, hexagons, cylinders/databases, sticky cards, bracket pairs, or curved double-headed arcs fall back to raw ink.
19. **No multi-stroke delayed recognition ("draw square in 4 separate strokes"):** `recognizeHandDrawnShapeEnhanced` evaluates only a single stroke at pointer-up; anyone drawing a box with 4 separate pen lines gets 4 straight lines instead of a closed rectangle.
20. **Hold-to-Snap ("draw and pause 400ms to snap") absent in live canvas flow:** Shape assist either converts eagerly/toasts after pointer-up or requires manual click on `Beautify Selection`, lacking Procreate/Apple-Freeform-style hold-to-snap with live corner preview while pen is still down.
21. **Boolean geometry operations missing (`Union`, `Subtract`, `Intersect`, `Exclude`):** `GeometryInspectorSection.tsx` supports numeric `x`, `y`, `w`, `h`, `angle`, and corner `borderRadius`, but cannot combine primitive vector shapes into compound icons/cutouts.
22. **No Bézier pen / anchor-node vector editing tool:** `line` and `freedraw` elements lack editable quadratic/cubic control handles (`inHandle` / `outHandle`), smooth vs corner vertex toggles, and path-open/close actions.
23. **Connector routing (`connectorRoutingEngine.ts`) ignores curved/elbow manual waypoint pinning after relayout:** Moving connected shapes recalculates orthogonal routes via heuristic bounds and discards user-adjusted midpoint handles unless manually locked in limited cases.
24. **Arrows bound to `freedraw` ink strokes behave poorly:** Dropping an arrow onto a `freedraw` outline binds to the axis-aligned bounding box corners rather than closest contour point, leaving floating gaps on circles/blobs.
25. **`Flip Horizontal / Vertical` doesn't mirror asymmetric multi-point paths/text cleanly:** Flipping grouped diagrams or `speech-bubble` / `chevron` variants mirrors geometry inconsistently with `angle` rotation and text orientation.
26. **No rotational snap increment / orbit pivot control:** Rotating elements in `GeometryInspectorSection.tsx` always pivots around geometric center `(cx, cy)` with no Shift-15° visual protractor HUD or custom transform origin handle.

## D. Typography, Rich Text, Sticky Notes & Tables (`canvasRichTextRenderer.ts`, `tableKeyboardEngine.ts`, `SketchDesignShell.tsx`)

27. **Single-style text block limitation for basic shapes:** Native shape labels (`rectangle`, `ellipse`, `diamond`) don't support mixed bold/italic/code/color runs (`richText` spans) as seamlessly as standalone text nodes across SVG/PNG/PPTX exports.
28. **Curved / text-on-path rendering missing:** Designers annotating circular diagrams, radial sketches, or arrows cannot bend labels along arcs or curved connector splines cleanly without fixed horizontal bounding boxes.
29. **Font selection relies on only bundled/CSS preset families (`SKETCH_FONT_FAMILIES`):** No custom workspace font upload, Google Fonts picker, or variable font weight/optical-size sliders beyond fixed `SketchHeadingFont` presets.
30. **Rich Table elements (`tableKeyboardEngine.ts`) lack formula evaluation, column sort, cell merge, and resize drag handles:** Tables work for keyboard grid navigation, but lack `=SUM()`, column width dragging on canvas borders, frozen header rows, and CSV paste-into-table directly at cursor.
31. **No LaTeX / KaTeX mathematical equation blocks:** Technical/academic Trace users must screenshot equations or fake fractions with plain text boxes.
32. **Sticky note (`sticky`) sizing and auto-fit text truncation in SVG/thumb previews:** Very long text in stickies clips or overflows visually during zoom-out / `SceneThumbnailSVG.tsx` rendering rather than smooth auto-scaling font thresholds.
33. **List & checklist indentation inside shapes lacks keyboard `Tab`/`Shift+Tab` sub-bullets:** Text editing inside canvas boxes handles Enter poorly for nested Markdown checklists (`- [ ]`) vs plain lines.

## E. Canvas Frames, Slide Storyboarding & Web Embeds (`sketchPlusEngine.ts`, `CanvasDirectOverlays.tsx`, `SketchDesignShell.tsx`)

34. **Nested frame-inside-frame parenting is fragile:** Moving a frame moves colliding top-level elements heuristically rather than maintaining explicit `frameId` child membership arrays, causing overlapping adjacent frames to steal child elements unintentionally.
35. **Clipped content (`frame` overflow masking) not enforced consistently during SVG/PPTX export:** Elements peeking outside a `Slide 16:9` frame render properly on screen only when clipped, yet often bleed out in batch slide previews or exported `.pptx` bounds.
36. **Web embeds (`parseWebEmbedUrl`) break on strict `X-Frame-Options` / CSP sites without fallback OpenGraph preview:** Embedding Notion, GitHub PRs, Linear, or private docs inside `web-embed` yields a blank browser error frame instead of server-fetched metadata link cards with favicon/summary.
37. **Interactive web embeds (`embedInteractive`) fight canvas pointer gestures:** Once toggled interactive, accidental scroll/wheel over the iframe steals canvas pan/zoom focus, trapping the user inside the embedded map/Figma viewport.
38. **Frame background transparency & export background mismatch:** Changing global `canvasBackground` tints the workspace, but individual `frame` artboards don't support independent per-frame gradient/grid/image backgrounds cleanly.
39. **No Presentation Spotlight / Frame-to-Frame laser path transitions inside Trace's Present Mode:** Advancing between `getOrderedSlideFrames` slides jumps straight to frame bounds without speaker-note teleprompter sync or per-frame step reveals.

## F. Media, Image Editing & Stencil Libraries (`StencilLibraryDrawer.tsx`, `excalidrawLib.ts`, `SketchDesignShell.tsx`)

40. **Image crop mode (`onEnterImageCropMode`) is basic rectangular crop only:** No circular/rounded-mask clipping, aspect-ratio presets (`1:1`, `16:9`), opacity masking, brightness/contrast filters, or one-click background removal.
41. **Vector SVG import (`SVG` pasted or uploaded) flattens into static bitmap `image` instead of editable vector strokes/shapes:** Importing SVG icons doesn't parse `<path>/<rect>/<circle>` into native recolorable Trace elements.
42. **Duplicate asset bloat in `localStorage` / `SceneDocument` JSON:** Pasting the same PNG screenshot 5 times duplicates base64 payloads if not deduplicated cleanly via content-hash blob IDs across pages and clipboard pastes.
43. **No `.excalidrawlib` URL-hash one-click library installation (`#addLibrary=`):** Users can upload local `.excalidrawlib` JSON files in `SketchDesignShell.tsx`, but cannot browse a live public stencil catalog or install community packs via share links.
44. **`StencilLibraryDrawer.tsx` & custom library items lack fuzzy tag search and parameterizable templates:** Saved components insert static element clones with zero smart-text token replacement or theme-color remapping.
45. **Animated GIF / Lottie / MP4 screen-recording drop on canvas unsupported:** Dropping a short Loom clip or GIF onto a sketch shows a static frame or fails, lacking inline timeline playback controls.

## G. Inspector, Quick Bar, Command Palette & Navigation (`SketchDesignShell.tsx`, `SelectionQuickBar.tsx`, `FindReplacePanel.tsx`, `CanvasMinimapOverlay.tsx`, `CanvasRulersOverlay.tsx`)

46. **Split inspector redundancy across `SketchDesignShell.tsx` (4,715 lines) and floating `SelectionQuickBar.tsx`:** Style controls (stroke, fill, roughness, opacity, font, routing) are partially mirrored between right rail, top flyouts, and quick bar with inconsistent control density and visual hierarchy.
47. **4,715-line monolith in `SketchDesignShell.tsx`:** Swatches, fill icons, sloppiness SVGs, pages manager, slide list, library browser, inspector, bottom bar, and top navbar all live in one massive component—slow to evolve and fragile for responsive breakpoints.
48. **`FindReplacePanel.tsx` operates on current page text only and misses metadata:** Does not search/replace across all `pages` simultaneously, inside `speakerNotes`, element `link` URLs, or filter by `shapeVariant`/`strokeColor`.
49. **No Layer Groups / Named Folder Tree in `SketchDesignShell` Left Panel:** Layers panel lists flat elements per page with visibility/lock toggles, but cannot expand/collapse `groupIds` folders, drag-reorder z-index directly in the tree, or batch-rename layers.
50. **`CanvasRulersOverlay.tsx` lacks persistent draggable guide lines & unit switching (`px` / `cm` / `in` / `%`):** Rulers render pixel tick marks cleanly, yet dragging from the ruler edge doesn't create snap-aware cyan guide lines with distance readouts like Figma/Sketch.
51. **`CanvasMinimapOverlay.tsx` shows coarse bounding blobs rather than live stroke/frame thumbnails and lacks quick viewport zoom rectangle dragging:** Users cannot grab the viewport box corners to smoothly resize zoom directly from the minimap.
52. **No Multi-Page Tabs bar at bottom/top (`StudioBottomTabsAndHistory.tsx`):** Switching across multi-page Trace files requires opening the Left Rail or menu drawer rather than browser-like draggable bottom tabs with color coding.
53. **Color Studio (`ColorStudioPopover.tsx`) lacks eyedropper (`EyeDropper` API), OKLCH perceptual sliders, or WCAG contrast check against canvas/shape fill:** Custom hex picking is sRGB/presets only with no instant AA/AAA legibility warning for text inside filled shapes.

## H. Export, Interop & Developer Workflow (`SmartExportModal.tsx`, `interopExportEngine.ts`, `boardMigrationImporters.ts`, `printTilingEngine.ts`)

54. **PPTX export (`freedrawToPptxShapeXml`) converts shapes/freedraw partially, while rich text/shadows/gradients rasterize or lose editability:** PowerPoint round-tripping cannot preserve bound connector dynamic attachments or complex hatch fills natively.
55. **SVG export embeds font family names without `@font-face` / glyph path outlining option:** Opening exported SVGs in Illustrator/Figma without `Virgil` or `Excalifont` installed shifts typography and breaks box layouts.
56. **Print Tiling (`printTilingEngine.ts`) lacks live canvas tile-grid overlay preview:** Users splitting a huge whiteboard into A4/Letter posters have to guess page splits in the export modal rather than seeing dashed page boundaries on the live canvas.
57. **No clean Miro `.rtb` / FigJam clipboard paste fidelity:** Pasting copied nodes directly from Figma/FigJam/Miro (`boardMigrationImporters.ts`) degrades connectors, sticky authors, and frame nesting.
58. **Mermaid (`mermaidSync.ts`) is mostly one-way or brittle on edits:** Editing a Mermaid-generated diagram visually on Trace canvas does not keep a live synced bidirectional Mermaid code pane open alongside the sketch (unlike `Architect`).
59. **No PNG transparent high-DPI region export by marquee frame alone without modal hops:** Selecting 4 objects and hitting `⌘⇧C` doesn't offer an instant copy-as-PNG + copy-as-SVG toggle toast for Slack/Linear pasting.
60. **Offline large-board JSON export blocks main thread (`JSON.stringify` synchronous):** Boards with thousands of dense `freedraw` points freeze the UI briefly during export/auto-save without worker serialization or point quantization.

## I. Collaboration, Versioning & Workspace Integration (`yjsCollabEngine.ts`, `WhiteboardEditor.tsx`, `localFileSync.ts`)

61. **No Follow-Me spotlight lock mode independent of Presenter:** In collaborative Trace sketching, collaborators cannot click a teammate's avatar chip to silently mirror their viewport pan/zoom while co-sketching.
62. **Comment pins (`CommentThread`) attach to static `(x, y)` coordinates, not to element IDs:** Moving a sketched component leaves its comment pin stranded in empty whitespace instead of moving cleanly with the card.
63. **No inline `@mention` user autocomplete or Slack/email ping inside Trace comments:** Comments are plain text threads with resolve/delete, lacking notifications (`notificationInboxEngine.ts` link) or reaction emojis.
64. **Version History snapshots lack visual visual-diff overlay ("Before vs After highlight"):** Users inspecting history states (`sceneDiff.ts`) cannot visually scrub a slider or see green/amber/red diff halos on changed strokes directly on the canvas.
65. **Selection-based Undo/Redo granularity:** Viewport selection changes are excluded, yet dragging a multi-selection and hitting `Undo` doesn't restore exact z-order + binding state cleanly when combined with remote Yjs peer edits.
66. **Local folder sync (`localFileSync.ts`) overwrites files on timestamp rather than 3-way merge:** Editing a `.calque` / `.excalidraw` file externally (e.g. VS Code extension) while open in Trace has no conflict diff prompt.
67. **Mobile viewport (`MobileStudioChrome.tsx`) hides advanced Trace tools:** Touch users on iPad/phone lose access to Ink Smoothing %, Beautify Selection, and Trace Reference controls due to desktop-only flyouts and hover states.

## J. AI Sketch Workflows & Cross-Studio Continuity (`/api/ai/*`, `SelectionQuickBar.tsx`, `CrossAppBridge`)

68. **`Photo-to-Canvas` (`/api/ai/photo-to-canvas`) guesses fixed layout rectangles and loses artistic/freehand character:** AI photo interpretation converts photos strictly into generic boxy shapes instead of offering a "Clean Vector Ink + Recognized Diagram Hybrid" output.
69. **`SelectionQuickBar` AI actions (`improve`, `simplify`, `expand`, `explain`) ignore `freedraw` ink clusters:** Selecting hand-drawn ink wireframe sketches gives generic rectangle transforms instead of ink-aware "Turn ink sketch into crisp wireframe" or "Trace → Frame components".
70. **Trace → Frame (`trace-to-frame` bridge) maps naive rects/buttons heuristically:** Complex hand-drawn UI sketches with icons, avatars, or tables degrade during bridge conversion instead of calling Gemini multimodal UI extraction directly.
71. **No Live Sketch Autocomplete / Ghost Co-Drawing:** Unlike cursor-aware AI diagram assistants, drawing half a flowchart/wireframe gives zero ghost-preview next-node suggestions on canvas (`Ctrl+Space` or Tab accept).
72. **No Style-Match AI Remix:** Selecting 3 rough UI stickies and asking AI to "re-sketch in cozy pastel" or "clean architectural blueprint" doesn't apply across mixed freehand + shape subgraphs smoothly.
73. **Eraserbot sync (`/api/workspace/eraserbot/sync`) targets code-repo docs rather than Trace visual artifacts:** Sketches have no auto-generated summary card / "Convert whiteboard region to `Atlas` doc" action right from selection bar.
74. **Audio voice-note sketching missing (`canvasAudioEngine.ts`):** Users cannot record a quick 15-second voice memo pinned onto an area of the sketch with automatic speech-to-sticky transcript (only audio feedback chimes exist).
75. **Missing infinite-canvas grid presets (Isometric, Perspective 2-Point, Comic Storyboard, Mobile Dotted Blueprint):** `CanvasGridStyle` only supports basic square/dot/none grids, limiting industrial/UI/storyboarding Trace workflows.
76. **No Onion-Skin Animation Frame Flipbook Mode:** Trace already includes `createTraceUnderlayElement` ("onion-skin tracing paper"), yet lacks multi-frame sequential onion-skinning (`Frame 1 @ 25% opacity` under `Frame 2`) for lightweight product micro-interaction storyboards.
77. **Stroke length / area / perimeter architectural dimensioning missing:** Freehand or line sketches cannot display real-time scale measurements (`1 unit = 1m` / `px`) like Concepts or Morpholio Trace.
78. **No Color Blindness / Grayscale Value-Check Live Viewport Toggle on Trace Canvas:** Visual designers sketching contrast hierarchies must export or switch studios instead of toggling a quick monochrome value check.
79. **Keyboard shortcut discoverability & single-key tool switching conflicts:** Customizing shortcuts (`shortcuts.ts`) is read-only inside `ShortcutsModal.tsx`; power artists from Figma/Blender/Procreate cannot rebind `[B]` brush, `[E]` eraser, or hold-to-pan triggers.
80. **Telemetry/Performance budget warning missing at 3,000+ ink strokes:** While `spatialIndex.ts` and `canvasViewportCulling.ts` cull offscreen nodes, roughJS SVG/Canvas path generation (`roughDrawableCache.ts`) isn't worker-offloaded, causing frame drops during dense 60fps zoom/pan on ink-heavy boards.
