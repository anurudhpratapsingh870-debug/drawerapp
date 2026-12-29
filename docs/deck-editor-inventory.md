# Deck editor feature map

The reference is Canva Presentations. Figma informs selection and inspector behavior. ClickUp informs navigation and action names. This inventory covers presentation workflows, including outstanding targets. It is not a claim of complete Canva coverage. Existing entries reflect source inspection unless a test is identified.

## Reference workflows

- [PowerPoint import](https://www.canva.com/help/powerpoint-import/) — choose a local file, review conversion, edit individual objects.
- [Layers](https://www.canva.com/help/finding-and-arranging-layers/) — find overlapping objects, select through the stack and reorder.
- [Animation](https://www.canva.com/help/animate-designs/) — distinguish page transitions from object entrances and exits, expose duration and replay.
- [Presenting](https://www.canva.com/help/presenting-designs/) — navigate pages, interact with viewers, retain the current page during edits.
- [Downloads](https://www.canva.com/help/download-file-types/) — choose the output by its intended use and expose relevant quality controls.

## Feature inventory and remaining work

| Workflow | Deck support found or added | Remaining targets and verification |
| --- | --- | --- |
| Home and files | Dedicated Deck hub, search, starred filter, new file, template preview, PowerPoint and Markdown import | Folders, recent sorting, shared files, trash recovery, multi-file actions |
| Design | Starter templates, themes, backgrounds, presentation, poster, social and reel sizes | Apply layouts while preserving objects, search by style, save reusable slide designs |
| File conversion | Append or explicitly replace PPTX, preview first six slides, notes, drawing order, positioned text, RGB fills, simple shapes and embedded raster images | Master and layout inheritance, grouped objects, theme colors, mixed text runs, SmartArt, chart and table conversion, animation timing, PDF import, per-page selection |
| Navigation | Slide strip, page grid, zoom, notes, slide inspector, command palette, undo and redo | Verify keyboard traversal and focus after every tool, slide and dialog action |
| Selection | Pointer, multi-select, resize handles, rotation, nudging, duplicate, delete, copy style | Drag-copy, modifier hints, snap distance feedback, touch handles and nested group editing |
| Text | Native text boxes, fonts, size, weight, italic, alignment, spacing, find and replace | Inline range styling, text effects, curved text, font substitution reporting, lists and accessible reading order |
| Graphics | Shapes, icons, fill, stroke, opacity, corners, QR codes, links, portals | Searchable element collections, connectors, freehand drawing, gradient stops, reusable SVG assets |
| Photos | Local uploads, drop, fit, masks and filters | Focal point, replace without changing crop, background removal, asset library and image credits |
| Data | Tables, chart data, bar, stacked bar, line, donut and funnel, CSV, polls, word clouds | Spreadsheet sync, accessible summaries and editable PowerPoint data export |
| Position | Layers, stacking, alignment, distribution, grouping, locking, guides and bleed | Test drag reorder with locked layers, select through overlays, ruler units |
| Pages | Add, duplicate, reorder, hide, grid, slide status and notes | Multi-page move, sections, page ranges, copy between files and recover deleted pages |
| Motion | Timeline, playhead, scene duration, automatic sequencing, fade, rise, pop, scale, slide, blur, pulse, float, spin, wiggle, transitions and WebM output | Custom motion paths, keyframes, easing curves, click triggers, match across slides, frame-accurate preview and export comparisons |
| Media | Narration recording and animated video rendering | Video clips, trim, split, captions, audio tracks, volume envelopes, MP4 and GIF output |
| Brand and AI | Brand kit, color and font choices, layout presets, AI slide commands | Enforced brand rules, approval prompts, reusable asset folders, review changes before applying AI edits |
| Reading and presenting | Canvas and fluid views, presenter mode, speaker notes, audience session, Q&A and live polls | Verify public room fidelity for canvas layers, pointer, drawing, autoplay, remote control and recording |
| Collaboration | Review room, anchored comments, approval states and snapshots | Verify permissions, concurrent edits, suggestions, resolved threads and version restoration |
| Delivery | PNG at two scales, JPG, SVG, PDF, print, HTML, PPTX, Markdown and WebM | Editable object round-trip into PowerPoint, page range, transparency, quality, file size and export fidelity checks |
| Accessibility | Keyboard shortcuts, shared dialogs, segmented controls, reduced motion conventions | Test screen reader announcements, alternative text, contrast checks and reading order after import |

## Interaction plan

1. From Deck home, choose a template or import. Inside a file, open the file menu and choose Import slides. Preserve the current deck by default. Show filename, real previews, count and conversion limits. A failed read offers Retry. One Undo restores the previous deck.
2. At desktop width keep pages on the left, editing tools above the centered page and properties on the right. Pair recognizable SVGs with names for common tools. Use one selected state and separate creation from slide settings.
3. Click an object to select it. Double-click text to edit. Drag the handles to resize or rotate. Use Layers to reach obscured objects. Changing selection should update the inspector without covering the slide on a phone.
4. Use Animate for a selected object, Transition for a page, Timeline for sequencing and Present for playback. Confirm timing survives reopening and export.
5. At phone width use a scrollable tool strip, one open panel at a time and a single-column file dialog. Test long filenames, failed reads, empty states, keyboard dismissal and focus return.

## Acceptance evidence

| Browser check | Observed behavior |
| --- | --- |
| Open the three-dot menu and choose Import slides | PowerPoint and Markdown appear in the Import tab. Export deck opens the Export tab. Escape returns to the menu button. |
| Pick an invalid file and retry with a valid presentation | The failed read shows an alert. A slow read shows a loading skeleton. The valid file shows its name and slide count before any changes. |
| Append and undo | Append selects the first imported slide. Undo removes the imported content. |
| Insert a chart and press Right | The chart moves two units. Undo restores its position, a second Undo removes the chart, and two Redo actions restore both edits. |
| Press T | The new text box enters inline editing. Text input retains its native undo handling. |
| Open the timeline | The motion panel opens at desktop and phone widths. Playback fidelity for imported media remains unverified. |
| Resize from desktop to phone | The inspector closes so the page remains visible. The slide strip changes to horizontal navigation. |

Review the editor in [desktop light](qa/deck-editor/editor-1440-light.png), [desktop dark](qa/deck-editor/editor-1440-dark.png), [phone light](qa/deck-editor/editor-390-light.png) and [phone dark](qa/deck-editor/editor-390-dark.png).

The parser regression in src/utils/deckPptx.test.ts checks relationship order, object geometry, rotation, independent text edits, fill, typography and embedded bytes. The existing deckEngine round-trip test checks headings and notes. Neither proves that a real-world Office deck round-trips visually. Compare exported slides with the source before relying on fidelity.
