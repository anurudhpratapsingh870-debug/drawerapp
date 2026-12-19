# Bugs — Studio 6: `plan`
| ID | Severity | Area | Expected vs Actual | Screenshot | Fix |
| --- | --- | --- | --- | --- | --- |
| `BUG-PLN-001` | **Minor** | Narrow Gantt Bars | Readable labels/owners or hover tooltip. Actual: `PLN-101`, `PLN-112` truncate status/priority badges to single letters (`F`, `I`), `PLN-110`/`PLN-111` push text outside bar cleanly but clip inside icon area. | `plan_default_light_desktop.png` | Hide inner metadata badges below `minWidth` (e.g., `< 140px`) and show full label cleanly to the right of the bar. |
| `BUG-PLN-002` | **Polish** | `TODAY` Marker Header | Clean separation from `DEC W2`. Actual: red `TODAY` badge overlaps the bottom edge of `Sprint 15` / `DEC W2`. | `plan_default_light_desktop.png` | Increase header row height by `6px` or position `TODAY` badge inline with the vertical red line below week label. |
| `BUG-PLN-003` | **Minor** | Tap Targets & Clipping | ≥44px touch targets. Actual: `21` controls `< 44px`, `1` desktop control clipped right. | `plan_default_light_desktop.png` | Slightly enlarge `S/M/L`, `Today`, and `+ Add item` buttons. |
