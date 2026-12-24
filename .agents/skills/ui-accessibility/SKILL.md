---
name: ui-accessibility
description: Accessibility checks based on WCAG 2.2 AA. Use when building or reviewing UI.
---
- Contrast: text 4.5:1, large text and control outlines 3:1.
- All actions work by keyboard, in logical order, with visible focus. No traps.
- Native elements first. Every control has a name; errors are linked to fields.
- Targets at least 24x24, 44x44 preferred on touch.
- Works at 200% zoom and 320px width without sideways page scroll.
- Announce async results. Honour reduced motion. Never rely on colour alone.
- Drag actions have a non-drag alternative.
Report each failure with element, steps and fix. Automated scans do not replace keyboard testing.
