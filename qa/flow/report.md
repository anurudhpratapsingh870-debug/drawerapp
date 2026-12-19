# QA Report — Studio 8: `flow` (`/app/flow`)
**FCP:** `568 ms` | **DCL:** `454 ms` | **Console Errors:** `0` | **Failed APIs:** `0` | **Unlabeled:** `0` | **Small Targets (<44px):** **`31`** / 65 | **Desktop Clipped:** **`3`**
- **Desktop Light & Dark (`flow_default_light_desktop.png`, `flow_default_dark_desktop.png`):** Very strong BPMN 2.0 swimlane canvas with real deterministic linting (`Lint 12`, `Health: 0/100`, `P90: 950m`), `Model | Lint | Simulate | DMN | RACI | SOP`.
- **Real bugs:** `3` desktop controls clip right of `1440px` (`BUG-FLW-001`, **Major**); `Timer / SLA` label overlaps `Manual Compliance Review` node border (`BUG-FLW-002`, **Minor**); starter sample board ships with `Health: 0/100` & `12` lint errors (`BUG-FLW-003`, **Minor**); `31` small targets `< 44px`.
