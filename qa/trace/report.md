# QA Report — Studio 4: `trace` (`/app/sketch`)
**FCP:** `788 ms` | **DCL:** `376 ms` | **Console Errors:** `0` | **Failed APIs:** `0` | **Unlabeled:** `0` | **Small Targets (<44px):** `0`
- **Desktop Dark (`trace_default_dark_desktop.png`):** Crisp hand-drawn RoughJS flow diagram, clean floating monochrome toolbars. **Major bug (`BUG-TRC-001`):** Canvas background renders stark light gray (`#d4d4d4`) in Dark Mode instead of dark slate/charcoal.
- **Cold Load (`trace_default_light_desktop.png`):** Initial skeleton remained visible at `2.4s` on cold chunk load (no blank screen, nice shimmer, though slower to hydrate than other studios).
- **Mobile (`trace_default_light_mobile.png`):** Clean `MobileStudioChrome`; canvas items clipped off-right are standard pan/zoom spatial elements.
