---
name: ui-review
description: Scored visual QA with screenshots. Use before calling any UI work complete.
---
1. Run the app. Screenshot at 1440 and 390, light and dark.
2. Exercise hover, focus, loading, empty, error and very long text.

| Area | Points |
|---|---|
| Hierarchy: main job obvious, one primary | 20 |
| Alignment and spacing on the scale | 20 |
| Consistency with tokens and other screens | 20 |
| All states present | 15 |
| Responsive | 15 |
| Copy | 10 |

Blockers regardless of score: overlap or clipping, unreadable contrast, keyboard failure, lost feature, console error.
Pass: 90 or more with no blockers. Each finding needs a screenshot, location and specific fix. Say what you could not test.
